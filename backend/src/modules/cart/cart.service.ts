import mongoose, { type ClientSession, Types } from "mongoose";
import { GUEST_CART_TTL_SECONDS } from "../../config/auth.js";
import { ApiError } from "../../utils/apiError.js";
import { isValidPaise } from "../../utils/money.js";
import { generateSecureToken, hashTokenSha256 } from "../../utils/security.js";
import { CategoryModel, type CategoryDocument } from "../categories/category.model.js";
import { ProductModel, type ProductDocument, type ProductVariant } from "../products/product.model.js";
import { CartModel, MAX_CART_ITEM_QUANTITY, type CartDocument } from "./cart.model.js";
import { buildEmptyCartDTO, serializeCart, type CartDTO } from "./cart.serializer.js";

export interface CartActor {
  userId?: string;
  rawGuestToken?: string;
}

export interface CartMutationResult {
  cart: CartDTO;
  newRawGuestToken?: string;
}

export interface MergeSkippedItem {
  productId: string;
  variantId: string;
  reason: "UNAVAILABLE" | "OUT_OF_STOCK";
}

export interface CartMergeResult {
  merged: boolean;
  addedCount: number;
  updatedCount: number;
  skippedItems: MergeSkippedItem[];
  cart: CartDTO;
}

const MAX_CONCURRENCY_RETRIES = 4;
const MERGE_CLAIM_STALE_MS = 30_000;

function isRetryableCartWriteError(error: unknown): boolean {
  if (!error || typeof error !== "object") return false;
  const err = error as { name?: string; code?: number };
  return err.name === "VersionError" || err.code === 11000;
}

async function withCartConcurrencyRetry<T>(fn: () => Promise<T>): Promise<T> {
  let attempt = 0;
  while (true) {
    try {
      return await fn();
    } catch (error) {
      attempt += 1;
      if (attempt >= MAX_CONCURRENCY_RETRIES || !isRetryableCartWriteError(error)) {
        throw error;
      }
    }
  }
}

function isTransactionUnsupportedError(error: unknown): boolean {
  if (!error || typeof error !== "object") return false;
  const err = error as { code?: number; message?: string };
  return (
    err.code === 20 ||
    (typeof err.message === "string" &&
      err.message.includes("Transaction numbers are only allowed"))
  );
}

function getGuestExpiryDate(): Date {
  return new Date(Date.now() + GUEST_CART_TTL_SECONDS * 1000);
}

async function hydrateCart(cart: CartDocument | null): Promise<CartDTO> {
  if (!cart || cart.items.length === 0) {
    return buildEmptyCartDTO();
  }

  const productIds = Array.from(new Set(cart.items.map((item) => item.product.toString())));
  const products = await ProductModel.find({ _id: { $in: productIds } });

  const productMap = new Map<string, ProductDocument>();
  const categoryIds = new Set<string>();
  for (const product of products) {
    productMap.set(product._id.toString(), product);
    categoryIds.add(product.category.toString());
  }

  const categories =
    categoryIds.size > 0
      ? await CategoryModel.find({ _id: { $in: Array.from(categoryIds) } })
      : [];

  const categoryMap = new Map<string, CategoryDocument>();
  for (const category of categories) {
    categoryMap.set(category._id.toString(), category);
  }

  return serializeCart(cart.items, productMap, categoryMap);
}

async function loadValidatedVariant(
  productId: string,
  variantId: string
): Promise<{
  product: ProductDocument;
  category: CategoryDocument;
  variant: ProductVariant;
}> {
  if (!Types.ObjectId.isValid(productId)) {
    throw ApiError.badRequest("Invalid productId", "INVALID_PRODUCT_ID");
  }

  const product = await ProductModel.findById(productId);
  if (!product || !product.isPublished || !product.isActive) {
    throw ApiError.notFound("Product not found or unavailable", "CART_PRODUCT_UNAVAILABLE");
  }

  const category = await CategoryModel.findById(product.category);
  if (!category || !category.isActive) {
    throw ApiError.notFound("Product category is unavailable", "CART_PRODUCT_UNAVAILABLE");
  }

  const variant = product.variants.find((v) => v.variantId === variantId);
  if (!variant || !variant.isActive) {
    throw ApiError.notFound(
      "Selected product variant is unavailable",
      "CART_VARIANT_UNAVAILABLE"
    );
  }

  return { product, category, variant };
}

function isVariantPriceApproved(variant: ProductVariant): boolean {
  return (
    variant.isPriceApproved === true &&
    isValidPaise(variant.pricePaise, { allowZero: false })
  );
}

async function findExistingCart(actor: CartActor): Promise<CartDocument | null> {
  if (actor.userId) {
    return CartModel.findOne({ user: actor.userId });
  }

  if (actor.rawGuestToken) {
    const guestTokenHash = hashTokenSha256(actor.rawGuestToken);
    return CartModel.findOne({
      guestTokenHash,
      $or: [{ expiresAt: { $gt: new Date() } }, { expiresAt: { $exists: false } }],
    });
  }

  return null;
}

function parseCartItemId(itemId: string): { productId: string; variantId: string } {
  const sepIdx = itemId.indexOf("::");
  if (sepIdx <= 0) {
    throw ApiError.badRequest("Invalid cart item identifier", "INVALID_CART_ITEM_ID");
  }
  const productId = itemId.slice(0, sepIdx);
  const variantId = itemId.slice(sepIdx + 2).trim();
  if (!Types.ObjectId.isValid(productId) || !variantId) {
    throw ApiError.badRequest("Invalid cart item identifier", "INVALID_CART_ITEM_ID");
  }
  return { productId, variantId };
}

export async function getCartForActor(actor: CartActor): Promise<CartDTO> {
  const cart = await findExistingCart(actor);
  return hydrateCart(cart);
}

export async function addCartItem(
  actor: CartActor,
  input: { productId: string; variantId: string; quantity: number }
): Promise<CartMutationResult> {
  const { product, variant } = await loadValidatedVariant(input.productId, input.variantId);

  if (!isVariantPriceApproved(variant)) {
    throw ApiError.conflict(
      "This product configuration is awaiting price approval and cannot be added to your bag",
      "CART_PRICE_NOT_APPROVED"
    );
  }

  return withCartConcurrencyRetry(async () => {
    let cart = await findExistingCart(actor);
    let newRawGuestToken: string | undefined;

    if (!cart) {
      if (actor.userId) {
        cart = new CartModel({
          user: new Types.ObjectId(actor.userId),
          items: [],
        });
      } else {
        newRawGuestToken = generateSecureToken(32);
        cart = new CartModel({
          guestTokenHash: hashTokenSha256(newRawGuestToken),
          items: [],
          expiresAt: getGuestExpiryDate(),
        });
      }
    } else if (!actor.userId) {
      cart.expiresAt = getGuestExpiryDate();
    }

    const now = new Date();
    const existingItem = cart.items.find(
      (item) =>
        item.product.toString() === product._id.toString() &&
        item.variantId === variant.variantId
    );

    const targetQuantity = (existingItem ? existingItem.quantity : 0) + input.quantity;

    if (targetQuantity > MAX_CART_ITEM_QUANTITY) {
      throw ApiError.badRequest(
        `Quantity cannot exceed ${MAX_CART_ITEM_QUANTITY} per item`,
        "MAX_QUANTITY_EXCEEDED",
        { maxQuantity: MAX_CART_ITEM_QUANTITY }
      );
    }

    if (variant.stockQuantity < targetQuantity) {
      throw ApiError.conflict(
        "Insufficient stock for requested quantity",
        "INSUFFICIENT_STOCK",
        { availableStock: variant.stockQuantity }
      );
    }

    if (existingItem) {
      existingItem.quantity = targetQuantity;
      existingItem.updatedAt = now;
    } else {
      cart.items.push({
        product: product._id as Types.ObjectId,
        variantId: variant.variantId,
        quantity: targetQuantity,
        addedAt: now,
        updatedAt: now,
      });
    }

    await cart.save();
    const dto = await hydrateCart(cart);

    return {
      cart: dto,
      ...(newRawGuestToken ? { newRawGuestToken } : {}),
    };
  });
}

export async function updateCartItemQuantity(
  actor: CartActor,
  itemId: string,
  quantity: number
): Promise<CartDTO> {
  const { productId, variantId } = parseCartItemId(itemId);
  const { variant } = await loadValidatedVariant(productId, variantId);

  if (!isVariantPriceApproved(variant)) {
    throw ApiError.conflict(
      "This product configuration is awaiting price approval and cannot be updated",
      "CART_PRICE_NOT_APPROVED"
    );
  }

  if (quantity > MAX_CART_ITEM_QUANTITY) {
    throw ApiError.badRequest(
      `Quantity cannot exceed ${MAX_CART_ITEM_QUANTITY} per item`,
      "MAX_QUANTITY_EXCEEDED",
      { maxQuantity: MAX_CART_ITEM_QUANTITY }
    );
  }

  if (variant.stockQuantity < quantity) {
    throw ApiError.conflict(
      "Insufficient stock for requested quantity",
      "INSUFFICIENT_STOCK",
      { availableStock: variant.stockQuantity }
    );
  }

  return withCartConcurrencyRetry(async () => {
    const cart = await findExistingCart(actor);
    if (!cart) {
      throw ApiError.notFound("Cart not found", "CART_NOT_FOUND");
    }

    const item = cart.items.find(
      (entry) => entry.product.toString() === productId && entry.variantId === variantId
    );
    if (!item) {
      throw ApiError.notFound("Cart item not found", "CART_ITEM_NOT_FOUND");
    }

    item.quantity = quantity;
    item.updatedAt = new Date();
    if (!actor.userId) {
      cart.expiresAt = getGuestExpiryDate();
    }

    await cart.save();
    return hydrateCart(cart);
  });
}

export async function removeCartItem(actor: CartActor, itemId: string): Promise<CartDTO> {
  const { productId, variantId } = parseCartItemId(itemId);

  return withCartConcurrencyRetry(async () => {
    const cart = await findExistingCart(actor);
    if (!cart) {
      throw ApiError.notFound("Cart not found", "CART_NOT_FOUND");
    }

    const initialLength = cart.items.length;
    cart.items = cart.items.filter(
      (entry) => !(entry.product.toString() === productId && entry.variantId === variantId)
    );

    if (cart.items.length === initialLength) {
      throw ApiError.notFound("Cart item not found", "CART_ITEM_NOT_FOUND");
    }

    if (!actor.userId) {
      cart.expiresAt = getGuestExpiryDate();
    }

    await cart.save();
    return hydrateCart(cart);
  });
}

export async function clearCart(actor: CartActor): Promise<CartDTO> {
  return withCartConcurrencyRetry(async () => {
    const cart = await findExistingCart(actor);
    if (!cart) {
      return buildEmptyCartDTO();
    }

    cart.items = [];
    if (!actor.userId) {
      cart.expiresAt = getGuestExpiryDate();
    }
    await cart.save();

    return buildEmptyCartDTO();
  });
}

async function applyGuestItemsToUserCart(
  userId: string,
  guestCart: CartDocument,
  session?: ClientSession
): Promise<{
  addedCount: number;
  updatedCount: number;
  skippedItems: MergeSkippedItem[];
  userCart: CartDocument;
}> {
  let userCart = await CartModel.findOne({ user: userId }).session(session ?? null);
  if (!userCart) {
    userCart = new CartModel({
      user: new Types.ObjectId(userId),
      items: [],
    });
  }

  const productIds = Array.from(
    new Set(guestCart.items.map((item) => item.product.toString()))
  );
  const products =
    productIds.length > 0
      ? await ProductModel.find({ _id: { $in: productIds } }).session(session ?? null)
      : [];

  const productMap = new Map<string, ProductDocument>();
  const categoryIds = new Set<string>();
  for (const product of products) {
    productMap.set(product._id.toString(), product);
    categoryIds.add(product.category.toString());
  }

  const categories =
    categoryIds.size > 0
      ? await CategoryModel.find({ _id: { $in: Array.from(categoryIds) } }).session(
          session ?? null
        )
      : [];
  const categoryMap = new Map<string, CategoryDocument>();
  for (const category of categories) {
    categoryMap.set(category._id.toString(), category);
  }

  let addedCount = 0;
  let updatedCount = 0;
  const skippedItems: MergeSkippedItem[] = [];
  const now = new Date();

  for (const guestItem of guestCart.items) {
    const productId = guestItem.product.toString();
    const product = productMap.get(productId);
    const category = product ? categoryMap.get(product.category.toString()) : undefined;
    const variant = product?.variants.find((v) => v.variantId === guestItem.variantId);

    if (
      !product ||
      !product.isPublished ||
      !product.isActive ||
      !category ||
      !category.isActive ||
      !variant ||
      !variant.isActive ||
      !isVariantPriceApproved(variant)
    ) {
      skippedItems.push({
        productId,
        variantId: guestItem.variantId,
        reason: "UNAVAILABLE",
      });
      continue;
    }

    if (variant.stockQuantity <= 0) {
      skippedItems.push({
        productId,
        variantId: guestItem.variantId,
        reason: "OUT_OF_STOCK",
      });
      continue;
    }

    const maxAllowed = Math.min(MAX_CART_ITEM_QUANTITY, variant.stockQuantity);
    const existing = userCart.items.find(
      (entry) =>
        entry.product.toString() === productId && entry.variantId === guestItem.variantId
    );

    if (existing) {
      const mergedQty = Math.min(existing.quantity + guestItem.quantity, maxAllowed);
      if (mergedQty !== existing.quantity) {
        existing.quantity = mergedQty;
        existing.updatedAt = now;
        updatedCount += 1;
      }
    } else {
      userCart.items.push({
        product: guestItem.product,
        variantId: guestItem.variantId,
        quantity: Math.min(guestItem.quantity, maxAllowed),
        addedAt: now,
        updatedAt: now,
      });
      addedCount += 1;
    }
  }

  await userCart.save({ session });
  return { addedCount, updatedCount, skippedItems, userCart };
}

async function mergeWithClaimRecovery(
  userId: string,
  guestTokenHash: string
): Promise<CartMergeResult> {
  const staleBefore = new Date(Date.now() - MERGE_CLAIM_STALE_MS);

  const claimed = await CartModel.findOneAndUpdate(
    {
      guestTokenHash,
      $or: [
        { mergeStatus: { $exists: false } },
        { mergeStatus: "idle" },
        { mergeStatus: "merging", mergeClaimedAt: { $lt: staleBefore } },
      ],
    },
    {
      $set: {
        mergeStatus: "merging",
        mergeClaimedAt: new Date(),
        mergedIntoUser: new Types.ObjectId(userId),
      },
    },
    { returnDocument: "after" }
  );

  if (!claimed) {
    const activeClaim = await CartModel.findOne({ guestTokenHash })
      .select("_id mergeStatus")
      .lean();

    if (activeClaim && activeClaim.mergeStatus === "merging") {
      throw ApiError.conflict(
        "Cart merge is currently in progress, please retry",
        "CART_MERGE_IN_PROGRESS"
      );
    }

    return {
      merged: false,
      addedCount: 0,
      updatedCount: 0,
      skippedItems: [],
      cart: await getCartForActor({ userId }),
    };
  }

  try {
    const mergeOutput = await withCartConcurrencyRetry(() =>
      applyGuestItemsToUserCart(userId, claimed)
    );
    await CartModel.deleteOne({ _id: claimed._id });
    const cart = await hydrateCart(mergeOutput.userCart);

    return {
      merged: true,
      addedCount: mergeOutput.addedCount,
      updatedCount: mergeOutput.updatedCount,
      skippedItems: mergeOutput.skippedItems,
      cart,
    };
  } catch (error) {
    await CartModel.updateOne(
      { _id: claimed._id, mergeStatus: "merging" },
      {
        $set: { mergeStatus: "idle" },
        $unset: { mergeClaimedAt: 1, mergedIntoUser: 1 },
      }
    );
    throw error;
  }
}

/**
 * Merges a guest cart into the authenticated user's cart using a MongoDB ACID
 * transaction (with automatic fallback to claim/release/delete recovery if
 * transactions are unavailable). A failed or interrupted merge never deletes the
 * guest cart; repeated calls are idempotent and will not duplicate quantities.
 */
export async function mergeGuestCartToUser(
  userId: string,
  rawGuestToken?: string
): Promise<CartMergeResult> {
  if (!rawGuestToken) {
    return {
      merged: false,
      addedCount: 0,
      updatedCount: 0,
      skippedItems: [],
      cart: await getCartForActor({ userId }),
    };
  }

  const guestTokenHash = hashTokenSha256(rawGuestToken);
  const session = await mongoose.startSession();

  try {
    let txResult: CartMergeResult | null = null;

    await session.withTransaction(async () => {
      const guestCart = await CartModel.findOneAndDelete(
        { guestTokenHash },
        { session }
      );

      if (!guestCart) {
        txResult = {
          merged: false,
          addedCount: 0,
          updatedCount: 0,
          skippedItems: [],
          cart: await getCartForActor({ userId }),
        };
        return;
      }

      const mergeOutput = await applyGuestItemsToUserCart(userId, guestCart, session);
      const cart = await hydrateCart(mergeOutput.userCart);

      txResult = {
        merged: true,
        addedCount: mergeOutput.addedCount,
        updatedCount: mergeOutput.updatedCount,
        skippedItems: mergeOutput.skippedItems,
        cart,
      };
    });

    if (txResult) {
      return txResult;
    }

    return {
      merged: false,
      addedCount: 0,
      updatedCount: 0,
      skippedItems: [],
      cart: await getCartForActor({ userId }),
    };
  } catch (error) {
    if (isTransactionUnsupportedError(error)) {
      return mergeWithClaimRecovery(userId, guestTokenHash);
    }
    throw error;
  } finally {
    await session.endSession();
  }
}
