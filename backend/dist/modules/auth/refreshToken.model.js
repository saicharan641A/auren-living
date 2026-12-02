import mongoose, { Schema } from "mongoose";
const RefreshTokenSchema = new Schema({
    user: { type: Schema.Types.ObjectId, ref: "User", required: true, index: true },
    tokenHash: { type: String, required: true, unique: true },
    familyId: { type: String, required: true, index: true },
    expiresAt: { type: Date, required: true },
    revokedAt: { type: Date, default: null },
    replacedByTokenHash: { type: String, default: null },
}, { timestamps: true });
// Automatically purge expired refresh sessions from MongoDB
RefreshTokenSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });
RefreshTokenSchema.index({ user: 1, familyId: 1, revokedAt: 1 });
export const RefreshTokenModel = mongoose.models.RefreshToken ||
    mongoose.model("RefreshToken", RefreshTokenSchema);
