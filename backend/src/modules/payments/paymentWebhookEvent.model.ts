import mongoose, { Schema, type Document, type Model } from "mongoose";

export interface PaymentWebhookEventDocument extends Document {
  dedupKey: string;
  provider: "cashfree";
  eventType: string;
  cashfreeOrderId: string;
  cfPaymentId?: string;
  processedAt: Date;
}

const PaymentWebhookEventSchema = new Schema<PaymentWebhookEventDocument>(
  {
    dedupKey: { type: String, required: true, unique: true },
    provider: { type: String, enum: ["cashfree"], default: "cashfree" },
    eventType: { type: String, required: true },
    cashfreeOrderId: { type: String, required: true },
    cfPaymentId: { type: String },
    processedAt: { type: Date, default: Date.now },
  },
  { timestamps: true }
);

export const PaymentWebhookEventModel: Model<PaymentWebhookEventDocument> =
  mongoose.models.PaymentWebhookEvent ||
  mongoose.model<PaymentWebhookEventDocument>(
    "PaymentWebhookEvent",
    PaymentWebhookEventSchema
  );
