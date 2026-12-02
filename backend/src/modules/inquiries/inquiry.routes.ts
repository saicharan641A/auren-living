import { Router } from "express";
import { optionalAuthenticate } from "../../middleware/auth.js";
import { csrfProtection } from "../../middleware/csrf.js";
import { publicFormRateLimiter } from "../../middleware/rateLimiter.js";
import { validateRequest } from "../../middleware/validate.js";
import { submitInquiry } from "./inquiry.controller.js";
import { createInquirySchema } from "./inquiry.validator.js";

export const inquiryRouter = Router();

inquiryRouter.post(
  "/",
  publicFormRateLimiter,
  csrfProtection(),
  optionalAuthenticate,
  validateRequest({ body: createInquirySchema }),
  submitInquiry
);
