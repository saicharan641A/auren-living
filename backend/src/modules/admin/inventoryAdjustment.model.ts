import mongoose, { Schema, type Document, type Model, type Types } from "mongoose";

export const ADJUSTMENT_TYPES = ["add", "remove", "set"] as const;
export type AdjustmentType = (typeof ADJUSTMENT_TYPES)[number];

export interface InventoryAdjustmentDocument extends Document {
  product: Types.ObjectId;
  variantId: string;
  sku: string;
  adjustmentType: AdjustmentType;
  quantityBefore: number;
  adjustmentQuantity: number;
  quantityAfter: number;
  reason: string;
  reference?: string;
  note?: string;
  adminUser: Types.ObjectId;
  createdAt: Date;
  updatedAt: Date;
}

const nonNegativeIntValidator = {
  validator: (value: number) => Number.isSafeInteger(value) && value >= 0,
  message: "Quantity must be a non-negative integer",
};

const InventoryAdjustmentSchema = new Schema<InventoryAdjustmentDocument>(
  {
    product: { type: Schema.Types.ObjectId, ref: "Product", required: true },
    variantId: { type: String, required: true, trim: true },
    sku: { type: String, required: true, trim: true, uppercase: true },
    adjustmentType: { type: String, enum: ADJUSTMENT_TYPES, required: true },
    quantityBefore: {
      type: Number,
      required: true,
      min: 0,
      validate: nonNegativeIntValidator,
    },
    adjustmentQuantity: {
      type: Number,
      required: true,
      min: 0,
      validate: nonNegativeIntValidator,
    },
    quantityAfter: {
      type: Number,
      required: true,
      min: 0,
      validate: nonNegativeIntValidator,
    },
    reason: { type: String, required: true, trim: true, minlength: 3, maxlength: 200 },
    reference: { type: String, trim: true, maxlength: 120 },
    note: { type: String, trim: true, maxlength: 500 },
    adminUser: { type: Schema.Types.ObjectId, ref: "User", required: true },
  },
  { timestamps: true }
);

InventoryAdjustmentSchema.index({ product: 1, variantId: 1, createdAt: -1 });
InventoryAdjustmentSchema.index({ adminUser: 1, createdAt: -1 });
InventoryAdjustmentSchema.index({ createdAt: -1 });

export const InventoryAdjustmentModel: Model<InventoryAdjustmentDocument> =
  mongoose.models.InventoryAdjustment ||
  mongoose.model<InventoryAdjustmentDocument>(
    "InventoryAdjustment",
    InventoryAdjustmentSchema
  );
