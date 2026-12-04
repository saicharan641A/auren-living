import mongoose, { Types } from "mongoose";
import { ApiError } from "../../utils/apiError.js";
import { OrderModel, type OrderStatus } from "../orders/order.model.js";
import { serializeOrder, type OrderDTO } from "../orders/order.serializer.js";
import { PaymentModel } from "../payments/payment.model.js";
import type {
  AdminListOrdersQuery,
  AdminUpdateOrderShipmentInput,
  AdminUpdateOrderStatusInput,
} from "./adminOrders.validator.js";
import { OrderActivityModel, type OrderActivityType } from "./orderActivity.model.js";

/**
 * Explicit allowed admin fulfilment transitions.
 * Cancellation/refund workflows are intentionally excluded until policy approval.
 */
export const ALLOWED_ADMIN_ORDER_TRANSITIONS: Record<OrderStatus, readonly OrderStatus[]> = {
  awaiting_payment: [],
  placed: ["confirmed", "processing"],
  confirmed: ["processing", "shipped"],
  processing: ["shipped"],
  shipped: ["delivered"],
  delivered: [],
  cancelled: [],
  expired: [],
  manual_review: [],
};

const SHIPMENT_ELIGIBLE_STATUSES = new Set<OrderStatus>([
  "confirmed",
  "processing",
  "shipped",
  "delivered",
]);

export interface OrderActivityDTO {
  id: string;
  orderReference: string;
  activityType: OrderActivityType;
  previousValue: Record<string, unknown>;
  newValue: Record<string, unknown>;
  reason: string;
  note?: string;
  adminUserId: string;
  createdAt: string;
}

export interface AdminOrderPaymentSummaryDTO {
  paymentReference: string;
  provider: "cashfree";
  status: string;
  amountPaise: number;
  currency: "INR";
  verifiedMethod?: string;
  paidAt: string | null;
}

function escapeRegex(raw: string): string {
  return raw.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function isTransactionUnsupportedError(error: unknown): boolean {
  if (!error || typeof error !== "object") return false;
  const err = error as { code?: number; message?: string };
  return (
    err.code === 20 ||
    (typeof err.message === "string" &&
      err.message.includes("Transaction numbers are only allowed"))
  );
}

function isPaymentEligibleForFulfilment(order: {
  paymentMethod: string;
  paymentStatus: string;
}): boolean {
  if (order.paymentStatus === "paid") {
    return true;
  }
  return order.paymentMethod === "cod" && order.paymentStatus === "cod_pending";
}

export async function listAdminOrders(query: AdminListOrdersQuery): Promise<{
  items: OrderDTO[];
  pagination: { page: number; limit: number; total: number; totalPages: number };
}> {
  const filter: Record<string, unknown> = {};
  if (query.orderStatus) {
    filter.orderStatus = query.orderStatus;
  }
  if (query.paymentStatus) {
    filter.paymentStatus = query.paymentStatus;
  }
  if (query.orderReference) {
    filter.orderReference = new RegExp(escapeRegex(query.orderReference), "i");
  }
  if (query.customerEmail) {
    filter["customer.email"] = new RegExp(escapeRegex(query.customerEmail), "i");
  }
  if (query.fromDate || query.toDate) {
    const createdAt: Record<string, Date> = {};
    if (query.fromDate) createdAt.$gte = query.fromDate;
    if (query.toDate) createdAt.$lte = query.toDate;
    filter.createdAt = createdAt;
  }

  const sortDirection = query.sortOrder === "asc" ? 1 : -1;
  const skip = (query.page - 1) * query.limit;

  const [docs, total] = await Promise.all([
    OrderModel.find(filter)
      .sort({ [query.sortBy]: sortDirection })
      .skip(skip)
      .limit(query.limit),
    OrderModel.countDocuments(filter),
  ]);

  return {
    items: docs.map(serializeOrder),
    pagination: {
      page: query.page,
      limit: query.limit,
      total,
      totalPages: Math.max(1, Math.ceil(total / query.limit)),
    },
  };
}

export async function getAdminOrderDetail(orderReference: string): Promise<{
  order: OrderDTO;
  payments: AdminOrderPaymentSummaryDTO[];
}> {
  const order = await OrderModel.findOne({
    orderReference: orderReference.toUpperCase(),
  });
  if (!order) {
    throw ApiError.notFound("Order not found", "ORDER_NOT_FOUND");
  }

  const payments = await PaymentModel.find({ order: order._id })
    .sort({ createdAt: -1 })
    .lean();

  return {
    order: serializeOrder(order),
    payments: payments.map((p) => ({
      paymentReference: p.paymentReference,
      provider: p.provider,
      status: p.status,
      amountPaise: p.amountPaise,
      currency: p.currency,
      ...(p.verifiedMethod ? { verifiedMethod: p.verifiedMethod } : {}),
      paidAt: p.paidAt ? p.paidAt.toISOString() : null,
    })),
  };
}

export async function getAdminOrderActivity(
  orderReference: string
): Promise<OrderActivityDTO[]> {
  const normalizedRef = orderReference.toUpperCase();
  const exists = await OrderModel.exists({ orderReference: normalizedRef });
  if (!exists) {
    throw ApiError.notFound("Order not found", "ORDER_NOT_FOUND");
  }

  const logs = await OrderActivityModel.find({ orderReference: normalizedRef })
    .sort({ createdAt: -1 })
    .limit(100)
    .lean();

  return logs.map((log) => ({
    id: log._id.toString(),
    orderReference: log.orderReference,
    activityType: log.activityType,
    previousValue: log.previousValue,
    newValue: log.newValue,
    reason: log.reason,
    ...(log.note ? { note: log.note } : {}),
    adminUserId: log.adminUser.toString(),
    createdAt: log.createdAt.toISOString(),
  }));
}

export async function updateAdminOrderStatus(
  orderReference: string,
  input: AdminUpdateOrderStatusInput,
  adminUserId: string
): Promise<OrderDTO> {
  const normalizedRef = orderReference.toUpperCase();
  const session = await mongoose.startSession();
  let updatedDto: OrderDTO | null = null;

  try {
    await session.withTransaction(async () => {
      const order = await OrderModel.findOne({ orderReference: normalizedRef }).session(
        session
      );
      if (!order) {
        throw ApiError.notFound("Order not found", "ORDER_NOT_FOUND");
      }

      if (
        input.expectedCurrentStatus &&
        order.orderStatus !== input.expectedCurrentStatus
      ) {
        throw ApiError.conflict(
          `Order status changed concurrently (current: ${order.orderStatus})`,
          "ORDER_STATUS_CONFLICT"
        );
      }

      const currentStatus = order.orderStatus;
      const allowedTargets = ALLOWED_ADMIN_ORDER_TRANSITIONS[currentStatus] || [];

      if (!allowedTargets.includes(input.orderStatus)) {
        throw ApiError.conflict(
          `Transition from "${currentStatus}" to "${input.orderStatus}" is not permitted`,
          "INVALID_ORDER_TRANSITION"
        );
      }

      if (!isPaymentEligibleForFulfilment(order)) {
        throw ApiError.conflict(
          "Unpaid or failed-payment orders cannot be moved to fulfilment",
          "ORDER_PAYMENT_REQUIRED"
        );
      }

      const updated = await OrderModel.findOneAndUpdate(
        {
          _id: order._id,
          orderStatus: currentStatus,
        },
        {
          $set: { orderStatus: input.orderStatus },
        },
        { session, returnDocument: "after" }
      );

      if (!updated) {
        throw ApiError.conflict(
          "Order status changed concurrently; please refresh and retry",
          "ORDER_STATUS_CONFLICT"
        );
      }

      await OrderActivityModel.create(
        [
          {
            order: updated._id,
            orderReference: updated.orderReference,
            activityType: "status_changed",
            previousValue: { orderStatus: currentStatus },
            newValue: { orderStatus: input.orderStatus },
            reason: input.reason,
            ...(input.note ? { note: input.note } : {}),
            adminUser: new Types.ObjectId(adminUserId),
          },
        ],
        { session }
      );

      updatedDto = serializeOrder(updated);
    });
  } catch (error) {
    if (isTransactionUnsupportedError(error)) {
      throw ApiError.internal(
        "Transactional order update is unavailable",
        "TRANSACTION_UNAVAILABLE"
      );
    }
    throw error;
  } finally {
    await session.endSession();
  }

  return updatedDto!;
}

export async function updateAdminOrderShipment(
  orderReference: string,
  input: AdminUpdateOrderShipmentInput,
  adminUserId: string
): Promise<OrderDTO> {
  const normalizedRef = orderReference.toUpperCase();
  const session = await mongoose.startSession();
  let updatedDto: OrderDTO | null = null;

  try {
    await session.withTransaction(async () => {
      const order = await OrderModel.findOne({ orderReference: normalizedRef }).session(
        session
      );
      if (!order) {
        throw ApiError.notFound("Order not found", "ORDER_NOT_FOUND");
      }

      if (!SHIPMENT_ELIGIBLE_STATUSES.has(order.orderStatus)) {
        throw ApiError.conflict(
          `Shipment cannot be updated while order status is "${order.orderStatus}"`,
          "INVALID_ORDER_TRANSITION"
        );
      }

      if (!isPaymentEligibleForFulfilment(order)) {
        throw ApiError.conflict(
          "Cannot attach shipment to an unpaid order",
          "ORDER_PAYMENT_REQUIRED"
        );
      }

      const previousShipment = order.shipment
        ? {
            carrier: order.shipment.carrier,
            trackingNumber: order.shipment.trackingNumber,
            ...(order.shipment.trackingUrl ? { trackingUrl: order.shipment.trackingUrl } : {}),
            ...(order.shipment.estimatedDelivery
              ? { estimatedDelivery: order.shipment.estimatedDelivery }
              : {}),
          }
        : null;

      const nextShipment = {
        carrier: input.carrier,
        trackingNumber: input.trackingNumber,
        ...(input.trackingUrl ? { trackingUrl: input.trackingUrl } : {}),
        dispatchedAt: order.shipment?.dispatchedAt ?? new Date(),
        ...(input.estimatedDelivery
          ? { estimatedDelivery: input.estimatedDelivery }
          : {}),
        ...(input.notes ? { notes: input.notes } : {}),
      };

      const updated = await OrderModel.findOneAndUpdate(
        {
          _id: order._id,
          orderStatus: order.orderStatus,
        },
        {
          $set: { shipment: nextShipment },
        },
        { session, returnDocument: "after" }
      );

      if (!updated) {
        throw ApiError.conflict(
          "Order changed concurrently; please refresh and retry",
          "ORDER_STATUS_CONFLICT"
        );
      }

      await OrderActivityModel.create(
        [
          {
            order: updated._id,
            orderReference: updated.orderReference,
            activityType: "shipment_updated",
            previousValue: { shipment: previousShipment },
            newValue: {
              shipment: {
                carrier: nextShipment.carrier,
                trackingNumber: nextShipment.trackingNumber,
                ...(nextShipment.trackingUrl ? { trackingUrl: nextShipment.trackingUrl } : {}),
                ...(nextShipment.estimatedDelivery
                  ? { estimatedDelivery: nextShipment.estimatedDelivery }
                  : {}),
              },
            },
            reason: input.reason,
            adminUser: new Types.ObjectId(adminUserId),
          },
        ],
        { session }
      );

      updatedDto = serializeOrder(updated);
    });
  } catch (error) {
    if (isTransactionUnsupportedError(error)) {
      throw ApiError.internal(
        "Transactional shipment update is unavailable",
        "TRANSACTION_UNAVAILABLE"
      );
    }
    throw error;
  } finally {
    await session.endSession();
  }

  return updatedDto!;
}
