import { Types } from "mongoose";
import { z } from "zod";
import { ADJUSTMENT_TYPES } from "./inventoryAdjustment.model.js";

export const MAX_INVENTORY_QUANTITY = 100_000;

const objectIdString = z
  .string()
  .trim()
  .refine((val) => Types.ObjectId.isValid(val), { message: "Invalid ID format" });

export const adminInventoryListQuerySchema = z.object({
  q: z.string().trim().max(100).optional(),
  category: objectIdString.optional(),
  stockStatus: z
    .enum(["all", "in_stock", "low_stock", "out_of_stock"])
    .default("all"),
  lowStockThreshold: z.coerce.number().int().min(1).max(1000).default(5),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
});

export const adminLowStockQuerySchema = z.object({
  threshold: z.coerce.number().int().min(1).max(1000).default(5),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
});

export const adminProductInventoryParamsSchema = z.object({
  productId: objectIdString,
});

export const adminInventoryAdjustmentSchema = z
  .object({
    productId: objectIdString,
    variantId: z.string().trim().min(1, "variantId is required").max(80),
    adjustmentType: z.enum(ADJUSTMENT_TYPES),
    quantity: z
      .number()
      .int("Quantity must be an integer")
      .min(0, "Quantity cannot be negative")
      .max(MAX_INVENTORY_QUANTITY, `Quantity cannot exceed ${MAX_INVENTORY_QUANTITY}`),
    expectedQuantityBefore: z
      .number()
      .int()
      .min(0)
      .max(MAX_INVENTORY_QUANTITY)
      .optional(),
    reason: z
      .string()
      .trim()
      .min(3, "Reason must be at least 3 characters")
      .max(200, "Reason must be 200 characters or fewer"),
    reference: z.string().trim().max(120).optional(),
    note: z.string().trim().max(500).optional(),
  })
  .superRefine((data, ctx) => {
    if (
      (data.adjustmentType === "add" || data.adjustmentType === "remove") &&
      data.quantity < 1
    ) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["quantity"],
        message: `Quantity must be at least 1 for ${data.adjustmentType} adjustments`,
      });
    }
  });

export type AdminInventoryListQuery = z.infer<typeof adminInventoryListQuerySchema>;
export type AdminLowStockQuery = z.infer<typeof adminLowStockQuerySchema>;
export type AdminInventoryAdjustmentInput = z.infer<typeof adminInventoryAdjustmentSchema>;
