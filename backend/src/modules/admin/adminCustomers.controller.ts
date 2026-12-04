import type { Request, Response } from "express";
import { ApiError } from "../../utils/apiError.js";
import { asyncHandler } from "../../utils/asyncHandler.js";
import {
  getAdminCustomerById,
  listAdminCustomerOrders,
  listAdminCustomers,
  updateAdminCustomerStatus,
  updateAdminCustomerType,
} from "./adminCustomers.service.js";
import type {
  AdminCustomerOrdersQuery,
  AdminListCustomersQuery,
  AdminUpdateCustomerStatusInput,
  AdminUpdateCustomerTypeInput,
} from "./adminCustomers.validator.js";

export const getAdminCustomers = asyncHandler(async (_req: Request, res: Response) => {
  const query = res.locals.validated?.query as AdminListCustomersQuery;
  const data = await listAdminCustomers(query);

  res.status(200).json({
    success: true,
    data,
  });
});

export const getAdminCustomer = asyncHandler(async (_req: Request, res: Response) => {
  const { userId } = res.locals.validated?.params as { userId: string };
  const customer = await getAdminCustomerById(userId);

  res.status(200).json({
    success: true,
    data: { customer },
  });
});

export const getAdminCustomerOrders = asyncHandler(
  async (_req: Request, res: Response) => {
    const { userId } = res.locals.validated?.params as { userId: string };
    const query = res.locals.validated?.query as AdminCustomerOrdersQuery;
    const data = await listAdminCustomerOrders(userId, query);

    res.status(200).json({
      success: true,
      data,
    });
  }
);

export const patchAdminCustomerStatus = asyncHandler(
  async (req: Request, res: Response) => {
    if (!req.user) {
      throw ApiError.unauthorized("Authentication required", "UNAUTHORIZED");
    }
    const { userId } = res.locals.validated?.params as { userId: string };
    const body = res.locals.validated?.body as AdminUpdateCustomerStatusInput;
    const customer = await updateAdminCustomerStatus(userId, body, req.user.id);

    res.status(200).json({
      success: true,
      data: { customer },
    });
  }
);

export const patchAdminCustomerType = asyncHandler(
  async (req: Request, res: Response) => {
    if (!req.user) {
      throw ApiError.unauthorized("Authentication required", "UNAUTHORIZED");
    }
    const { userId } = res.locals.validated?.params as { userId: string };
    const body = res.locals.validated?.body as AdminUpdateCustomerTypeInput;
    const customer = await updateAdminCustomerType(userId, body, req.user.id);

    res.status(200).json({
      success: true,
      data: { customer },
    });
  }
);
