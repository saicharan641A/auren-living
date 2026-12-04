import mongoose, { Schema, type Document, type Model, type Types } from "mongoose";

export interface StoreConfigAuditDocument extends Document {
  configKey: string;
  changedFields: string[];
  previousValue: Record<string, unknown>;
  newValue: Record<string, unknown>;
  reason: string;
  note?: string;
  adminUser: Types.ObjectId;
  createdAt: Date;
  updatedAt: Date;
}

const StoreConfigAuditSchema = new Schema<StoreConfigAuditDocument>(
  {
    configKey: { type: String, required: true, trim: true, default: "default" },
    changedFields: { type: [String], required: true },
    previousValue: { type: Schema.Types.Mixed, required: true },
    newValue: { type: Schema.Types.Mixed, required: true },
    reason: { type: String, required: true, trim: true, minlength: 3, maxlength: 200 },
    note: { type: String, trim: true, maxlength: 500 },
    adminUser: { type: Schema.Types.ObjectId, ref: "User", required: true },
  },
  { timestamps: true }
);

StoreConfigAuditSchema.index({ configKey: 1, createdAt: -1 });
StoreConfigAuditSchema.index({ adminUser: 1, createdAt: -1 });
StoreConfigAuditSchema.index({ createdAt: -1 });

export const StoreConfigAuditModel: Model<StoreConfigAuditDocument> =
  mongoose.models.StoreConfigAudit ||
  mongoose.model<StoreConfigAuditDocument>(
    "StoreConfigAudit",
    StoreConfigAuditSchema
  );
