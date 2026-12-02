import mongoose, { Schema, type Document, type Model } from "mongoose";

export interface IdempotencyRecordDocument extends Document {
  scope: string;
  idempotencyKey: string;
  requestHash: string;
  orderReference: string;
  expiresAt: Date;
  createdAt: Date;
}

const IdempotencyRecordSchema = new Schema<IdempotencyRecordDocument>(
  {
    scope: { type: String, required: true },
    idempotencyKey: { type: String, required: true },
    requestHash: { type: String, required: true },
    orderReference: { type: String, required: true },
    expiresAt: { type: Date, required: true },
  },
  { timestamps: true }
);

IdempotencyRecordSchema.index({ scope: 1, idempotencyKey: 1 }, { unique: true });
IdempotencyRecordSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });

export const IdempotencyRecordModel: Model<IdempotencyRecordDocument> =
  mongoose.models.IdempotencyRecord ||
  mongoose.model<IdempotencyRecordDocument>("IdempotencyRecord", IdempotencyRecordSchema);
