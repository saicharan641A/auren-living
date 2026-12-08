import mongoose, { Schema, type Document, type Model, type Types } from "mongoose";

export type ImportJobStatus = "completed" | "completed_with_errors" | "failed";
export type DuplicateSkuPolicy = "skip" | "update" | "stop";
export type ExistingProductPolicy = "keep" | "update";
export type ImportPublishMode = "draft" | "published";
export type ImportImageHandling = "require_valid" | "skip_invalid";

export interface ProductImportErrorEntry {
  rowNumber: number;
  sku?: string;
  slug?: string;
  field?: string;
  message: string;
}

export interface ProductImportSummary {
  totalRows: number;
  productsDetected: number;
  variantsDetected: number;
  validRows: number;
  invalidRows: number;
  createdCount: number;
  updatedCount: number;
  skippedCount: number;
  errorCount: number;
}

export interface ProductImportJobDocument extends Document {
  adminUserId: Types.ObjectId;
  adminEmail: string;
  filename: string;
  idempotencyKey?: string;
  status: ImportJobStatus;
  options: {
    publishMode: ImportPublishMode;
    duplicateSkuPolicy: DuplicateSkuPolicy;
    existingProductPolicy: ExistingProductPolicy;
    priceApproval: boolean;
    continueOnError: boolean;
    imageHandling: ImportImageHandling;
  };
  summary: ProductImportSummary;
  importErrors: ProductImportErrorEntry[];
  createdAt: Date;
  updatedAt: Date;
}

const ProductImportErrorSchema = new Schema<ProductImportErrorEntry>(
  {
    rowNumber: { type: Number, required: true },
    sku: { type: String },
    slug: { type: String },
    field: { type: String },
    message: { type: String, required: true },
  },
  { _id: false }
);

const ProductImportJobSchema = new Schema<ProductImportJobDocument>(
  {
    adminUserId: {
      type: Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true,
    },
    adminEmail: { type: String, required: true, trim: true },
    filename: { type: String, required: true, trim: true, maxlength: 260 },
    idempotencyKey: { type: String, trim: true, maxlength: 120 },
    status: {
      type: String,
      enum: ["completed", "completed_with_errors", "failed"],
      required: true,
      index: true,
    },
    options: {
      publishMode: {
        type: String,
        enum: ["draft", "published"],
        required: true,
      },
      duplicateSkuPolicy: {
        type: String,
        enum: ["skip", "update", "stop"],
        required: true,
      },
      existingProductPolicy: {
        type: String,
        enum: ["keep", "update"],
        required: true,
      },
      priceApproval: { type: Boolean, default: false },
      continueOnError: { type: Boolean, default: true },
      imageHandling: {
        type: String,
        enum: ["require_valid", "skip_invalid"],
        default: "require_valid",
      },
    },
    summary: {
      totalRows: { type: Number, default: 0 },
      productsDetected: { type: Number, default: 0 },
      variantsDetected: { type: Number, default: 0 },
      validRows: { type: Number, default: 0 },
      invalidRows: { type: Number, default: 0 },
      createdCount: { type: Number, default: 0 },
      updatedCount: { type: Number, default: 0 },
      skippedCount: { type: Number, default: 0 },
      errorCount: { type: Number, default: 0 },
    },
    importErrors: {
      type: [ProductImportErrorSchema],
      default: [],
    },
  },
  { timestamps: true }
);

ProductImportJobSchema.index(
  { idempotencyKey: 1 },
  { unique: true, sparse: true }
);
ProductImportJobSchema.index({ createdAt: -1 });

export const ProductImportJobModel: Model<ProductImportJobDocument> =
  mongoose.models.ProductImportJob ||
  mongoose.model<ProductImportJobDocument>(
    "ProductImportJob",
    ProductImportJobSchema
  );
