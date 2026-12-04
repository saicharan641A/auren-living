import type { Request, Response } from "express";
import { asyncHandler } from "../../utils/asyncHandler.js";
import {
  getDashboardCustomers,
  getDashboardInventory,
  getDashboardOrders,
  getDashboardOverview,
  getDashboardRevenue,
} from "./adminDashboard.service.js";
import type {
  DashboardCustomersQuery,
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
