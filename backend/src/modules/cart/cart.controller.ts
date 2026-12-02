import type { Request, Response } from "express";
import {
  clearGuestCartCookie,
  getGuestCartCookieOptions,
  GUEST_CART_COOKIE,
} from "../../config/auth.js";
import { asyncHandler } from "../../utils/asyncHandler.js";
import {
  addCartItem,
  clearCart,
  getCartForActor,
  mergeGuestCartToUser,
  removeCartItem,
  updateCartItemQuantity,
  type CartActor,
} from "./cart.service.js";
import type {
  AddCartItemInput,
  CartItemParamsInput,
  UpdateCartItemInput,
} from "./cart.validator.js";

function extractActor(req: Request): CartActor {
  const rawGuestToken =
    typeof req.cookies?.[GUEST_CART_COOKIE] === "string" &&
    req.cookies[GUEST_CART_COOKIE].trim().length > 0
      ? req.cookies[GUEST_CART_COOKIE].trim()
      : undefined;

  if (req.user?.id) {
    return { userId: req.user.id, rawGuestToken };
  }
  return { rawGuestToken };
}

export const getCart = asyncHandler(async (req: Request, res: Response) => {
  const actor = extractActor(req);
  const cart = await getCartForActor(actor);

  res.status(200).json({
    success: true,
    data: cart,
  });
});

export const addItem = asyncHandler(async (req: Request, res: Response) => {
  const actor = extractActor(req);
  const input = res.locals.validated?.body as AddCartItemInput;
  const result = await addCartItem(actor, input);

  if (result.newRawGuestToken) {
    res.cookie(GUEST_CART_COOKIE, result.newRawGuestToken, getGuestCartCookieOptions());
  }

  res.status(200).json({
    success: true,
    data: result.cart,
  });
});

export const updateItem = asyncHandler(async (req: Request, res: Response) => {
  const actor = extractActor(req);
  const { itemId } = res.locals.validated?.params as CartItemParamsInput;
  const { quantity } = res.locals.validated?.body as UpdateCartItemInput;

  const cart = await updateCartItemQuantity(actor, itemId, quantity);

  res.status(200).json({
    success: true,
    data: cart,
  });
});

export const removeItem = asyncHandler(async (req: Request, res: Response) => {
  const actor = extractActor(req);
  const { itemId } = res.locals.validated?.params as CartItemParamsInput;

  const cart = await removeCartItem(actor, itemId);

  res.status(200).json({
    success: true,
    data: cart,
  });
});

export const clearCurrentCart = asyncHandler(async (req: Request, res: Response) => {
  const actor = extractActor(req);
  const cart = await clearCart(actor);

  res.status(200).json({
    success: true,
    data: cart,
  });
});

export const mergeCart = asyncHandler(async (req: Request, res: Response) => {
  const rawGuestToken =
    typeof req.cookies?.[GUEST_CART_COOKIE] === "string" &&
    req.cookies[GUEST_CART_COOKIE].trim().length > 0
      ? req.cookies[GUEST_CART_COOKIE].trim()
      : undefined;

  const result = await mergeGuestCartToUser(req.user!.id, rawGuestToken);
  clearGuestCartCookie(res);

  res.status(200).json({
    success: true,
    data: result,
  });
});
