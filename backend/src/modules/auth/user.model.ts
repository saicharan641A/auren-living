import mongoose, { Schema, type Document, type Model } from "mongoose";

export const USER_ROLES = ["customer", "trade", "admin"] as const;
export type UserRole = (typeof USER_ROLES)[number];

export interface UserDocument extends Document {
  firstName: string;
  lastName: string;
  email: string;
  phone?: string;
  studioName?: string;
  passwordHash: string;
  role: UserRole;
  isActive: boolean;
  createdAt: Date;
  updatedAt: Date;
}

const UserSchema = new Schema<UserDocument>(
  {
    firstName: { type: String, required: true, trim: true, minlength: 2, maxlength: 60 },
    lastName: { type: String, required: true, trim: true, minlength: 2, maxlength: 60 },
    email: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true,
    },
    phone: { type: String, trim: true },
    studioName: { type: String, trim: true, maxlength: 120 },
    passwordHash: { type: String, required: true, select: false },
    role: {
      type: String,
      enum: USER_ROLES,
      default: "customer",
    },
    isActive: { type: Boolean, default: true },
  },
  { timestamps: true, optimisticConcurrency: true }
);

UserSchema.index({ isActive: 1, role: 1 });

export const UserModel: Model<UserDocument> =
  mongoose.models.User || mongoose.model<UserDocument>("User", UserSchema);
