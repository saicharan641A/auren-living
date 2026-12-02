import { Router } from "express";
import { authenticate } from "../../middleware/auth.js";
import { csrfProtection } from "../../middleware/csrf.js";
import { validateRequest } from "../../middleware/validate.js";
import {
  addWishlistProduct,
  clearWishlist,
  getWishlist,
  removeWishlistProduct,
} from "./wishlist.controller.js";
import { wishlistProductParamsSchema } from "./wishlist.validator.js";

export const wishlistRouter = Router();

wishlistRouter.use(authenticate);

wishlistRouter.get("/", getWishlist);

wishlistRouter.post(
  "/:productId",
  csrfProtection(),
  validateRequest({ params: wishlistProductParamsSchema }),
  addWishlistProduct
);

wishlistRouter.delete(
  "/:productId",
  csrfProtection(),
  validateRequest({ params: wishlistProductParamsSchema }),
  removeWishlistProduct
);

wishlistRouter.delete("/", csrfProtection(), clearWishlist);
