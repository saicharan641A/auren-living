import { CategoryModel } from "../categories/category.model.js";
import { ProductModel } from "../products/product.model.js";
import { serializeProductSearchResult, } from "../products/product.serializer.js";
import { escapeRegExp } from "../products/product.service.js";
const DEFAULT_POPULAR_SEARCHES = [
    "Travertine Table",
    "Bouclé Armchair",
    "Fluted Sideboard",
    "Alabaster Pendant",
    "Platform Bed",
];
export async function searchCatalog(query) {
    const escaped = escapeRegExp(query.q);
    const regex = { $regex: escaped, $options: "i" };
    const activeCategories = await CategoryModel.find({ isActive: true })
        .select("_id name slug")
        .lean();
    const activeCategoryIds = activeCategories.map((c) => c._id);
    const matchingCategoryIds = activeCategories
        .filter((c) => new RegExp(escaped, "i").test(c.name) || new RegExp(escaped, "i").test(c.slug))
        .map((c) => c._id);
    const orConditions = [
        { name: regex },
        { subtitle: regex },
        { materials: regex },
    ];
    if (matchingCategoryIds.length > 0) {
        orConditions.push({ category: { $in: matchingCategoryIds } });
    }
    const docs = await ProductModel.find({
        isPublished: true,
        isActive: true,
        category: { $in: activeCategoryIds },
        $or: orConditions,
    })
        .sort({ isBestseller: -1, rating: -1, createdAt: -1 })
        .limit(query.limit)
        .populate({ path: "category", select: "name slug" })
        .lean();
    return {
        query: query.q,
        results: docs.map((doc) => serializeProductSearchResult(doc)),
        popularSearches: DEFAULT_POPULAR_SEARCHES,
    };
}
