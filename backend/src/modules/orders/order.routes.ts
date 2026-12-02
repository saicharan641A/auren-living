import { Router } from "express";
import { authenticate, optionalAuthenticate } from "../../middleware/auth.js";
import { csrfProtection } from "../../middleware/csrf.js";
import { validateRequest } from "../../middleware/validate.js";
import { getOrder, getUserOrders, placeOrder } from "./order.controller.js";
import { createOrderSchema, orderReferenceParamsSchema } from "./order.validator.js";

export const orderRouter = Router();

orderRouter.post(
  "/",
  optionalAuthenticate,
  csrfProtection(),
  validateRequest({ body: createOrderSchema }),
  placeOrder
);

orderRouter.get("/", authenticate, getUserOrders);

orderRouter.get(
  "/:orderReference",
  optionalAuthenticate,
  validateRequest({ params: orderReferenceParamsSchema }),
  getOrder
);
