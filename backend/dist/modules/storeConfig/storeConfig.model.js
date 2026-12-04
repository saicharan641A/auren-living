import mongoose, { Schema } from "mongoose";
import { isValidPaise } from "../../utils/money.js";
export const DELIVERY_TIERS = ["white-glove", "expedited", "studio-pickup"];
const nullablePaiseValidator = {
    validator: (value) => {
        if (value === null || value === undefined)
            return true;
        return isValidPaise(value, { allowZero: true });
    },
    message: "Monetary amounts must be non-negative integer paise or null",
};
const ShippingTierSchema = new Schema({
    isEnabled: { type: Boolean, default: false },
    feePaise: { type: Number, default: null, validate: nullablePaiseValidator },
    complimentaryThresholdPaise: {
        type: Number,
        default: null,
        validate: nullablePaiseValidator,
    },
    label: { type: String, required: true, trim: true },
}, { _id: false });
const StoreConfigSchema = new Schema({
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
}, { timestamps: true, optimisticConcurrency: true });
export const StoreConfigModel = mongoose.models.StoreConfig ||
    mongoose.model("StoreConfig", StoreConfigSchema);
