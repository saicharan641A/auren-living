import { Types } from "mongoose";
import { z } from "zod";

export const CUSTOMER_CLASSIFICATIONS = ["customer", "trade"] as const;
export type CustomerClassification = (typeof CUSTOMER_CLASSIFICATIONS)[number];

const objectIdSchema = z
  .string()
  .trim()
  .refine((val) => Types.ObjectId.isValid(val), "Invalid user ID");

export const adminCustomerIdParamsSchema = z
  .object({
    userId: objectIdSchema,
  })
  .strict();

export const adminListCustomersQuerySchema = z
  .object({
    page: z.coerce.number().int().min(1).default(1),
    limit: z.coerce.number().int().min(1).max(100).default(20),
    search: z.string().trim().max(100).optional(),
    status: z.enum(["active", "inactive"]).optional(),
    role: z.enum(CUSTOMER_CLASSIFICATIONS).optional(),
    fromDate: z.coerce.date().optional(),
    toDate: z.coerce.date().optional(),
    sortBy: z
      .enum(["createdAt", "updatedAt", "firstName", "lastName", "email"])
      .default("createdAt"),
    sortOrder: z.enum(["asc", "desc"]).default("desc"),
  })
  .strict()
  .refine(
    (data) => !data.fromDate || !data.toDate || data.fromDate <= data.toDate,
    { message: "fromDate must be before or equal to toDate", path: ["fromDate"] }
  );

export const adminCustomerOrdersQuerySchema = z
  .object({
    page: z.coerce.number().int().min(1).default(1),
    limit: z.coerce.number().int().min(1).max(100).default(20),
  })
  .strict();

export const adminUpdateCustomerStatusSchema = z
  .object({
    isActive: z.boolean(),
    expectedVersion: z.number().int().min(0).optional(),
    reason: z
      .string()
      .trim()
      .min(3, "Reason must be at least 3 characters")
      .max(200, "Reason must be 200 characters or fewer"),
    note: z.string().trim().max(500).optional(),
  })
  .strict();

export const adminUpdateCustomerTypeSchema = z
  .object({
    role: z.enum(CUSTOMER_CLASSIFICATIONS),
    expectedVersion: z.number().int().min(0).optional(),
    reason: z
      .string()
      .trim()
      .min(3, "Reason must be at least 3 characters")
      .max(200, "Reason must be 200 characters or fewer"),
    note: z.string().trim().max(500).optional(),
  })
  .strict();

export type AdminListCustomersQuery = z.infer<typeof adminListCustomersQuerySchema>;
export type AdminCustomerOrdersQuery = z.infer<typeof adminCustomerOrdersQuerySchema>;
export type AdminUpdateCustomerStatusInput = z.infer<typeof adminUpdateCustomerStatusSchema>;
export type AdminUpdateCustomerTypeInput = z.infer<typeof adminUpdateCustomerTypeSchema>;
