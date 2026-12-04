import mongoose, { Schema, type Document, type Model } from "mongoose";
import { isValidPaise } from "../../utils/money.js";

export const DELIVERY_TIERS = ["white-glove", "expedited", "studio-pickup"] as const;
export type DeliveryTier = (typeof DELIVERY_TIERS)[number];

export interface ShippingTierConfig {
  isEnabled: boolean;
  feePaise: number | null;
  complimentaryThresholdPaise: number | null;
  label: string;
}

export interface StoreConfigState {
  isPricingApproved: boolean;
  tax: {
    isApproved: boolean;
    gstRateBps: number | null;
    hsnDefault: string | null;
    isTaxInclusive: boolean;
  };
  shipping: {
    isApproved: boolean;
    tiers: Record<DeliveryTier, ShippingTierConfig>;
  };
  reservation: {
    isApproved: boolean;
    durationMinutes: number | null;
  };
  delayedPayment: {
    autoRefundOnLateCapture: boolean;
    gracePeriodMinutes: number | null;
  };
  cod: {
    isApproved: boolean;
    isEnabled: boolean;
    maxOrderTotalPaise: number | null;
  };
}

export interface StoreConfigDocument extends Document, StoreConfigState {
  key: string;
  createdAt: Date;
  updatedAt: Date;
}

const nullablePaiseValidator = {
  validator: (value: number | null | undefined) => {
    if (value === null || value === undefined) return true;
    return isValidPaise(value, { allowZero: true });
  },
  message: "Monetary amounts must be non-negative integer paise or null",
};

const ShippingTierSchema = new Schema<ShippingTierConfig>(
  {
    isEnabled: { type: Boolean, default: false },
    feePaise: { type: Number, default: null, validate: nullablePaiseValidator },
    complimentaryThresholdPaise: {
      type: Number,
      default: null,
      validate: nullablePaiseValidator,
    },
    label: { type: String, required: true, trim: true },
  },
  { _id: false }
);

const StoreConfigSchema = new Schema<StoreConfigDocument>(
  {
    key: { type: String, required: true, unique: true, default: "default" },
    isPricingApproved: { type: Boolean, default: false },
    tax: {
      isApproved: { type: Boolean, default: false },
      gstRateBps: { type: Number, default: null },
      hsnDefault: { type: String, default: null, trim: true },
      isTaxInclusive: { type: Boolean, default: false },
    },
    shipping: {
      isApproved: { type: Boolean, default: false },
      tiers: {
        "white-glove": {
          type: ShippingTierSchema,
          default: () => ({
            isEnabled: false,
            feePaise: null,
            complimentaryThresholdPaise: null,
            label: "White-Glove Delivery",
          }),
        },
        expedited: {
          type: ShippingTierSchema,
          default: () => ({
            isEnabled: false,
            feePaise: null,
            complimentaryThresholdPaise: null,
            label: "Expedited Courier",
          }),
        },
        "studio-pickup": {
          type: ShippingTierSchema,
          default: () => ({
            isEnabled: false,
            feePaise: null,
            complimentaryThresholdPaise: null,
            label: "Studio Pickup",
          }),
        },
      },
    },
    reservation: {
      isApproved: { type: Boolean, default: false },
      durationMinutes: { type: Number, default: null },
    },
    delayedPayment: {
      autoRefundOnLateCapture: { type: Boolean, default: false },
      gracePeriodMinutes: { type: Number, default: null },
    },
    cod: {
      isApproved: { type: Boolean, default: false },
      isEnabled: { type: Boolean, default: false },
      maxOrderTotalPaise: {
        type: Number,
        default: null,
        validate: nullablePaiseValidator,
      },
    },
  },
  { timestamps: true, optimisticConcurrency: true }
);

export const StoreConfigModel: Model<StoreConfigDocument> =
  mongoose.models.StoreConfig ||
  mongoose.model<StoreConfigDocument>("StoreConfig", StoreConfigSchema);
