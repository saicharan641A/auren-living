import type { Request, Response } from "express";
import { asyncHandler } from "../../utils/asyncHandler.js";
import {
  addProductToWishlist,
  clearWishlistForUser,
  getWishlistForUser,
  removeProductFromWishlist,
} from "./wishlist.service.js";
import type { WishlistProductParamsInput } from "./wishlist.validator.js";

export const getWishlist = asyncHandler(async (req: Request, res: Response) => {
  const data = await getWishlistForUser(req.user!.id);

  res.status(200).json({
    success: true,
    data,
  });
});

export const addWishlistProduct = asyncHandler(async (req: Request, res: Response) => {
  const { productId } = res.locals.validated?.params as WishlistProductParamsInput;
  const data = await addProductToWishlist(req.user!.id, productId);

  res.status(200).json({
    success: true,
    data,
  });
});

export const removeWishlistProduct = asyncHandler(async (req: Request, res: Response) => {
  const { productId } = res.locals.validated?.params as WishlistProductParamsInput;
  const data = await removeProductFromWishlist(req.user!.id, productId);

  res.status(200).json({
    success: true,
    data,
  });
});

export const clearWishlist = asyncHandler(async (req: Request, res: Response) => {
  const data = await clearWishlistForUser(req.user!.id);

  res.status(200).json({
    success: true,
    data,
  });
});
