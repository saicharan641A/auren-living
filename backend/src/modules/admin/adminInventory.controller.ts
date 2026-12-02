import type { Request, Response } from "express";
import { asyncHandler } from "../../utils/asyncHandler.js";
import {
  adjustVariantInventory,
  getProductInventoryDetail,
  listAdminInventory,
  listLowStockVariants,
} from "./adminInventory.service.js";
import type {
  AdminInventoryAdjustmentInput,
  AdminInventoryListQuery,
  AdminLowStockQuery,
} from "./adminInventory.validator.js";

export const getAdminInventory = asyncHandler(async (_req: Request, res: Response) => {
  const query = res.locals.validated?.query as AdminInventoryListQuery;
  const data = await listAdminInventory(query);

  res.status(200).json({
    success: true,
    data,
  });
});

export const getLowStockInventory = asyncHandler(async (_req: Request, res: Response) => {
  const query = res.locals.validated?.query as AdminLowStockQuery;
  const data = await listLowStockVariants(query);

  res.status(200).json({
    success: true,
    data,
  });
});

export const getProductInventory = asyncHandler(async (_req: Request, res: Response) => {
  const { productId } = res.locals.validated?.params as { productId: string };
  const data = await getProductInventoryDetail(productId);

  res.status(200).json({
    success: true,
    data,
  });
});

export const postInventoryAdjustment = asyncHandler(
  async (req: Request, res: Response) => {
    const input = res.locals.validated?.body as AdminInventoryAdjustmentInput;
    const data = await adjustVariantInventory(input, req.user!.id);

    res.status(201).json({
      success: true,
      data,
    });
  }
);
