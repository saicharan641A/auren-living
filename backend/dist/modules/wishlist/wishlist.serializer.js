import { serializeProductSummary, } from "../products/product.serializer.js";
export function serializeWishlist(items, productMap, categoryMap) {
    const productIds = [];
    const products = [];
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
        products.push(serializeProductSummary({
            ...product.toObject(),
            categoryDoc: {
                _id: category._id,
                name: category.name,
                slug: category.slug,
            },
        }));
    }
    return { productIds, products };
}
