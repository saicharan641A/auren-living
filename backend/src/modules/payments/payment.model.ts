import mongoose, { Schema, type Document, type Model, type Types } from "mongoose";

export const PAYMENT_PROVIDERS = ["cashfree"] as const;
export type PaymentProvider = (typeof PAYMENT_PROVIDERS)[number];

export const INTERNAL_PAYMENT_STATUSES = [
  "initiated",
  "pending",
  "paid",
  "failed",
  "expired",
  "paid_after_expiry",
] as const;
export type InternalPaymentStatus = (typeof INTERNAL_PAYMENT_STATUSES)[number];

export interface PaymentDocument extends Document {
  paymentReference: string;
  order: Types.ObjectId;
  orderReference: string;
  provider: PaymentProvider;
  cashfreeOrderId: string;
  cfOrderId?: string;
  paymentSessionId: string;
  cfPaymentId?: string;
  bankReference?: string;
  amountPaise: number;
  currency: "INR";
  status: InternalPaymentStatus;
  verifiedMethod?: string;
  failureCode?: string;
  failureMessage?: string;
  idempotencyKey: string;
  expiresAt?: Date;
  paidAt?: Date;
  createdAt: Date;
  updatedAt: Date;
}

const PaymentSchema = new Schema<PaymentDocument>(
  {
    paymentReference: {
      type: String,
      required: true,
      unique: true,
      trim: true,
      uppercase: true,
    },
    order: { type: Schema.Types.ObjectId, ref: "Order", required: true },
    orderReference: { type: String, required: true, trim: true, uppercase: true },
    provider: { type: String, enum: PAYMENT_PROVIDERS, default: "cashfree" },
    cashfreeOrderId: { type: String, required: true, unique: true, trim: true },
    cfOrderId: { type: String, trim: true },
    paymentSessionId: { type: String, required: true, trim: true },
    cfPaymentId: { type: String, trim: true, default: undefined },
    bankReference: { type: String, trim: true },
    amountPaise: { type: Number, required: true, min: 1 },
    currency: { type: String, enum: ["INR"], default: "INR" },
    status: {
      type: String,
      enum: INTERNAL_PAYMENT_STATUSES,
      default: "initiated",
    },
    verifiedMethod: { type: String, trim: true },
    failureCode: { type: String, trim: true },
    failureMessage: { type: String, trim: true },
    idempotencyKey: { type: String, required: true, trim: true },
    expiresAt: { type: Date },
    paidAt: { type: Date },
  },
  { timestamps: true }
);

PaymentSchema.index({ order: 1, createdAt: -1 });
PaymentSchema.index({ orderReference: 1, idempotencyKey: 1 }, { unique: true });
PaymentSchema.index(
  { order: 1 },
  {
    unique: true,
    partialFilterExpression: { status: { $in: ["initiated", "pending"] } },
  }
);
PaymentSchema.index({ cfPaymentId: 1 }, { unique: true, sparse: true });

export const PaymentModel: Model<PaymentDocument> =
  mongoose.models.Payment || mongoose.model<PaymentDocument>("Payment", PaymentSchema);
