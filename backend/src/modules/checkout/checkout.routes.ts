import { Router } from "express";
import { optionalAuthenticate } from "../../middleware/auth.js";
import { csrfProtection } from "../../middleware/csrf.js";
import { validateRequest } from "../../middleware/validate.js";
import { quoteCheckout } from "./checkout.controller.js";
import { checkoutQuoteSchema } from "./checkout.validator.js";

export const checkoutRouter = Router();

checkoutRouter.post(
  "/quote",
  optionalAuthenticate,
  csrfProtection(),
  validateRequest({ body: checkoutQuoteSchema }),
  quoteCheckout
);
