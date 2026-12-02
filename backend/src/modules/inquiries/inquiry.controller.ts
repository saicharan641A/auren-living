import type { Request, Response } from "express";
import { asyncHandler } from "../../utils/asyncHandler.js";
import { createInquiry } from "./inquiry.service.js";
import type { CreateInquiryInput } from "./inquiry.validator.js";

export const submitInquiry = asyncHandler(async (req: Request, res: Response) => {
  const input = res.locals.validated?.body as CreateInquiryInput;
  const receipt = await createInquiry(input, {
    userId: req.user?.id,
    ip: req.ip,
  });

  res.status(201).json({
    success: true,
    data: receipt,
  });
});
