import mongoose, { Schema, type Document, type Model, type Types } from "mongoose";
import { isValidPaise } from "../../utils/money.js";

export interface ProductVariant {
  variantId: string;
  sku: string;
  name: string;
  colorName?: string;
  hex: string;
  image?: string;
  pricePaise: number | null;
  originalPricePaise: number | null;
  isPriceApproved: boolean;
  stockQuantity: number;
  isActive: boolean;
}

export interface ProductSeo {
  metaTitle?: string;
  metaDescription?: string;
  ogImage?: string;
}

export interface ProductDocument extends Document {
  name: string;
  slug: string;
  subtitle: string;
  description: string;
  category: Types.ObjectId;
  subCategorySlug?: string;
  images: string[];
  materials: string[];
  dimensions: string;
  weight?: string;
  specs: Map<string, string>;
  careInstructions: string;
  origin: string;
  leadTime: string;
  seo?: ProductSeo;
  rating: number;
  reviewCount: number;
  isNewArrival: boolean;
  isBestseller: boolean;
  isPublished: boolean;
  isActive: boolean;
  variants: ProductVariant[];
  createdAt: Date;
  updatedAt: Date;
}

const positivePaiseOrNullValidator = {
  validator: (value: number | null | undefined) => {
    if (value === null || value === undefined) return true;
    return isValidPaise(value, { allowZero: false });
  },
  message: "Monetary amounts must be positive integer paise or null",
};

const ProductVariantSchema = new Schema<ProductVariant>(
  {
    variantId: { type: String, required: true, trim: true, minlength: 1 },
    sku: { type: String, required: true, trim: true, uppercase: true, minlength: 1 },
    name: { type: String, required: true, trim: true },
    colorName: { type: String, trim: true },
    hex: { type: String, required: true, trim: true },
    image: { type: String, trim: true },
    pricePaise: {
      type: Number,
      default: null,
      validate: positivePaiseOrNullValidator,
    },
    originalPricePaise: {
      type: Number,
      default: null,
      validate: positivePaiseOrNullValidator,
    },
    isPriceApproved: { type: Boolean, default: false },
    stockQuantity: {
      type: Number,
      required: true,
      default: 0,
      min: 0,
      validate: {
        validator: (val: number) => Number.isSafeInteger(val) && val >= 0,
        message: "stockQuantity must be a non-negative integer",
      },
    },
    isActive: { type: Boolean, default: true },
  },
  { _id: false }
);

ProductVariantSchema.pre("validate", function () {
  if (this.isPriceApproved && !isValidPaise(this.pricePaise, { allowZero: false })) {
    this.invalidate(
      "pricePaise",
      "An approved variant must have a positive integer pricePaise"
    );
  }

  if (this.originalPricePaise !== null && this.originalPricePaise !== undefined) {
    if (this.pricePaise === null || this.pricePaise === undefined) {
      this.invalidate(
        "originalPricePaise",
        "originalPricePaise cannot be set when pricePaise is null"
      );
    } else if (this.originalPricePaise <= this.pricePaise) {
      this.invalidate(
        "originalPricePaise",
        "originalPricePaise must be greater than pricePaise"
      );
    }
  }
});

const ProductSchema = new Schema<ProductDocument>(
  {
    name: { type: String, required: true, trim: true },
    slug: { type: String, required: true, unique: true, trim: true, lowercase: true },
    subtitle: { type: String, default: "", trim: true },
    description: { type: String, default: "", trim: true },
    category: { type: Schema.Types.ObjectId, ref: "Category", required: true },
    subCategorySlug: { type: String, trim: true, lowercase: true },
    images: { type: [String], default: [] },
    materials: { type: [String], default: [] },
    dimensions: { type: String, default: "", trim: true },
    weight: { type: String, default: "", trim: true },
    specs: { type: Map, of: String, default: () => new Map() },
    careInstructions: { type: String, default: "", trim: true },
    origin: { type: String, default: "", trim: true },
    leadTime: { type: String, default: "", trim: true },
    seo: {
      type: {
        metaTitle: { type: String, default: "", trim: true },
        metaDescription: { type: String, default: "", trim: true },
        ogImage: { type: String, default: "", trim: true },
      },
      _id: false,
      default: undefined,
    },
    rating: { type: Number, default: 0, min: 0, max: 5 },
    reviewCount: { type: Number, default: 0, min: 0 },
    isNewArrival: { type: Boolean, default: false },
    isBestseller: { type: Boolean, default: false },
    isPublished: { type: Boolean, default: false },
    isActive: { type: Boolean, default: true },
    variants: { type: [ProductVariantSchema], default: [] },
  },
  { timestamps: true }
);

ProductSchema.pre("validate", function () {
  const seenSkus = new Set<string>();
  const seenVariantIds = new Set<string>();

  for (const variant of this.variants || []) {
    const normalizedSku = (variant.sku || "").trim().toUpperCase();
    if (normalizedSku) {
      if (seenSkus.has(normalizedSku)) {
        this.invalidate("variants", `Duplicate variant SKU "${normalizedSku}" within product`);
        break;
      }
      seenSkus.add(normalizedSku);
    }

    const normalizedVariantId = (variant.variantId || "").trim();
    if (normalizedVariantId) {
      if (seenVariantIds.has(normalizedVariantId)) {
        this.invalidate(
          "variants",
          `Duplicate variantId "${normalizedVariantId}" within product`
        );
        break;
      }
      seenVariantIds.add(normalizedVariantId);
    }
  }
});

ProductSchema.index({ "variants.sku": 1 }, { unique: true, sparse: true });
ProductSchema.index({ isPublished: 1, isActive: 1, category: 1 });
ProductSchema.index({ isPublished: 1, isActive: 1, subCategorySlug: 1 });
ProductSchema.index({ isPublished: 1, isActive: 1, isBestseller: -1, rating: -1 });
ProductSchema.index({ isPublished: 1, isActive: 1, isNewArrival: -1, createdAt: -1 });
ProductSchema.index({ isPublished: 1, isActive: 1, materials: 1 });
ProductSchema.index(
  { name: "text", subtitle: "text", materials: "text" },
  { weights: { name: 10, materials: 5, subtitle: 3 } }
);

export const ProductModel: Model<ProductDocument> =
  mongoose.models.Product ||
  mongoose.model<ProductDocument>("Product", ProductSchema);
