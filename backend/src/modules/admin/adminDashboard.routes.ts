import { Router, type RequestHandler } from "express";
import { getAllowedOrigins } from "../../config/cors.js";
import { validateRequest } from "../../middleware/validate.js";
import { ApiError } from "../../utils/apiError.js";
import {
  exportAdminDashboardComplete,
  exportAdminDashboardCustomers,
  exportAdminDashboardInventory,
  exportAdminDashboardSales,
  getAdminDashboardCustomers,
  getAdminDashboardInventory,
  getAdminDashboardOrders,
  getAdminDashboardOverview,
  getAdminDashboardRevenue,
} from "./adminDashboard.controller.js";
import {
  dashboardCustomersQuerySchema,
  dashboardExportCompleteQuerySchema,
  dashboardExportCustomersQuerySchema,
  dashboardExportInventoryQuerySchema,
  dashboardExportSalesQuerySchema,
  dashboardInventoryQuerySchema,
  dashboardOrdersQuerySchema,
  dashboardOverviewQuerySchema,
  dashboardRevenueQuerySchema,
} from "./adminDashboard.validator.js";

const verifyExportOrigin: RequestHandler = (req, _res, next) => {
  const allowedOrigins = getAllowedOrigins();
  const originHeader = req.get("origin");
  if (originHeader) {
    const normalized = originHeader.replace(/\/+$/, "");
    if (!allowedOrigins.includes(normalized)) {
      next(ApiError.forbidden("Origin check failed", "CSRF_INVALID_ORIGIN"));
      return;
    }
  }
  const refererHeader = req.get("referer");
  if (refererHeader) {
    try {
      const refOrigin = new URL(refererHeader).origin;
      if (!allowedOrigins.includes(refOrigin)) {
        next(ApiError.forbidden("Referer origin check failed", "CSRF_INVALID_ORIGIN"));
        return;
      }
    } catch {
      next(ApiError.forbidden("Invalid referer header", "CSRF_INVALID_ORIGIN"));
      return;
    }
  }
  next();
};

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

adminDashboardRouter.get(
  "/export/sales",
  verifyExportOrigin,
  validateRequest({ query: dashboardExportSalesQuerySchema }),
  exportAdminDashboardSales
);

adminDashboardRouter.get(
  "/export/customers",
  verifyExportOrigin,
  validateRequest({ query: dashboardExportCustomersQuerySchema }),
  exportAdminDashboardCustomers
);

adminDashboardRouter.get(
  "/export/inventory",
  verifyExportOrigin,
  validateRequest({ query: dashboardExportInventoryQuerySchema }),
  exportAdminDashboardInventory
);

adminDashboardRouter.get(
  "/export/complete",
  verifyExportOrigin,
  validateRequest({ query: dashboardExportCompleteQuerySchema }),
  exportAdminDashboardComplete
);
