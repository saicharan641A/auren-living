import { Types } from "mongoose";
import { ApiError } from "../../utils/apiError.js";
import { CategoryModel, type CategoryDocument } from "../categories/category.model.js";
import { ProductModel, type ProductDocument } from "../products/product.model.js";
import { WishlistModel } from "./wishlist.model.js";
import { serializeWishlist, type WishlistDTO } from "./wishlist.serializer.js";

export interface WishlistMutationDTO {
  wishlisted: boolean;
  productIds: string[];
}

async function assertValidActiveProduct(productId: string): Promise<ProductDocument> {
  if (!Types.ObjectId.isValid(productId)) {
    throw ApiError.badRequest("Invalid productId", "INVALID_PRODUCT_ID");
  }

  const product = await ProductModel.findById(productId);
  if (!product || !product.isPublished || !product.isActive) {
    throw ApiError.notFound("Product not found or unavailable", "PRODUCT_NOT_FOUND");
  }

  const category = await CategoryModel.findById(product.category);
  if (!category || !category.isActive) {
    throw ApiError.notFound("Product not found or unavailable", "PRODUCT_NOT_FOUND");
  }

  return product;
}

async function getHydratedWishlist(userId: string): Promise<WishlistDTO> {
  const wishlist = await WishlistModel.findOne({ user: userId });
  if (!wishlist || wishlist.items.length === 0) {
    return { productIds: [], products: [] };
  }

  const productIds = wishlist.items.map((item) => item.product.toString());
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

  return serializeWishlist(wishlist.items, productMap, categoryMap);
}

export async function getWishlistForUser(userId: string): Promise<WishlistDTO> {
  return getHydratedWishlist(userId);
}

export async function addProductToWishlist(
  userId: string,
  productId: string
): Promise<WishlistMutationDTO> {
  const product = await assertValidActiveProduct(productId);
  const targetId = product._id.toString();

  let wishlist = await WishlistModel.findOne({ user: userId });
  if (!wishlist) {
    wishlist = new WishlistModel({
      user: new Types.ObjectId(userId),
      items: [],
    });
  }

  const alreadyPresent = wishlist.items.some(
    (item) => item.product.toString() === targetId
  );

  if (!alreadyPresent) {
    wishlist.items.push({
      product: product._id as Types.ObjectId,
      addedAt: new Date(),
    });
    await wishlist.save();
  }

  const hydrated = await getHydratedWishlist(userId);
  return {
    wishlisted: true,
    productIds: hydrated.productIds,
  };
}

export async function removeProductFromWishlist(
  userId: string,
  productId: string
): Promise<WishlistMutationDTO> {
  if (!Types.ObjectId.isValid(productId)) {
    throw ApiError.badRequest("Invalid productId", "INVALID_PRODUCT_ID");
  }

  const wishlist = await WishlistModel.findOne({ user: userId });
  if (wishlist) {
    const before = wishlist.items.length;
    wishlist.items = wishlist.items.filter(
      (item) => item.product.toString() !== productId
    );
    if (wishlist.items.length !== before) {
      await wishlist.save();
    }
  }

  const hydrated = await getHydratedWishlist(userId);
  return {
    wishlisted: false,
    productIds: hydrated.productIds,
  };
}

export async function clearWishlistForUser(
  userId: string
): Promise<WishlistMutationDTO> {
  await WishlistModel.findOneAndUpdate(
    { user: userId },
    { $set: { items: [] } },
    { returnDocument: "after" }
  );

  return {
    wishlisted: false,
    productIds: [],
  };
}
