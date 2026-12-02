import { Types } from "mongoose";
import { z } from "zod";
import { MAX_CART_ITEM_QUANTITY } from "../cart/cart.model.js";
import { DELIVERY_TIERS } from "../storeConfig/storeConfig.model.js";
export const INDIAN_PIN_CODE_REGEX = /^[1-9]\d{5}$/;
export const checkoutItemInputSchema = z.object({
    productId: z
        .string()
        .trim()
        .refine((val) => Types.ObjectId.isValid(val), { message: "Invalid productId format" }),
    variantId: z.string().trim().min(1, "variantId is required").max(120),
    quantity: z
        .number()
        .int("Quantity must be a whole number")
        .min(1, "Quantity must be at least 1")
        .max(MAX_CART_ITEM_QUANTITY, `Quantity cannot exceed ${MAX_CART_ITEM_QUANTITY}`),
});
export const checkoutQuoteSchema = z.object({
    items: z
        .array(checkoutItemInputSchema)
        .min(1, "At least one item is required for checkout quote")
        .max(50, "Cannot quote more than 50 line items at once"),
    deliveryTier: z.enum(DELIVERY_TIERS),
    shippingAddress: z
        .object({
        city: z.string().trim().min(2).max(100).optional(),
        state: z.string().trim().min(2).max(100).optional(),
        postalCode: z
            .string()
            .trim()
            .regex(INDIAN_PIN_CODE_REGEX, "Enter a valid 6-digit Indian PIN code")
            .optional(),
        country: z.literal("India").optional().default("India"),
    })
        .optional(),
});
