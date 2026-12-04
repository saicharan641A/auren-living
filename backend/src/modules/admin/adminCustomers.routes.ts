import { Router } from "express";
import { csrfProtection } from "../../middleware/csrf.js";
import { validateRequest } from "../../middleware/validate.js";
import {
  getAdminCustomer,
  getAdminCustomerOrders,
  getAdminCustomers,
  patchAdminCustomerStatus,
  patchAdminCustomerType,
} from "./adminCustomers.controller.js";
import {
  adminCustomerIdParamsSchema,
  adminCustomerOrdersQuerySchema,
  adminListCustomersQuerySchema,
  adminUpdateCustomerStatusSchema,
  adminUpdateCustomerTypeSchema,
} from "./adminCustomers.validator.js";

export const adminCustomersRouter = Router();

adminCustomersRouter.get(
  "/",
  validateRequest({ query: adminListCustomersQuerySchema }),
  getAdminCustomers
);

adminCustomersRouter.get(
  "/:userId",
  validateRequest({ params: adminCustomerIdParamsSchema }),
  getAdminCustomer
);

adminCustomersRouter.get(
  "/:userId/orders",
  validateRequest({
    params: adminCustomerIdParamsSchema,
    query: adminCustomerOrdersQuerySchema,
  }),
  getAdminCustomerOrders
);

adminCustomersRouter.patch(
  "/:userId/status",
  csrfProtection(),
  validateRequest({
    params: adminCustomerIdParamsSchema,
    body: adminUpdateCustomerStatusSchema,
  }),
  patchAdminCustomerStatus
);

adminCustomersRouter.patch(
  "/:userId/type",
  csrfProtection(),
  validateRequest({
    params: adminCustomerIdParamsSchema,
    body: adminUpdateCustomerTypeSchema,
  }),
  patchAdminCustomerType
);
