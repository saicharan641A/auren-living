import type { OrderStatus, PaymentStatus } from "../orders/order.model.js";
import type { InternalPaymentStatus, PaymentDocument } from "./payment.model.js";

export interface PaymentInitiationDTO {
  paymentReference: string;
  orderReference: string;
  provider: "cashfree";
  environment: "sandbox";
  paymentSessionId: string;
  amountPaise: number;
  currency: "INR";
  status: InternalPaymentStatus;
  expiresAt: string | null;
}

export interface PaymentStatusDTO {
  paymentReference: string;
  orderReference: string;
  provider: "cashfree";
  status: InternalPaymentStatus;
  orderStatus: OrderStatus;
  orderPaymentStatus: PaymentStatus;
  amountPaise: number;
  currency: "INR";
  verifiedMethod?: string;
  paidAt: string | null;
}

export function serializePaymentInitiation(doc: PaymentDocument): PaymentInitiationDTO {
  return {
    paymentReference: doc.paymentReference,
    orderReference: doc.orderReference,
    provider: "cashfree",
    environment: "sandbox",
    paymentSessionId: doc.paymentSessionId,
    amountPaise: doc.amountPaise,
    currency: doc.currency,
    status: doc.status,
    expiresAt: doc.expiresAt ? doc.expiresAt.toISOString() : null,
  };
}

export function serializePaymentStatus(
  doc: PaymentDocument,
  orderStatus: OrderStatus,
  orderPaymentStatus: PaymentStatus
): PaymentStatusDTO {
  return {
    paymentReference: doc.paymentReference,
    orderReference: doc.orderReference,
    provider: "cashfree",
    status: doc.status,
    orderStatus,
    orderPaymentStatus,
    amountPaise: doc.amountPaise,
    currency: doc.currency,
    ...(doc.verifiedMethod ? { verifiedMethod: doc.verifiedMethod } : {}),
    paidAt: doc.paidAt ? doc.paidAt.toISOString() : null,
  };
}
