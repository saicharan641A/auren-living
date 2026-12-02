import { Types } from "mongoose";
import { z } from "zod";

export const wishlistProductParamsSchema = z.object({
  productId: z
    .string()
    .trim()
    .refine((val) => Types.ObjectId.isValid(val), {
      message: "Invalid productId format",
    }),
});

export type WishlistProductParamsInput = z.infer<typeof wishlistProductParamsSchema>;
