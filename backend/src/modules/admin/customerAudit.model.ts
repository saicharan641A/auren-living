import mongoose, { Schema, type Document, type Model, type Types } from "mongoose";

export const CUSTOMER_AUDIT_ACTIVITY_TYPES = [
  "status_changed",
  "classification_changed",
] as const;
export type CustomerAuditActivityType = (typeof CUSTOMER_AUDIT_ACTIVITY_TYPES)[number];

export interface CustomerAuditDocument extends Document {
  targetUser: Types.ObjectId;
  activityType: CustomerAuditActivityType;
  previousValue: Record<string, unknown>;
  newValue: Record<string, unknown>;
  reason: string;
  note?: string;
  adminUser: Types.ObjectId;
  createdAt: Date;
  updatedAt: Date;
}

const CustomerAuditSchema = new Schema<CustomerAuditDocument>(
  {
    targetUser: { type: Schema.Types.ObjectId, ref: "User", required: true },
    activityType: {
      type: String,
      enum: CUSTOMER_AUDIT_ACTIVITY_TYPES,
      required: true,
    },
    previousValue: { type: Schema.Types.Mixed, required: true },
    newValue: { type: Schema.Types.Mixed, required: true },
    reason: { type: String, required: true, trim: true, minlength: 3, maxlength: 200 },
    note: { type: String, trim: true, maxlength: 500 },
    adminUser: { type: Schema.Types.ObjectId, ref: "User", required: true },
  },
  { timestamps: true }
);

CustomerAuditSchema.index({ targetUser: 1, createdAt: -1 });
CustomerAuditSchema.index({ adminUser: 1, createdAt: -1 });
CustomerAuditSchema.index({ createdAt: -1 });

export const CustomerAuditModel: Model<CustomerAuditDocument> =
  mongoose.models.CustomerAudit ||
  mongoose.model<CustomerAuditDocument>("CustomerAudit", CustomerAuditSchema);
