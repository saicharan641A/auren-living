import { Router } from "express";
import { validateRequest } from "../../middleware/validate.js";
import {
  getAdminDashboardCustomers,
  getAdminDashboardInventory,
  getAdminDashboardOrders,
  getAdminDashboardOverview,
  getAdminDashboardRevenue,
} from "./adminDashboard.controller.js";
import {
  dashboardCustomersQuerySchema,
  dashboardInventoryQuerySchema,
  dashboardOrdersQuerySchema,
  dashboardOverviewQuerySchema,
  dashboardRevenueQuerySchema,
} from "./adminDashboard.validator.js";

export const adminDashboardRouter = Router();

adminDashboardRouter.get(
  "/overview",
  validateRequest({ query: dashboardOverviewQuerySchema }),
  getAdminDashboardOverview
);

adminDashboardRouter.get(
  "/revenue",
  validateRequest({ query: dashboardRevenueQuerySchema }),
  getAdminDashboardRevenue
);

adminDashboardRouter.get(
  "/orders",
  validateRequest({ query: dashboardOrdersQuerySchema }),
  getAdminDashboardOrders
);

adminDashboardRouter.get(
  "/inventory",
  validateRequest({ query: dashboardInventoryQuerySchema }),
  getAdminDashboardInventory
);

adminDashboardRouter.get(
  "/customers",
  validateRequest({ query: dashboardCustomersQuerySchema }),
  getAdminDashboardCustomers
);
