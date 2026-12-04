import type { Request, Response } from "express";
import { asyncHandler } from "../../utils/asyncHandler.js";
import {
  getAdminStoreConfig,
  listStoreConfigHistory,
  updateAdminStoreConfig,
} from "./adminStoreConfig.service.js";
import type {
  AdminStoreConfigHistoryQuery,
  AdminUpdateStoreConfigInput,
} from "./adminStoreConfig.validator.js";

export const getStoreConfigAdmin = asyncHandler(
  async (_req: Request, res: Response) => {
    const config = await getAdminStoreConfig();

    res.status(200).json({
      success: true,
      data: { config },
    });
  }
);

export const patchStoreConfigAdmin = asyncHandler(
  async (req: Request, res: Response) => {
    const input = res.locals.validated?.body as AdminUpdateStoreConfigInput;
    const config = await updateAdminStoreConfig(input, req.user!.id);

    res.status(200).json({
      success: true,
      data: { config },
    });
  }
);

export const getStoreConfigHistoryAdmin = asyncHandler(
  async (_req: Request, res: Response) => {
    const query = res.locals.validated?.query as AdminStoreConfigHistoryQuery;
    const data = await listStoreConfigHistory(query);

    res.status(200).json({
      success: true,
      data,
    });
  }
);
