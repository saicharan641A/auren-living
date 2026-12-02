import type { Request, Response } from "express";
import { asyncHandler } from "../../utils/asyncHandler.js";
import { subscribeToNewsletter } from "./newsletter.service.js";
import type { SubscribeNewsletterInput } from "./newsletter.validator.js";

export const subscribe = asyncHandler(async (_req: Request, res: Response) => {
  const input = res.locals.validated?.body as SubscribeNewsletterInput;
  const result = await subscribeToNewsletter(input);

  res.status(result.isNew ? 201 : 200).json({
    success: true,
    message: result.isNew
      ? "You have been added to our private registry."
      : "You are already subscribed to our private registry.",
    data: result.subscription,
  });
});
