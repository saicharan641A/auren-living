import { Types } from "mongoose";
import { ApiError } from "../../utils/apiError.js";
import { CategoryModel } from "../categories/category.model.js";
import { ProductModel } from "../products/product.model.js";
import { WishlistModel } from "./wishlist.model.js";
import { serializeWishlist } from "./wishlist.serializer.js";
async function assertValidActiveProduct(productId) {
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
async function getHydratedWishlist(userId) {
    const wishlist = await WishlistModel.findOne({ user: userId });
    if (!wishlist || wishlist.items.length === 0) {
        return { productIds: [], products: [] };
    }
    const productIds = wishlist.items.map((item) => item.product.toString());
    const products = await ProductModel.find({ _id: { $in: productIds } });
    const productMap = new Map();
    const categoryIds = new Set();
    for (const product of products) {
        productMap.set(product._id.toString(), product);
        categoryIds.add(product.category.toString());
    }
    const categories = categoryIds.size > 0
        ? await CategoryModel.find({ _id: { $in: Array.from(categoryIds) } })
        : [];
    const categoryMap = new Map();
    for (const category of categories) {
        categoryMap.set(category._id.toString(), category);
    }
    return serializeWishlist(wishlist.items, productMap, categoryMap);
}
export async function getWishlistForUser(userId) {
    return getHydratedWishlist(userId);
}
export async function addProductToWishlist(userId, productId) {
    const product = await assertValidActiveProduct(productId);
    const targetId = product._id.toString();
    let wishlist = await WishlistModel.findOne({ user: userId });
    if (!wishlist) {
        wishlist = new WishlistModel({
            user: new Types.ObjectId(userId),
            items: [],
        });
    }
    const alreadyPresent = wishlist.items.some((item) => item.product.toString() === targetId);
    if (!alreadyPresent) {
        wishlist.items.push({
            product: product._id,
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
export async function removeProductFromWishlist(userId, productId) {
    if (!Types.ObjectId.isValid(productId)) {
        throw ApiError.badRequest("Invalid productId", "INVALID_PRODUCT_ID");
    }
    const wishlist = await WishlistModel.findOne({ user: userId });
    if (wishlist) {
        const before = wishlist.items.length;
        wishlist.items = wishlist.items.filter((item) => item.product.toString() !== productId);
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
export async function clearWishlistForUser(userId) {
    await WishlistModel.findOneAndUpdate({ user: userId }, { $set: { items: [] } }, { returnDocument: "after" });
    return {
        wishlisted: false,
        productIds: [],
    };
}
