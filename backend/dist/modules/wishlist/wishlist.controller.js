import { asyncHandler } from "../../utils/asyncHandler.js";
import { addProductToWishlist, clearWishlistForUser, getWishlistForUser, removeProductFromWishlist, } from "./wishlist.service.js";
export const getWishlist = asyncHandler(async (req, res) => {
    const data = await getWishlistForUser(req.user.id);
    res.status(200).json({
        success: true,
        data,
    });
});
export const addWishlistProduct = asyncHandler(async (req, res) => {
    const { productId } = res.locals.validated?.params;
    const data = await addProductToWishlist(req.user.id, productId);
    res.status(200).json({
        success: true,
        data,
    });
});
export const removeWishlistProduct = asyncHandler(async (req, res) => {
    const { productId } = res.locals.validated?.params;
    const data = await removeProductFromWishlist(req.user.id, productId);
    res.status(200).json({
        success: true,
        data,
    });
});
export const clearWishlist = asyncHandler(async (req, res) => {
    const data = await clearWishlistForUser(req.user.id);
    res.status(200).json({
        success: true,
        data,
    });
});
