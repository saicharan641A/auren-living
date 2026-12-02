import type { Request, Response } from "express";
import { asyncHandler } from "../../utils/asyncHandler.js";
import { getPublicStoreConfig } from "./storeConfig.service.js";

export const getStoreConfig = asyncHandler(async (_req: Request, res: Response) => {
  const config = await getPublicStoreConfig();

  res.status(200).json({
    success: true,
    data: config,
  });
});
