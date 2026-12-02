import type { CategoryDocument } from "../categories/category.model.js";
import type { ProductDocument } from "../products/product.model.js";
import {
  serializeProductSummary,
  type ProductSummaryDTO,
} from "../products/product.serializer.js";
import type { WishlistItemSubdoc } from "./wishlist.model.js";

export interface WishlistDTO {
  productIds: string[];
  products: ProductSummaryDTO[];
}

export function serializeWishlist(
  items: WishlistItemSubdoc[],
  productMap: Map<string, ProductDocument>,
  categoryMap: Map<string, CategoryDocument>
): WishlistDTO {
  const productIds: string[] = [];
  const products: ProductSummaryDTO[] = [];

  for (const entry of items) {
    const product = productMap.get(entry.product.toString());
    if (!product || !product.isPublished || !product.isActive) {
      continue;
    }

    const category = categoryMap.get(product.category.toString());
    if (!category || !category.isActive) {
      continue;
    }

    const id = product._id.toString();
    productIds.push(id);
    products.push(
      serializeProductSummary({
        ...product.toObject(),
        categoryDoc: {
          _id: category._id,
          name: category.name,
          slug: category.slug,
        },
      })
    );
  }

  return { productIds, products };
}
