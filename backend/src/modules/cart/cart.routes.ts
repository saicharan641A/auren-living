import { Router } from "express";
import { authenticate, optionalAuthenticate } from "../../middleware/auth.js";
import { csrfProtection } from "../../middleware/csrf.js";
import { validateRequest } from "../../middleware/validate.js";
import {
  addItem,
  clearCurrentCart,
  getCart,
  mergeCart,
  removeItem,
  updateItem,
} from "./cart.controller.js";
import {
  addCartItemSchema,
  cartItemParamsSchema,
  updateCartItemSchema,
} from "./cart.validator.js";

export const cartRouter = Router();

cartRouter.get("/", optionalAuthenticate, getCart);

cartRouter.post(
  "/items",
  optionalAuthenticate,
  csrfProtection(),
  validateRequest({ body: addCartItemSchema }),
  addItem
);

cartRouter.post("/merge", authenticate, csrfProtection(), mergeCart);

cartRouter.patch(
  "/items/:itemId",
  optionalAuthenticate,
  csrfProtection(),
  validateRequest({ params: cartItemParamsSchema, body: updateCartItemSchema }),
  updateItem
);

cartRouter.delete(
  "/items/:itemId",
  optionalAuthenticate,
  csrfProtection(),
  validateRequest({ params: cartItemParamsSchema }),
  removeItem
);

cartRouter.delete("/", optionalAuthenticate, csrfProtection(), clearCurrentCart);
