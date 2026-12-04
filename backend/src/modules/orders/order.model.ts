import mongoose, { Schema, type Document, type Model, type Types } from "mongoose";
import { DELIVERY_TIERS, type DeliveryTier } from "../storeConfig/storeConfig.model.js";

export const PAYMENT_METHODS = ["card", "upi", "cod"] as const;
export type PaymentMethod = (typeof PAYMENT_METHODS)[number];

export const ORDER_STATUSES = [
  "awaiting_payment",
  "placed",
  "confirmed",
  "processing",
  "shipped",
  "delivered",
  "cancelled",
  "expired",
  "manual_review",
] as const;
export type OrderStatus = (typeof ORDER_STATUSES)[number];

export const PAYMENT_STATUSES = [
  "awaiting_initiation",
  "cod_pending",
  "paid",
  "failed",
  "expired",
  "paid_after_expiry",
] as const;
export type PaymentStatus = (typeof PAYMENT_STATUSES)[number];

export interface OrderItemSnapshot {
  product: Types.ObjectId;
  productName: string;
  productSlug: string;
  variantId: string;
  sku: string;
  variantName: string;
  variantHex: string;
  image?: string;
  quantity: number;
  unitPricePaise: number;
  originalUnitPricePaise: number | null;
  lineTotalPaise: number;
}

export interface OrderDocument extends Document {
  orderReference: string;
  user?: Types.ObjectId;
  guestAccessTokenHash?: string;
  guestAccessExpiresAt?: Date;
  guestAccessRevokedAt?: Date | null;
  customer: {
    firstName: string;
    lastName: string;
    studioName?: string;
    email: string;
    phone: string;
  };
  shippingAddress: {
    addressLine1: string;
    addressLine2?: string;
    city: string;
    state: string;
    postalCode: string;
    country: "India";
  };
  delivery: {
    tier: DeliveryTier;
    label: string;
    window?: string;
    notes?: string;
  };
  shipment?: {
    carrier: string;
    trackingNumber: string;
    trackingUrl?: string;
    dispatchedAt?: Date;
    estimatedDelivery?: string;
    notes?: string;
  };
  paymentMethod: PaymentMethod;
  orderStatus: OrderStatus;
  paymentStatus: PaymentStatus;
  poReference?: string;
  currency: "INR";
  merchandiseSubtotalPaise: number;
  savingsPaise: number;
  shippingFeePaise: number;
  taxPaise: number;
  gstRateBps: number;
  isTaxInclusive: boolean;
  totalPaise: number;
  items: OrderItemSnapshot[];
  reservationExpiresAt: Date | null;
  inventoryReserved: boolean;
  inventoryReleased: boolean;
  expiredAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
}

const OrderItemSchema = new Schema<OrderItemSnapshot>(
  {
    product: { type: Schema.Types.ObjectId, ref: "Product", required: true },
    productName: { type: String, required: true, trim: true },
    productSlug: { type: String, required: true, trim: true },
    variantId: { type: String, required: true, trim: true },
    sku: { type: String, required: true, trim: true, uppercase: true },
    variantName: { type: String, required: true, trim: true },
    variantHex: { type: String, required: true, trim: true },
    image: { type: String, trim: true },
    quantity: { type: Number, required: true, min: 1 },
    unitPricePaise: { type: Number, required: true, min: 1 },
    originalUnitPricePaise: { type: Number, default: null },
    lineTotalPaise: { type: Number, required: true, min: 1 },
  },
  { _id: false }
);

const OrderSchema = new Schema<OrderDocument>(
  {
    orderReference: { type: String, required: true, unique: true, trim: true, uppercase: true },
    user: { type: Schema.Types.ObjectId, ref: "User", default: undefined },
    guestAccessTokenHash: { type: String, select: false, default: undefined },
    guestAccessExpiresAt: { type: Date, default: undefined },
    guestAccessRevokedAt: { type: Date, default: null },
    customer: {
      firstName: { type: String, required: true, trim: true },
      lastName: { type: String, required: true, trim: true },
      studioName: { type: String, trim: true },
      email: { type: String, required: true, lowercase: true, trim: true },
      phone: { type: String, required: true, trim: true },
    },
    shippingAddress: {
      addressLine1: { type: String, required: true, trim: true },
      addressLine2: { type: String, trim: true },
      city: { type: String, required: true, trim: true },
      state: { type: String, required: true, trim: true },
      postalCode: { type: String, required: true, trim: true },
      country: { type: String, required: true, enum: ["India"], default: "India" },
    },
    delivery: {
      tier: { type: String, required: true, enum: DELIVERY_TIERS },
      label: { type: String, required: true, trim: true },
      window: { type: String, trim: true },
      notes: { type: String, trim: true },
    },
    shipment: {
      type: {
        carrier: { type: String, required: true, trim: true },
        trackingNumber: { type: String, required: true, trim: true },
        trackingUrl: { type: String, trim: true },
        dispatchedAt: { type: Date },
        estimatedDelivery: { type: String, trim: true },
        notes: { type: String, trim: true },
      },
      default: undefined,
    },
    paymentMethod: { type: String, required: true, enum: PAYMENT_METHODS },
    orderStatus: { type: String, required: true, enum: ORDER_STATUSES },
    paymentStatus: { type: String, required: true, enum: PAYMENT_STATUSES },
    poReference: { type: String, trim: true },
    currency: { type: String, enum: ["INR"], default: "INR" },
    merchandiseSubtotalPaise: { type: Number, required: true, min: 0 },
    savingsPaise: { type: Number, required: true, min: 0 },
    shippingFeePaise: { type: Number, required: true, min: 0 },
    taxPaise: { type: Number, required: true, min: 0 },
    gstRateBps: { type: Number, required: true, min: 0 },
    isTaxInclusive: { type: Boolean, default: false },
    totalPaise: { type: Number, required: true, min: 0 },
    items: { type: [OrderItemSchema], required: true },
    reservationExpiresAt: { type: Date, default: null },
    inventoryReserved: { type: Boolean, default: true },
    inventoryReleased: { type: Boolean, default: false },
    expiredAt: { type: Date, default: null },
  },
  { timestamps: true }
);

OrderSchema.index({ user: 1, createdAt: -1 });
OrderSchema.index({ orderStatus: 1, reservationExpiresAt: 1, inventoryReleased: 1 });
OrderSchema.index({ guestAccessTokenHash: 1 }, { sparse: true });

export const OrderModel: Model<OrderDocument> =
  mongoose.models.Order || mongoose.model<OrderDocument>("Order", OrderSchema);
