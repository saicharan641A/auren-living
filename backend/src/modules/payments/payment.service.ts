import crypto from "node:crypto";
import mongoose from "mongoose";
import { z } from "zod";
import { getCashfreeConfig } from "../../config/cashfree.js";
import { ApiError } from "../../utils/apiError.js";
import { isValidPaise } from "../../utils/money.js";
import { hashTokenSha256, timingSafeEqualStrings } from "../../utils/security.js";
import type { UserRole } from "../auth/user.model.js";
import { OrderModel, type OrderDocument } from "../orders/order.model.js";
import {
  evaluateCheckoutReadiness,
  getEffectiveStoreConfig,
} from "../storeConfig/storeConfig.service.js";
import {
  createCashfreeOrder,
  getCashfreeOrder,
  getCashfreeOrderPayments,
  verifyCashfreeWebhookSignature,
} from "./cashfree.provider.js";
import { PaymentModel, type PaymentDocument } from "./payment.model.js";
import {
  serializePaymentInitiation,
  serializePaymentStatus,
  type PaymentInitiationDTO,
  type PaymentStatusDTO,
} from "./payment.serializer.js";
import { PaymentWebhookEventModel } from "./paymentWebhookEvent.model.js";

export interface PaymentActor {
  userId?: string;
  userRole?: UserRole;
  guestOrderToken?: string;
}

const cashfreeWebhookSchema = z.object({
  type: z.string().min(1),
  data: z.object({
    order: z.object({
      order_id: z.string().min(1),
      order_amount: z.number().optional(),
      order_currency: z.string().optional(),
    }),
    payment: z.object({
      cf_payment_id: z.union([z.string(), z.number()]).transform(String),
      payment_status: z.string().min(1),
      payment_amount: z.number(),
      payment_currency: z.string().min(1),
      payment_group: z.string().optional(),
      bank_reference: z.string().nullable().optional(),
      payment_message: z.string().nullable().optional(),
    }),
    error_details: z
      .object({
        error_code: z.string().nullable().optional(),
        error_description: z.string().nullable().optional(),
      })
      .nullable()
      .optional(),
  }),
});

function generatePaymentReference(): string {
  const year = new Date().getFullYear();
  const suffix = crypto.randomBytes(4).toString("hex").toUpperCase();
  return `PAY-${year}-${suffix}`;
}

export function generateCashfreeOrderId(
  orderReference: string,
  idempotencyKey: string
): string {
  const safeRef = orderReference.replace(/[^a-zA-Z0-9_-]/g, "").slice(0, 30);
  const keyHash = hashTokenSha256(idempotencyKey).slice(0, 8).toUpperCase();
  return `CF-${safeRef}-${keyHash}`.slice(0, 45);
}

/**
 * Generates a deterministic RFC 4122-compatible UUID from orderReference + idempotencyKey
 * for Cashfree's x-idempotency-key header.
 */
export function generateDeterministicUuid(
  orderReference: string,
  idempotencyKey: string
): string {
  const hash = crypto
    .createHash("sha256")
    .update(`${orderReference}:${idempotencyKey}`, "utf8")
    .digest();

  // Set version 5 (0101) and RFC 4122 variant (10xx)
  hash[6] = (hash[6] & 0x0f) | 0x50;
  hash[8] = (hash[8] & 0x3f) | 0x80;

  const hex = hash.subarray(0, 16).toString("hex");
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20, 32)}`;
}

function assertOrderAccess(order: OrderDocument, actor: PaymentActor): void {
  if (actor.userId) {
    if (actor.userRole === "admin" || order.user?.toString() === actor.userId) {
      return;
    }
    throw ApiError.forbidden("You do not have access to this order", "ORDER_ACCESS_DENIED");
  }

  if (!order.user && actor.guestOrderToken && order.guestAccessTokenHash) {
    const incomingHash = hashTokenSha256(actor.guestOrderToken);
    const tokenMatch = timingSafeEqualStrings(incomingHash, order.guestAccessTokenHash);
    const notRevoked = !order.guestAccessRevokedAt;
    const notExpired =
      Boolean(order.guestAccessExpiresAt) &&
      (order.guestAccessExpiresAt as Date).getTime() > Date.now();

    if (tokenMatch && notRevoked && notExpired) {
      return;
    }
  }

  throw ApiError.forbidden("You do not have access to this order", "ORDER_ACCESS_DENIED");
}

export async function initiatePayment(
  orderReference: string,
  actor: PaymentActor,
  idempotencyKeyHeader: string | undefined
): Promise<PaymentInitiationDTO> {
  const idempotencyKey = idempotencyKeyHeader?.trim();
  if (!idempotencyKey) {
    throw ApiError.badRequest(
      "Idempotency-Key header is required to initiate payment",
      "IDEMPOTENCY_KEY_REQUIRED"
    );
  }

  const order = await OrderModel.findOne({
    orderReference: orderReference.toUpperCase(),
  }).select("+guestAccessTokenHash");

  if (!order) {
    throw ApiError.notFound("Order not found", "ORDER_NOT_FOUND");
  }

  assertOrderAccess(order, actor);

  const config = await getEffectiveStoreConfig();
  const readiness = evaluateCheckoutReadiness(
    config,
    order.delivery.tier,
    order.paymentMethod
  );
  if (readiness.blockingReasons.length > 0) {
    throw ApiError.conflict(
      "Checkout configuration is pending approval",
      "CHECKOUT_CONFIGURATION_PENDING",
      { blockingReasons: readiness.blockingReasons }
    );
  }

  const existingKeyElsewhere = await PaymentModel.findOne({ idempotencyKey });
  if (existingKeyElsewhere) {
    if (existingKeyElsewhere.orderReference !== order.orderReference) {
      throw ApiError.conflict(
        "Idempotency-Key was already used for a different order",
        "IDEMPOTENCY_KEY_MISMATCH"
      );
    }
    if (
      existingKeyElsewhere.paymentSessionId !== "PENDING_GATEWAY" &&
      existingKeyElsewhere.paymentSessionId !== "PENDING_RECOVERY"
    ) {
      return serializePaymentInitiation(existingKeyElsewhere);
    }
    if (existingKeyElsewhere.paymentSessionId === "PENDING_GATEWAY") {
      throw ApiError.conflict(
        "Payment initiation is already in progress for this order",
        "PAYMENT_ATTEMPT_IN_PROGRESS"
      );
    }
    // PENDING_RECOVERY: previous call timed out ambiguously; try recovering remote order first
    const recovered = await getCashfreeOrder(existingKeyElsewhere.cashfreeOrderId);
    if (recovered) {
      existingKeyElsewhere.cfOrderId = recovered.cf_order_id;
      existingKeyElsewhere.paymentSessionId = recovered.payment_session_id;
      await existingKeyElsewhere.save();
      return serializePaymentInitiation(existingKeyElsewhere);
    }
    // Remote order does not exist (404): re-create using the same deterministic ID & UUID
    const gatewayUuid = generateDeterministicUuid(order.orderReference, idempotencyKey);
    const cashfreeConfig = getCashfreeConfig();
    const cfOrder = await createCashfreeOrder(
      {
        order_id: existingKeyElsewhere.cashfreeOrderId,
        order_amount: Number((order.totalPaise / 100).toFixed(2)),
        order_currency: "INR",
        customer_details: {
          customer_id: order.user ? order.user.toString() : `guest_${order.orderReference}`,
          customer_name: `${order.customer.firstName} ${order.customer.lastName}`.trim(),
          customer_email: order.customer.email,
          customer_phone: order.customer.phone,
        },
        order_meta: {
          return_url: cashfreeConfig.returnUrl.replace(
            "{order_id}",
            encodeURIComponent(order.orderReference)
          ),
          notify_url: cashfreeConfig.webhookUrl,
        },
        order_expiry_time: order.reservationExpiresAt!.toISOString(),
      },
      gatewayUuid
    );
    existingKeyElsewhere.cfOrderId = cfOrder.cf_order_id;
    existingKeyElsewhere.paymentSessionId = cfOrder.payment_session_id;
    await existingKeyElsewhere.save();
    return serializePaymentInitiation(existingKeyElsewhere);
  }

  const existingActiveForOrder = await PaymentModel.findOne({
    order: order._id,
    status: { $in: ["initiated", "pending"] },
  });
  if (existingActiveForOrder) {
    if (
      existingActiveForOrder.paymentSessionId === "PENDING_GATEWAY" ||
      existingActiveForOrder.paymentSessionId === "PENDING_RECOVERY"
    ) {
      throw ApiError.conflict(
        "Payment initiation is already in progress for this order",
        "PAYMENT_ATTEMPT_IN_PROGRESS"
      );
    }
    return serializePaymentInitiation(existingActiveForOrder);
  }

  if (order.paymentMethod === "cod") {
    throw ApiError.conflict(
      "Online payment cannot be initiated for Cash on Delivery orders",
      "INVALID_PAYMENT_METHOD"
    );
  }

  if (
    order.orderStatus !== "awaiting_payment" ||
    order.inventoryReleased ||
    (order.paymentStatus !== "awaiting_initiation" && order.paymentStatus !== "failed")
  ) {
    throw ApiError.conflict(
      "Order is not eligible for payment initiation",
      "ORDER_NOT_PAYABLE"
    );
  }

  if (
    !order.reservationExpiresAt ||
    order.reservationExpiresAt.getTime() <= Date.now()
  ) {
    throw ApiError.conflict(
      "Inventory reservation for this order has expired",
      "RESERVATION_EXPIRED"
    );
  }

  if (
    !isValidPaise(order.totalPaise, { allowZero: false }) ||
    order.totalPaise < 100 ||
    order.currency !== "INR"
  ) {
    throw ApiError.badRequest(
      "Order payable amount must be at least ₹1.00 (100 paise) in INR",
      "INVALID_MONEY_AMOUNT"
    );
  }

  const cashfreeConfig = getCashfreeConfig();
  const cashfreeOrderId = generateCashfreeOrderId(
    order.orderReference,
    idempotencyKey
  );
  const gatewayIdempotencyUuid = generateDeterministicUuid(
    order.orderReference,
    idempotencyKey
  );
  const orderAmountInr = Number((order.totalPaise / 100).toFixed(2));

  // Acquire atomic DB lock BEFORE calling Cashfree so concurrent requests
  // (same or different idempotency keys) cannot create duplicate Cashfree orders.
  let lockDoc: PaymentDocument;
  try {
    lockDoc = await PaymentModel.create({
      paymentReference: generatePaymentReference(),
      order: order._id,
      orderReference: order.orderReference,
      provider: "cashfree",
      cashfreeOrderId,
      paymentSessionId: "PENDING_GATEWAY",
      amountPaise: order.totalPaise,
      currency: "INR",
      status: "initiated",
      idempotencyKey,
      expiresAt: order.reservationExpiresAt,
    });
  } catch (error) {
    const isDup =
      typeof error === "object" &&
      error !== null &&
      "code" in error &&
      (error as { code?: number }).code === 11000;

    if (isDup) {
      const winner = await PaymentModel.findOne({
        order: order._id,
        status: { $in: ["initiated", "pending"] },
      });
      if (winner && winner.paymentSessionId !== "PENDING_GATEWAY") {
        return serializePaymentInitiation(winner);
      }
      throw ApiError.conflict(
        "Payment initiation is already in progress for this order",
        "PAYMENT_ATTEMPT_IN_PROGRESS"
      );
    }
    throw error;
  }

  try {
    const cfOrder = await createCashfreeOrder(
      {
        order_id: cashfreeOrderId,
        order_amount: orderAmountInr,
        order_currency: "INR",
        customer_details: {
          customer_id: order.user ? order.user.toString() : `guest_${order.orderReference}`,
          customer_name: `${order.customer.firstName} ${order.customer.lastName}`.trim(),
          customer_email: order.customer.email,
          customer_phone: order.customer.phone,
        },
        order_meta: {
          return_url: cashfreeConfig.returnUrl.replace(
            "{order_id}",
            encodeURIComponent(order.orderReference)
          ),
          notify_url: cashfreeConfig.webhookUrl,
        },
        order_expiry_time: order.reservationExpiresAt.toISOString(),
      },
      gatewayIdempotencyUuid
    );

    lockDoc.cfOrderId = cfOrder.cf_order_id;
    lockDoc.paymentSessionId = cfOrder.payment_session_id;
    await lockDoc.save();

    return serializePaymentInitiation(lockDoc);
  } catch (error) {
    // On ambiguous timeout/network error, keep lock in PENDING_RECOVERY so retry
    // checks GET /orders/{order_id} before creating a new remote order.
    if (
      error instanceof ApiError &&
      (error.code === "PAYMENT_GATEWAY_TIMEOUT" ||
        error.code === "PAYMENT_GATEWAY_UNAVAILABLE")
    ) {
      lockDoc.paymentSessionId = "PENDING_RECOVERY";
      await lockDoc.save();
    } else {
      await PaymentModel.deleteOne({
        _id: lockDoc._id,
        paymentSessionId: "PENDING_GATEWAY",
      });
    }
    throw error;
  }
}

async function applyVerifiedPaymentOutcome(params: {
  paymentId: mongoose.Types.ObjectId;
  cfOrderId: string;
  cfPaymentId: string;
  cfStatus: string;
  amountInr: number;
  currency: string;
  method?: string;
  bankReference?: string | null;
  failureCode?: string | null;
  failureMessage?: string | null;
}): Promise<{ payment: PaymentDocument; order: OrderDocument }> {
  const session = await mongoose.startSession();
  let updatedPayment: PaymentDocument | null = null;
  let updatedOrder: OrderDocument | null = null;

  try {
    await session.withTransaction(async () => {
      const payment = await PaymentModel.findById(params.paymentId).session(session);
      if (!payment) {
        throw ApiError.notFound("Payment record not found", "PAYMENT_NOT_FOUND");
      }

      if (payment.cashfreeOrderId !== params.cfOrderId) {
        throw ApiError.conflict(
          "Gateway order ID mismatch",
          "PAYMENT_RECONCILIATION_MISMATCH"
        );
      }

      const order = await OrderModel.findById(payment.order).session(session);
      if (!order) {
        throw ApiError.notFound("Order not found", "ORDER_NOT_FOUND");
      }

      // Never allow failed/pending updates to downgrade an already verified payment
      if (payment.status === "paid" || payment.status === "paid_after_expiry") {
        updatedPayment = payment;
        updatedOrder = order;
        return;
      }

      const normalizedStatus = params.cfStatus.toUpperCase();

      if (normalizedStatus === "SUCCESS") {
        const verifiedPaise = Math.round(params.amountInr * 100);
        if (
          params.currency.toUpperCase() !== "INR" ||
          verifiedPaise !== payment.amountPaise ||
          verifiedPaise !== order.totalPaise
        ) {
          throw ApiError.conflict(
            "Verified payment amount or currency mismatch",
            "PAYMENT_AMOUNT_MISMATCH"
          );
        }

        const reservationStillValid =
          order.orderStatus === "awaiting_payment" &&
          !order.inventoryReleased &&
          Boolean(order.reservationExpiresAt) &&
          (order.reservationExpiresAt as Date).getTime() > Date.now();

        payment.cfPaymentId = params.cfPaymentId;
        if (params.method) payment.verifiedMethod = params.method;
        if (params.bankReference) payment.bankReference = params.bankReference;
        payment.paidAt = new Date();

        if (reservationStillValid) {
          payment.status = "paid";
          order.orderStatus = "confirmed";
          order.paymentStatus = "paid";
        } else {
          // Late payment after reservation expiry: record safely for manual review
          payment.status = "paid_after_expiry";
          order.orderStatus = "manual_review";
          order.paymentStatus = "paid_after_expiry";
        }

        await payment.save({ session });
        await order.save({ session });
      } else if (
        normalizedStatus === "FAILED" ||
        normalizedStatus === "USER_DROPPED" ||
        normalizedStatus === "CANCELLED"
      ) {
        payment.status = "failed";
        if (params.failureCode) payment.failureCode = params.failureCode;
        if (params.failureMessage) payment.failureMessage = params.failureMessage;
        await payment.save({ session });

        if (order.orderStatus === "awaiting_payment") {
          order.paymentStatus = "failed";
          await order.save({ session });
        }
      } else if (normalizedStatus === "PENDING") {
        if (payment.status === "initiated") {
          payment.status = "pending";
          await payment.save({ session });
        }
      }

      updatedPayment = payment;
      updatedOrder = order;
    });
  } finally {
    await session.endSession();
  }

  return { payment: updatedPayment!, order: updatedOrder! };
}

export async function verifyPaymentStatus(
  paymentReference: string,
  actor: PaymentActor
): Promise<PaymentStatusDTO> {
  const payment = await PaymentModel.findOne({
    paymentReference: paymentReference.toUpperCase(),
  });
  if (!payment) {
    throw ApiError.notFound("Payment not found", "PAYMENT_NOT_FOUND");
  }

  const order = await OrderModel.findById(payment.order).select("+guestAccessTokenHash");
  if (!order) {
    throw ApiError.notFound("Order not found", "ORDER_NOT_FOUND");
  }

  assertOrderAccess(order, actor);

  if (payment.status === "paid" || payment.status === "paid_after_expiry") {
    return serializePaymentStatus(payment, order.orderStatus, order.paymentStatus);
  }

  const attempts = await getCashfreeOrderPayments(payment.cashfreeOrderId);
  if (attempts.length === 0) {
    return serializePaymentStatus(payment, order.orderStatus, order.paymentStatus);
  }

  const chosen =
    attempts.find((a) => a.payment_status?.toUpperCase() === "SUCCESS") ||
    attempts.find((a) => a.payment_status?.toUpperCase() === "PENDING") ||
    attempts[0];

  const reconciled = await applyVerifiedPaymentOutcome({
    paymentId: payment._id as mongoose.Types.ObjectId,
    cfOrderId: chosen.order_id,
    cfPaymentId: String(chosen.cf_payment_id),
    cfStatus: chosen.payment_status,
    amountInr: chosen.payment_amount,
    currency: chosen.payment_currency,
    method: chosen.payment_group,
    bankReference: chosen.bank_reference,
    failureMessage: chosen.payment_message,
  });

  return serializePaymentStatus(
    reconciled.payment,
    reconciled.order.orderStatus,
    reconciled.order.paymentStatus
  );
}

export async function processCashfreeWebhook(
  rawBodyBuffer: Buffer,
  signatureHeader: string | undefined,
  timestampHeader: string | undefined
): Promise<{ received: boolean; duplicate: boolean }> {
  const rawBody = rawBodyBuffer.toString("utf8");

  if (!verifyCashfreeWebhookSignature(rawBody, signatureHeader, timestampHeader)) {
    throw ApiError.unauthorized(
      "Invalid webhook signature",
      "INVALID_WEBHOOK_SIGNATURE"
    );
  }

  // Validate numeric webhook timestamp (supports seconds or milliseconds) and reject >24h stale replays
  const parsedTs = Number(timestampHeader);
  if (!Number.isFinite(parsedTs) || parsedTs <= 0) {
    throw ApiError.unauthorized("Invalid webhook timestamp", "INVALID_WEBHOOK_SIGNATURE");
  }
  const tsMs = parsedTs < 1e12 ? parsedTs * 1000 : parsedTs;
  const MAX_WEBHOOK_AGE_MS = 24 * 60 * 60 * 1000;
  if (Math.abs(Date.now() - tsMs) > MAX_WEBHOOK_AGE_MS) {
    throw ApiError.unauthorized("Stale webhook timestamp", "WEBHOOK_TIMESTAMP_STALE");
  }

  let parsedJson: unknown;
  try {
    parsedJson = JSON.parse(rawBody);
  } catch {
    throw ApiError.badRequest("Malformed webhook payload", "INVALID_WEBHOOK_PAYLOAD");
  }

  const parsed = cashfreeWebhookSchema.safeParse(parsedJson);
  if (!parsed.success) {
    throw ApiError.badRequest("Unsupported webhook payload", "INVALID_WEBHOOK_PAYLOAD");
  }

  const { type: eventType, data } = parsed.data;
  const cfOrderId = data.order.order_id;
  const cfPaymentId = data.payment.cf_payment_id;
  const paymentStatus = data.payment.payment_status.toUpperCase();

  const dedupKey = `${eventType}:${cfOrderId}:${cfPaymentId}:${paymentStatus}`;

  try {
    await PaymentWebhookEventModel.create({
      dedupKey,
      provider: "cashfree",
      eventType,
      cashfreeOrderId: cfOrderId,
      cfPaymentId,
    });
  } catch (error) {
    const isDup =
      typeof error === "object" &&
      error !== null &&
      "code" in error &&
      (error as { code?: number }).code === 11000;

    if (isDup) {
      return { received: true, duplicate: true };
    }
    throw error;
  }

  const payment = await PaymentModel.findOne({ cashfreeOrderId: cfOrderId });
  if (!payment) {
    throw ApiError.notFound("Matching payment record not found", "PAYMENT_NOT_FOUND");
  }

  await applyVerifiedPaymentOutcome({
    paymentId: payment._id as mongoose.Types.ObjectId,
    cfOrderId,
    cfPaymentId,
    cfStatus: paymentStatus,
    amountInr: data.payment.payment_amount,
    currency: data.payment.payment_currency,
    method: data.payment.payment_group,
    bankReference: data.payment.bank_reference,
    failureCode: data.error_details?.error_code,
    failureMessage:
      data.error_details?.error_description || data.payment.payment_message,
  });

  return { received: true, duplicate: false };
}
