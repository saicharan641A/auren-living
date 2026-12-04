import mongoose, { Schema, type Document, type Model, type Types } from "mongoose";

export const ORDER_ACTIVITY_TYPES = ["status_changed", "shipment_updated"] as const;
export type OrderActivityType = (typeof ORDER_ACTIVITY_TYPES)[number];

export interface OrderActivityDocument extends Document {
  order: Types.ObjectId;
  orderReference: string;
  activityType: OrderActivityType;
  previousValue: Record<string, unknown>;
  newValue: Record<string, unknown>;
  reason: string;
  note?: string;
  adminUser: Types.ObjectId;
  createdAt: Date;
  updatedAt: Date;
}

const OrderActivitySchema = new Schema<OrderActivityDocument>(
  {
    order: { type: Schema.Types.ObjectId, ref: "Order", required: true },
    orderReference: { type: String, required: true, trim: true, uppercase: true },
    activityType: { type: String, enum: ORDER_ACTIVITY_TYPES, required: true },
    previousValue: { type: Schema.Types.Mixed, required: true },
    newValue: { type: Schema.Types.Mixed, required: true },
    reason: { type: String, required: true, trim: true, minlength: 3, maxlength: 200 },
    note: { type: String, trim: true, maxlength: 500 },
    adminUser: { type: Schema.Types.ObjectId, ref: "User", required: true },
  },
  { timestamps: true }
);

OrderActivitySchema.index({ orderReference: 1, createdAt: -1 });
OrderActivitySchema.index({ adminUser: 1, createdAt: -1 });
OrderActivitySchema.index({ createdAt: -1 });

export const OrderActivityModel: Model<OrderActivityDocument> =
  mongoose.models.OrderActivity ||
  mongoose.model<OrderActivityDocument>("OrderActivity", OrderActivitySchema);
