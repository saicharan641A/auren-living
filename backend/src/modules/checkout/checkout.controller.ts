import type { Request, Response } from "express";
import { asyncHandler } from "../../utils/asyncHandler.js";
import { calculateCheckoutQuote } from "./checkout.service.js";
import type { CheckoutQuoteInput } from "./checkout.validator.js";

export const quoteCheckout = asyncHandler(async (_req: Request, res: Response) => {
  const input = res.locals.validated?.body as CheckoutQuoteInput;
  const quote = await calculateCheckoutQuote(input);

  res.status(200).json({
    success: true,
    data: quote,
  });
});
