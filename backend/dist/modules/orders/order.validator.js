import { z } from "zod";
import { normalizeIndianPhoneToE164 } from "../auth/auth.validator.js";
import { checkoutItemInputSchema, INDIAN_PIN_CODE_REGEX, } from "../checkout/checkout.validator.js";
import { DELIVERY_TIERS } from "../storeConfig/storeConfig.model.js";
import { PAYMENT_METHODS } from "./order.model.js";
const INDIAN_MOBILE_REGEX = /^(?:\+91|91|0)?[6-9]\d{9}$/;
export const createOrderSchema = z.object({
    customer: z.object({
        firstName: z.string().trim().min(2).max(60),
        lastName: z.string().trim().min(2).max(60),
        studioName: z.string().trim().max(120).optional(),
        email: z.string().trim().toLowerCase().email().max(254),
        phone: z
            .string()
            .trim()
            .refine((val) => INDIAN_MOBILE_REGEX.test(val.replace(/[\s()-]/g, "")), {
            message: "Enter a valid 10-digit Indian mobile number",
        })
            .transform(normalizeIndianPhoneToE164),
    }),
    shippingAddress: z.object({
        addressLine1: z.string().trim().min(5).max(200),
        addressLine2: z.string().trim().max(200).optional(),
        city: z.string().trim().min(2).max(100),
        state: z.string().trim().min(2).max(100),
        postalCode: z
            .string()
            .trim()
            .regex(INDIAN_PIN_CODE_REGEX, "Enter a valid 6-digit Indian PIN code"),
        country: z.literal("India", {
            error: "Shipping is currently available only within India",
        }),
    }),
    delivery: z.object({
        tier: z.enum(DELIVERY_TIERS),
        window: z.string().trim().max(60).optional(),
        notes: z.string().trim().max(500).optional(),
    }),
    paymentMethod: z.enum(PAYMENT_METHODS),
    poReference: z.string().trim().max(80).optional(),
    items: z
        .array(checkoutItemInputSchema)
        .min(1, "At least one item is required to place an order")
        .max(50, "Cannot order more than 50 line items at once"),
});
export const orderReferenceParamsSchema = z.object({
    orderReference: z
        .string()
        .trim()
        .toUpperCase()
        .regex(/^AUR-\d{4}-[A-F0-9]{6}$/, "Invalid order reference format"),
});
