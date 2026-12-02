import { Router } from "express";
import { optionalAuthenticate } from "../../middleware/auth.js";
import { csrfProtection } from "../../middleware/csrf.js";
import { createRateLimiter } from "../../middleware/rateLimiter.js";
import { validateRequest } from "../../middleware/validate.js";
import { getStatus, initiate, webhook } from "./payment.controller.js";
import {
  initiatePaymentSchema,
  paymentReferenceParamsSchema,
} from "./payment.validator.js";

const paymentActionRateLimiter = createRateLimiter({
  windowMs: 15 * 60 * 1000,
  max: 30,
  message: "Too many payment requests, please try again shortly",
});

export const paymentRouter = Router();

paymentRouter.post(
  "/initiate",
  paymentActionRateLimiter,
  optionalAuthenticate,
  csrfProtection(),
  validateRequest({ body: initiatePaymentSchema }),
  initiate
);

paymentRouter.get(
  "/:paymentReference/status",
  paymentActionRateLimiter,
  optionalAuthenticate,
  validateRequest({ params: paymentReferenceParamsSchema }),
  getStatus
);

// Webhook uses raw body + Cashfree HMAC signature verification (no CSRF/cookie auth)
paymentRouter.post("/webhook", webhook);
