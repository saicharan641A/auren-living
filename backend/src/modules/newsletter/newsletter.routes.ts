import { Router } from "express";
import { csrfProtection } from "../../middleware/csrf.js";
import { publicFormRateLimiter } from "../../middleware/rateLimiter.js";
import { validateRequest } from "../../middleware/validate.js";
import { subscribe } from "./newsletter.controller.js";
import { subscribeNewsletterSchema } from "./newsletter.validator.js";

export const newsletterRouter = Router();

newsletterRouter.post(
  "/subscribe",
  publicFormRateLimiter,
  csrfProtection(),
  validateRequest({ body: subscribeNewsletterSchema }),
  subscribe
);
