import { CategoryModel } from "./category.model.js";
import { serializeCategory } from "./category.serializer.js";
import { ProductModel } from "../products/product.model.js";
export async function listPublicCategories(query) {
    const filter = { isActive: true };
    if (query.featured !== undefined) {
        filter.isFeatured = query.featured;
    }
    const [categories, productCounts] = await Promise.all([
        CategoryModel.find(filter)
            .sort({ displayOrder: 1, name: 1 })
            .lean(),
        ProductModel.aggregate([
            { $match: { isPublished: true, isActive: true } },
            { $group: { _id: "$category", count: { $sum: 1 } } },
        ]),
    ]);
    const countMap = new Map();
    for (const row of productCounts) {
        if (row._id) {
            countMap.set(String(row._id), row.count);
        }
    }
    return categories.map((cat) => serializeCategory(cat, countMap.get(cat._id.toString()) ?? 0, Boolean(query.includeChildren)));
}
