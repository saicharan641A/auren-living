import type { Request, Response } from "express";
import { GUEST_ORDER_COOKIE } from "../../config/auth.js";
import { ApiError } from "../../utils/apiError.js";
import { asyncHandler } from "../../utils/asyncHandler.js";
import {
  initiatePayment,
  processCashfreeWebhook,
  verifyPaymentStatus,
} from "./payment.service.js";
import type {
  InitiatePaymentInput,
  PaymentReferenceParamsInput,
} from "./payment.validator.js";

function extractGuestOrderToken(req: Request): string | undefined {
  const cookieToken = req.cookies?.[GUEST_ORDER_COOKIE];
  if (typeof cookieToken === "string" && cookieToken.trim().length > 0) {
    return cookieToken.trim();
  }

  const headerToken = req.get("x-order-access-token");
  if (typeof headerToken === "string" && headerToken.trim().length > 0) {
    return headerToken.trim();
  }

  return undefined;
}

export const initiate = asyncHandler(async (req: Request, res: Response) => {
  const { orderReference } = res.locals.validated?.body as InitiatePaymentInput;
  const idempotencyKey = req.get("idempotency-key");
  const guestOrderToken = extractGuestOrderToken(req);

  const data = await initiatePayment(
    orderReference,
    {
      userId: req.user?.id,
      userRole: req.user?.role,
      guestOrderToken,
    },
    idempotencyKey
  );

  res.status(200).json({
    success: true,
    data,
  });
});

export const getStatus = asyncHandler(async (req: Request, res: Response) => {
  const { paymentReference } = res.locals.validated
    ?.params as PaymentReferenceParamsInput;
  const guestOrderToken = extractGuestOrderToken(req);

  const data = await verifyPaymentStatus(paymentReference, {
    userId: req.user?.id,
    userRole: req.user?.role,
    guestOrderToken,
  });

  res.status(200).json({
    success: true,
    data,
  });
});

export const webhook = asyncHandler(async (req: Request, res: Response) => {
  if (!Buffer.isBuffer(req.body)) {
    throw ApiError.badRequest(
      "Raw webhook payload is required",
      "INVALID_WEBHOOK_PAYLOAD"
    );
  }

  const signature = req.get("x-webhook-signature");
  const timestamp = req.get("x-webhook-timestamp");

  const result = await processCashfreeWebhook(req.body, signature, timestamp);

  res.status(200).json({
    success: true,
    data: result,
  });
});
