import { addPaise, isValidPaise, multiplyPaise } from "../../utils/money.js";
import type { CategoryDocument } from "../categories/category.model.js";
import type { ProductDocument } from "../products/product.model.js";
import type { CartItemSubdoc } from "./cart.model.js";

export interface CartItemVariantDTO {
  variantId: string;
  sku: string;
  name: string;
  hex: string;
  image?: string;
}

export interface CartItemDTO {
  cartItemId: string;
  productId: string;
  slug: string;
  name: string;
  category: string;
  variant: CartItemVariantDTO;
  quantity: number;
  stockQuantity: number;
  inStock: boolean;
  isAvailable: boolean;
  isPriceApproved: boolean;
  pricePaise: number | null;
  originalPricePaise: number | null;
  lineTotalPaise: number | null;
}

export interface CartDTO {
  items: CartItemDTO[];
  itemCount: number;
  totalQuantity: number;
  currency: "INR";
  hasUnapprovedPrices: boolean;
  subtotalPaise: number | null;
  isInformationalSubtotal: true;
}

export function buildEmptyCartDTO(): CartDTO {
  return {
    items: [],
    itemCount: 0,
    totalQuantity: 0,
    currency: "INR",
    hasUnapprovedPrices: false,
    subtotalPaise: 0,
    isInformationalSubtotal: true,
  };
}

/**
 * Serializes cart items using authoritative product, category, and variant records
 * from MongoDB. Never trusts or exposes client-supplied pricing or token hashes.
 */
export function serializeCart(
  cartItems: CartItemSubdoc[],
  productMap: Map<string, ProductDocument>,
  categoryMap: Map<string, CategoryDocument>
): CartDTO {
  const items: CartItemDTO[] = [];
  let hasUnapprovedPrices = false;
  let totalQuantity = 0;
  const approvedLineTotals: number[] = [];

  for (const entry of cartItems) {
    const product = productMap.get(entry.product.toString());
    if (!product) {
      continue;
    }

    const category = categoryMap.get(product.category.toString());
    const variant = product.variants.find((v) => v.variantId === entry.variantId);
    if (!variant) {
      continue;
    }

    const isAvailable =
      product.isPublished === true &&
      product.isActive === true &&
      Boolean(category?.isActive) &&
      variant.isActive === true;

    const approved =
      variant.isPriceApproved === true &&
      isValidPaise(variant.pricePaise, { allowZero: false });

    let pricePaise: number | null = null;
    let originalPricePaise: number | null = null;
    let lineTotalPaise: number | null = null;

    if (approved) {
      pricePaise = variant.pricePaise as number;
      originalPricePaise =
        isValidPaise(variant.originalPricePaise, { allowZero: false }) &&
        (variant.originalPricePaise as number) > pricePaise
          ? (variant.originalPricePaise as number)
          : null;
      lineTotalPaise = multiplyPaise(pricePaise, entry.quantity);
      approvedLineTotals.push(lineTotalPaise);
    } else {
      hasUnapprovedPrices = true;
    }

    totalQuantity += entry.quantity;

    items.push({
      cartItemId: `${product._id.toString()}::${variant.variantId}`,
      productId: product._id.toString(),
      slug: product.slug,
      name: product.name,
      category: category?.name ?? "Uncategorized",
      variant: {
        variantId: variant.variantId,
        sku: variant.sku,
        name: variant.name,
        hex: variant.hex,
        ...(variant.image || product.images[0]
          ? { image: variant.image || product.images[0] }
          : {}),
      },
      quantity: entry.quantity,
      stockQuantity: variant.stockQuantity,
      inStock: variant.stockQuantity > 0,
      isAvailable,
      isPriceApproved: approved,
      pricePaise,
      originalPricePaise,
      lineTotalPaise,
    });
  }

  const subtotalPaise = hasUnapprovedPrices
    ? null
    : items.length === 0
      ? 0
      : addPaise(...approvedLineTotals);

  return {
    items,
    itemCount: items.length,
    totalQuantity,
    currency: "INR",
    hasUnapprovedPrices,
    subtotalPaise,
    isInformationalSubtotal: true,
  };
}
