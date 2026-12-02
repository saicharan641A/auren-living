import { Router } from "express";
import { csrfProtection } from "../../middleware/csrf.js";
import { validateRequest } from "../../middleware/validate.js";
import {
  getAdminInventory,
  getLowStockInventory,
  getProductInventory,
  postInventoryAdjustment,
} from "./adminInventory.controller.js";
import {
  adminInventoryAdjustmentSchema,
  adminInventoryListQuerySchema,
  adminLowStockQuerySchema,
  adminProductInventoryParamsSchema,
} from "./adminInventory.validator.js";

export const adminInventoryRouter = Router();

adminInventoryRouter.get(
  "/",
  validateRequest({ query: adminInventoryListQuerySchema }),
  getAdminInventory
);

adminInventoryRouter.get(
  "/low-stock",
  validateRequest({ query: adminLowStockQuerySchema }),
  getLowStockInventory
);

adminInventoryRouter.get(
  "/:productId",
  validateRequest({ params: adminProductInventoryParamsSchema }),
  getProductInventory
);

adminInventoryRouter.post(
  "/adjustments",
  csrfProtection(),
  validateRequest({ body: adminInventoryAdjustmentSchema }),
  postInventoryAdjustment
);
