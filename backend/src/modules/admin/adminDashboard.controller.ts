import type { Request, Response } from "express";
import { asyncHandler } from "../../utils/asyncHandler.js";
import {
  getDashboardCustomers,
  getDashboardInventory,
  getDashboardOrders,
  getDashboardOverview,
  getDashboardRevenue,
} from "./adminDashboard.service.js";
import {
  generateCompleteAnalyticsWorkbook,
  streamCustomersExportCsv,
  streamInventoryExportCsv,
  streamSalesExportCsv,
} from "./adminDashboardExport.service.js";
import { buildExportDateStamp } from "./adminExport.utils.js";
import type {
  DashboardCustomersQuery,
  DashboardExportCompleteQuery,
  DashboardExportCustomersQuery,
  DashboardExportInventoryQuery,
  DashboardExportSalesQuery,
  DashboardInventoryQuery,
  DashboardOrdersQuery,
  DashboardOverviewQuery,
  DashboardRevenueQuery,
} from "./adminDashboard.validator.js";

export const getAdminDashboardOverview = asyncHandler(
  async (_req: Request, res: Response) => {
    const query = res.locals.validated?.query as DashboardOverviewQuery;
    const data = await getDashboardOverview(query);

    res.status(200).json({
      success: true,
      data,
    });
  }
);

export const getAdminDashboardRevenue = asyncHandler(
  async (_req: Request, res: Response) => {
    const query = res.locals.validated?.query as DashboardRevenueQuery;
    const data = await getDashboardRevenue(query);

    res.status(200).json({
      success: true,
      data,
    });
  }
);

export const getAdminDashboardOrders = asyncHandler(
  async (_req: Request, res: Response) => {
    const query = res.locals.validated?.query as DashboardOrdersQuery;
    const data = await getDashboardOrders(query);

    res.status(200).json({
      success: true,
      data,
    });
  }
);

export const getAdminDashboardInventory = asyncHandler(
  async (_req: Request, res: Response) => {
    const query = res.locals.validated?.query as DashboardInventoryQuery;
    const data = await getDashboardInventory(query);

    res.status(200).json({
      success: true,
      data,
    });
  }
);

export const getAdminDashboardCustomers = asyncHandler(
  async (_req: Request, res: Response) => {
    const query = res.locals.validated?.query as DashboardCustomersQuery;
    const data = await getDashboardCustomers(query);

    res.status(200).json({
      success: true,
      data,
    });
  }
);

export const exportAdminDashboardSales = asyncHandler(
  async (_req: Request, res: Response) => {
    const query = res.locals.validated?.query as DashboardExportSalesQuery;
    await streamSalesExportCsv(query, res);
  }
);

export const exportAdminDashboardCustomers = asyncHandler(
  async (_req: Request, res: Response) => {
    const query = res.locals.validated?.query as DashboardExportCustomersQuery;
    await streamCustomersExportCsv(query, res);
  }
);

export const exportAdminDashboardInventory = asyncHandler(
  async (_req: Request, res: Response) => {
    const query = res.locals.validated?.query as DashboardExportInventoryQuery;
    await streamInventoryExportCsv(query, res);
  }
);

export const exportAdminDashboardComplete = asyncHandler(
  async (_req: Request, res: Response) => {
    const query = res.locals.validated?.query as DashboardExportCompleteQuery;
    const buffer = await generateCompleteAnalyticsWorkbook(query);
    const filename = `auren-complete-analytics-${buildExportDateStamp()}.xlsx`;

    res.setHeader(
      "Content-Type",
      "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
    );
    res.setHeader("Content-Disposition", `attachment; filename="${filename}"`);
    res.setHeader("Cache-Control", "no-store");
    res.status(200).send(buffer);
  }
);
