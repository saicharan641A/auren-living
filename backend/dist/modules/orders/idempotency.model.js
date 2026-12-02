import mongoose, { Schema } from "mongoose";
const IdempotencyRecordSchema = new Schema({
    scope: { type: String, required: true },
    idempotencyKey: { type: String, required: true },
    requestHash: { type: String, required: true },
    orderReference: { type: String, required: true },
    expiresAt: { type: Date, required: true },
}, { timestamps: true });
IdempotencyRecordSchema.index({ scope: 1, idempotencyKey: 1 }, { unique: true });
IdempotencyRecordSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });
export const IdempotencyRecordModel = mongoose.models.IdempotencyRecord ||
    mongoose.model("IdempotencyRecord", IdempotencyRecordSchema);
