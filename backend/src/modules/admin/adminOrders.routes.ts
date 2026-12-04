import { Router } from "express";
import { csrfProtection } from "../../middleware/csrf.js";
import { validateRequest } from "../../middleware/validate.js";
import {
  getAdminOrder,
  getAdminOrderActivityLog,
  getAdminOrders,
  patchAdminOrderShipment,
  patchAdminOrderStatus,
} from "./adminOrders.controller.js";
import {
  adminListOrdersQuerySchema,
  adminOrderReferenceParamsSchema,
  adminUpdateOrderShipmentSchema,
  adminUpdateOrderStatusSchema,
} from "./adminOrders.validator.js";

export const adminOrdersRouter = Router();

adminOrdersRouter.get(
  "/",
  validateRequest({ query: adminListOrdersQuerySchema }),
  getAdminOrders
);

adminOrdersRouter.get(
  "/:orderReference",
  validateRequest({ params: adminOrderReferenceParamsSchema }),
  getAdminOrder
);

adminOrdersRouter.get(
  "/:orderReference/activity",
  validateRequest({ params: adminOrderReferenceParamsSchema }),
  getAdminOrderActivityLog
);

adminOrdersRouter.patch(
  "/:orderReference/status",
  csrfProtection(),
  validateRequest({
    params: adminOrderReferenceParamsSchema,
    body: adminUpdateOrderStatusSchema,
  }),
  patchAdminOrderStatus
);

adminOrdersRouter.patch(
  "/:orderReference/shipment",
  csrfProtection(),
  validateRequest({
    params: adminOrderReferenceParamsSchema,
    body: adminUpdateOrderShipmentSchema,
  }),
  patchAdminOrderShipment
);
