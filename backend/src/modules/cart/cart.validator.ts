import { Types } from "mongoose";
import { z } from "zod";
import { MAX_CART_ITEM_QUANTITY } from "./cart.model.js";

const objectIdSchema = z
  .string()
  .trim()
  .refine((val) => Types.ObjectId.isValid(val), {
    message: "Invalid productId format",
  });

const quantitySchema = z
  .number()
  .int("Quantity must be a whole number")
  .min(1, "Quantity must be at least 1")
  .max(MAX_CART_ITEM_QUANTITY, `Quantity cannot exceed ${MAX_CART_ITEM_QUANTITY}`);

export const addCartItemSchema = z.object({
  productId: objectIdSchema,
  variantId: z.string().trim().min(1, "variantId is required").max(120),
  quantity: quantitySchema.optional().default(1),
});

export const updateCartItemSchema = z.object({
  quantity: quantitySchema,
});

export const cartItemParamsSchema = z.object({
  itemId: z
    .string()
    .trim()
    .refine(
      (val) => {
        const sepIdx = val.indexOf("::");
        if (sepIdx <= 0) return false;
        const productId = val.slice(0, sepIdx);
        const variantId = val.slice(sepIdx + 2);
        return Types.ObjectId.isValid(productId) && variantId.trim().length > 0;
      },
      { message: "Invalid cart item identifier" }
    ),
});

export type AddCartItemInput = z.infer<typeof addCartItemSchema>;
export type UpdateCartItemInput = z.infer<typeof updateCartItemSchema>;
export type CartItemParamsInput = z.infer<typeof cartItemParamsSchema>;
