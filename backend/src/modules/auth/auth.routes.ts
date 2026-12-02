import { Router } from "express";
import { authenticate } from "../../middleware/auth.js";
import { csrfProtection } from "../../middleware/csrf.js";
import { authRateLimiter } from "../../middleware/rateLimiter.js";
import { validateRequest } from "../../middleware/validate.js";
import { login, logout, me, refresh, register, csrfToken } from "./auth.controller.js";
import { loginSchema, logoutSchema, registerSchema } from "./auth.validator.js";

export const authRouter = Router();

authRouter.get("/csrf", csrfToken);

authRouter.post(
  "/register",
  authRateLimiter,
  csrfProtection(),
  validateRequest({ body: registerSchema }),
  register
);

authRouter.post(
  "/login",
  authRateLimiter,
  csrfProtection(),
  validateRequest({ body: loginSchema }),
  login
);

authRouter.post(
  "/refresh",
  authRateLimiter,
  csrfProtection(),
  refresh
);

authRouter.post(
  "/logout",
  csrfProtection(),
  validateRequest({ body: logoutSchema }),
  logout
);

authRouter.get("/me", authenticate, me);
