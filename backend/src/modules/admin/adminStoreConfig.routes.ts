import { Router } from "express";
import { csrfProtection } from "../../middleware/csrf.js";
import { validateRequest } from "../../middleware/validate.js";
import {
  getStoreConfigAdmin,
  getStoreConfigHistoryAdmin,
  patchStoreConfigAdmin,
} from "./adminStoreConfig.controller.js";
import {
  adminStoreConfigHistoryQuerySchema,
  adminUpdateStoreConfigSchema,
} from "./adminStoreConfig.validator.js";

export const adminStoreConfigRouter = Router();

adminStoreConfigRouter.get("/", getStoreConfigAdmin);

adminStoreConfigRouter.patch(
  "/",
  csrfProtection(),
  validateRequest({ body: adminUpdateStoreConfigSchema }),
  patchStoreConfigAdmin
);

adminStoreConfigRouter.get(
  "/history",
  validateRequest({ query: adminStoreConfigHistoryQuerySchema }),
  getStoreConfigHistoryAdmin
);
