import mongoose from "mongoose";
import { ApiError } from "../../utils/apiError.js";
import { CategoryModel } from "../categories/category.model.js";
import { ProductModel } from "./product.model.js";
import { serializeProductDetail, serializeProductSummary, } from "./product.serializer.js";
export function escapeRegExp(value) {
    return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}
async function getCatalogFacets() {
    const activeCategories = await CategoryModel.find({ isActive: true })
        .sort({ displayOrder: 1, name: 1 })
        .select("name slug")
        .lean();
    const activeCategoryIds = activeCategories.map((cat) => cat._id);
    const [categoryCounts, materials] = await Promise.all([
        ProductModel.aggregate([
            {
                $match: {
                    isPublished: true,
                    isActive: true,
                    category: { $in: activeCategoryIds },
                },
            },
            { $group: { _id: "$category", count: { $sum: 1 } } },
        ]),
        ProductModel.distinct("materials", {
            isPublished: true,
            isActive: true,
            category: { $in: activeCategoryIds },
        }),
    ]);
    const countMap = new Map();
    for (const row of categoryCounts) {
        if (row._id) {
            countMap.set(String(row._id), row.count);
        }
    }
    return {
        categories: activeCategories.map((cat) => ({
            name: cat.name,
            slug: cat.slug,
            count: countMap.get(cat._id.toString()) ?? 0,
        })),
        materials: materials
            .filter((m) => typeof m === "string" && m.trim().length > 0)
            .sort((a, b) => a.localeCompare(b)),
    };
}
export async function listProducts(query) {
    const facets = await getCatalogFacets();
    const baseMatch = {
        isPublished: true,
        isActive: true,
    };
    if (query.category && query.category.toLowerCase() !== "all") {
        const escapedCategory = escapeRegExp(query.category.trim());
        const matchedCat = await CategoryModel.findOne({
            isActive: true,
            $or: [
                { slug: query.category.trim().toLowerCase() },
                { name: { $regex: `^${escapedCategory}$`, $options: "i" } },
            ],
        })
            .select("_id")
            .lean();
        if (!matchedCat) {
            return {
                products: [],
                facets,
                pagination: {
                    total: 0,
                    page: query.page,
                    limit: query.limit,
                    totalPages: 0,
                },
            };
        }
        baseMatch.category = matchedCat._id;
    }
    if (query.subCategory) {
        baseMatch.subCategorySlug = query.subCategory.toLowerCase();
    }
    if (query.material && query.material.toLowerCase() !== "all") {
        const escapedMaterial = escapeRegExp(query.material.trim());
        baseMatch.materials = { $regex: escapedMaterial, $options: "i" };
    }
    if (query.onlyNew === true) {
        baseMatch.isNewArrival = true;
    }
    if (query.q && query.q.trim().length > 0) {
        const escapedQ = escapeRegExp(query.q.trim());
        const regex = { $regex: escapedQ, $options: "i" };
        baseMatch.$or = [{ name: regex }, { subtitle: regex }, { materials: regex }];
    }
    const postComputeMatch = {
        "categoryDoc.isActive": true,
    };
    if (query.inStock !== undefined) {
        postComputeMatch.hasStock = query.inStock;
    }
    if (query.onlySale === true) {
        postComputeMatch.allActiveApproved = true;
        postComputeMatch.hasDiscount = true;
    }
    if (query.minPricePaise !== undefined || query.maxPricePaise !== undefined) {
        postComputeMatch.allActiveApproved = true;
        const priceRange = {};
        if (query.minPricePaise !== undefined) {
            priceRange.$gte = query.minPricePaise;
        }
        if (query.maxPricePaise !== undefined) {
            priceRange.$lte = query.maxPricePaise;
        }
        postComputeMatch.effectiveMinPricePaise = priceRange;
    }
    let sortStage;
    switch (query.sort) {
        case "price-asc":
            sortStage = { allActiveApproved: -1, effectiveMinPricePaise: 1, createdAt: -1 };
            break;
        case "price-desc":
            sortStage = { allActiveApproved: -1, effectiveMinPricePaise: -1, createdAt: -1 };
            break;
        case "newest":
            sortStage = { isNewArrival: -1, createdAt: -1 };
            break;
        case "rating":
            sortStage = { rating: -1, reviewCount: -1, createdAt: -1 };
            break;
        case "featured":
        default:
            sortStage = { isBestseller: -1, rating: -1, createdAt: -1 };
            break;
    }
    const skip = (query.page - 1) * query.limit;
    const pipeline = [
        { $match: baseMatch },
        {
            $lookup: {
                from: CategoryModel.collection.name,
                localField: "category",
                foreignField: "_id",
                as: "categoryDoc",
            },
        },
        { $unwind: "$categoryDoc" },
        {
            $addFields: {
                activeVariants: {
                    $filter: {
                        input: "$variants",
                        as: "v",
                        cond: { $eq: ["$$v.isActive", true] },
                    },
                },
            },
        },
        {
            $addFields: {
                allActiveApproved: {
                    $and: [
                        { $gt: [{ $size: "$activeVariants" }, 0] },
                        {
                            $eq: [
                                {
                                    $size: {
                                        $filter: {
                                            input: "$activeVariants",
                                            as: "av",
                                            cond: {
                                                $or: [
                                                    { $ne: ["$$av.isPriceApproved", true] },
                                                    { $eq: ["$$av.pricePaise", null] },
                                                    { $lte: ["$$av.pricePaise", 0] },
                                                ],
                                            },
                                        },
                                    },
                                },
                                0,
                            ],
                        },
                    ],
                },
                hasStock: {
                    $gt: [
                        {
                            $size: {
                                $filter: {
                                    input: "$activeVariants",
                                    as: "av",
                                    cond: { $gt: ["$$av.stockQuantity", 0] },
                                },
                            },
                        },
                        0,
                    ],
                },
                hasDiscount: {
                    $gt: [
                        {
                            $size: {
                                $filter: {
                                    input: "$activeVariants",
                                    as: "av",
                                    cond: {
                                        $and: [
                                            { $ne: ["$$av.originalPricePaise", null] },
                                            { $ne: ["$$av.pricePaise", null] },
                                            { $gt: ["$$av.originalPricePaise", "$$av.pricePaise"] },
                                        ],
                                    },
                                },
                            },
                        },
                        0,
                    ],
                },
            },
        },
        {
            $addFields: {
                effectiveMinPricePaise: {
                    $cond: {
                        if: "$allActiveApproved",
                        then: { $min: "$activeVariants.pricePaise" },
                        else: null,
                    },
                },
            },
        },
        { $match: postComputeMatch },
        { $sort: sortStage },
        {
            $facet: {
                totalCount: [{ $count: "count" }],
                items: [{ $skip: skip }, { $limit: query.limit }],
            },
        },
    ];
    const [aggregated] = await ProductModel.aggregate(pipeline);
    const total = aggregated?.totalCount?.[0]?.count ?? 0;
    const totalPages = total === 0 ? 0 : Math.ceil(total / query.limit);
    const products = (aggregated?.items || []).map(serializeProductSummary);
    return {
        products,
        facets,
        pagination: {
            total,
            page: query.page,
            limit: query.limit,
            totalPages,
        },
    };
}
export async function getProductByIdOrSlug(idOrSlug, relatedLimit = 4) {
    const normalized = decodeURIComponent(idOrSlug).trim();
    const isObjectId = mongoose.isValidObjectId(normalized);
    const queryFilter = isObjectId
        ? {
            isPublished: true,
            isActive: true,
            $or: [{ _id: new mongoose.Types.ObjectId(normalized) }, { slug: normalized.toLowerCase() }],
        }
        : {
            isPublished: true,
            isActive: true,
            slug: normalized.toLowerCase(),
        };
    const doc = await ProductModel.findOne(queryFilter)
        .populate({
        path: "category",
        match: { isActive: true },
        select: "name slug",
    })
        .lean();
    if (!doc || !doc.category) {
        throw ApiError.notFound("Product not found", "PRODUCT_NOT_FOUND");
    }
    const product = serializeProductDetail(doc);
    if (relatedLimit <= 0) {
        return { product, relatedProducts: [] };
    }
    const currentCategoryId = doc.category._id;
    const activeCategoryIds = await CategoryModel.find({ isActive: true })
        .distinct("_id");
    const sameCategoryDocs = await ProductModel.find({
        _id: { $ne: doc._id },
        category: currentCategoryId,
        isPublished: true,
        isActive: true,
    })
        .sort({ isBestseller: -1, rating: -1, createdAt: -1 })
        .limit(relatedLimit)
        .populate({ path: "category", select: "name slug" })
        .lean();
    const remaining = relatedLimit - sameCategoryDocs.length;
    let otherCategoryDocs = [];
    if (remaining > 0) {
        otherCategoryDocs = await ProductModel.find({
            _id: { $ne: doc._id },
            category: {
                $in: activeCategoryIds,
                $ne: currentCategoryId,
            },
            isPublished: true,
            isActive: true,
        })
            .sort({ isBestseller: -1, rating: -1, createdAt: -1 })
            .limit(remaining)
            .populate({ path: "category", select: "name slug" })
            .lean();
    }
    const relatedProducts = [...sameCategoryDocs, ...otherCategoryDocs].map((rel) => serializeProductSummary(rel));
    return { product, relatedProducts };
}
