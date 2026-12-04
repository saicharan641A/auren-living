import type { Request, Response } from "express";
import { asyncHandler } from "../../utils/asyncHandler.js";
import {
  getAdminOrderActivity,
  getAdminOrderDetail,
  listAdminOrders,
  updateAdminOrderShipment,
  updateAdminOrderStatus,
} from "./adminOrders.service.js";
import type {
  AdminListOrdersQuery,
  AdminUpdateOrderShipmentInput,
  AdminUpdateOrderStatusInput,
} from "./adminOrders.validator.js";

export const getAdminOrders = asyncHandler(async (_req: Request, res: Response) => {
  const query = res.locals.validated?.query as AdminListOrdersQuery;
  const data = await listAdminOrders(query);

  res.status(200).json({
    success: true,
    data,
  });
});

export const getAdminOrder = asyncHandler(async (_req: Request, res: Response) => {
  const { orderReference } = res.locals.validated?.params as {
    orderReference: string;
  };
  const data = await getAdminOrderDetail(orderReference);

  res.status(200).json({
    success: true,
    data,
  });
});

export const getAdminOrderActivityLog = asyncHandler(
  async (_req: Request, res: Response) => {
    const { orderReference } = res.locals.validated?.params as {
      orderReference: string;
    };
    const activities = await getAdminOrderActivity(orderReference);

    res.status(200).json({
      success: true,
      data: { activities },
    });
  }
);

export const patchAdminOrderStatus = asyncHandler(
  async (req: Request, res: Response) => {
    const { orderReference } = res.locals.validated?.params as {
      orderReference: string;
    };
    const input = res.locals.validated?.body as AdminUpdateOrderStatusInput;
    const order = await updateAdminOrderStatus(orderReference, input, req.user!.id);

    res.status(200).json({
      success: true,
      data: { order },
    });
  }
);

export const patchAdminOrderShipment = asyncHandler(
  async (req: Request, res: Response) => {
    const { orderReference } = res.locals.validated?.params as {
      orderReference: string;
    };
    const input = res.locals.validated?.body as AdminUpdateOrderShipmentInput;
    const order = await updateAdminOrderShipment(orderReference, input, req.user!.id);

    res.status(200).json({
      success: true,
      data: { order },
    });
  }
);
