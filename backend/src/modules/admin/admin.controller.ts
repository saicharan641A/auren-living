import type { Request, Response } from "express";
import { asyncHandler } from "../../utils/asyncHandler.js";
import { getCurrentUser } from "../auth/auth.service.js";

export const getAdminProfile = asyncHandler(async (req: Request, res: Response) => {
  const admin = await getCurrentUser(req.user!.id);

  res.status(200).json({
    success: true,
    data: { admin },
  });
});
