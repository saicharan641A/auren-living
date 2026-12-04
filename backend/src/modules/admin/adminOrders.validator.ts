import { z } from "zod";
import { ORDER_STATUSES, PAYMENT_STATUSES } from "../orders/order.model.js";

export const ADMIN_FULFILMENT_TARGET_STATUSES = [
  "confirmed",
  "processing",
  "shipped",
  "delivered",
] as const;

const httpUrlString = z
  .string()
  .trim()
  .url("Must be a valid URL")
  .refine((val) => val.startsWith("http://") || val.startsWith("https://"), {
    message: "URL must use http:// or https://",
  });

export const adminOrderReferenceParamsSchema = z.object({
  orderReference: z
    .string()
    .trim()
    .toUpperCase()
    .regex(/^AUR-\d{4}-[A-F0-9]{6}$/, "Invalid order reference format"),
});

export const adminListOrdersQuerySchema = z.object({
  orderStatus: z.enum(ORDER_STATUSES).optional(),
  paymentStatus: z.enum(PAYMENT_STATUSES).optional(),
  orderReference: z.string().trim().max(40).optional(),
  customerEmail: z.string().trim().toLowerCase().max(254).optional(),
  fromDate: z.coerce.date().optional(),
  toDate: z.coerce.date().optional(),
  sortBy: z.enum(["createdAt", "totalPaise"]).default("createdAt"),
  sortOrder: z.enum(["asc", "desc"]).default("desc"),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
});

export const adminUpdateOrderStatusSchema = z
  .object({
    orderStatus: z.enum(ADMIN_FULFILMENT_TARGET_STATUSES),
    expectedCurrentStatus: z.enum(ORDER_STATUSES).optional(),
    reason: z
      .string()
      .trim()
      .min(3, "Reason must be at least 3 characters")
      .max(200, "Reason must be 200 characters or fewer"),
    note: z.string().trim().max(500).optional(),
  })
  .strict();

export const adminUpdateOrderShipmentSchema = z
  .object({
    carrier: z.string().trim().min(2).max(100),
    trackingNumber: z.string().trim().min(2).max(120),
    trackingUrl: httpUrlString.optional(),
    estimatedDelivery: z.string().trim().max(100).optional(),
    notes: z.string().trim().max(500).optional(),
    reason: z.string().trim().min(3).max(200).optional().default("Shipment details updated"),
  })
  .strict();

export type AdminListOrdersQuery = z.infer<typeof adminListOrdersQuerySchema>;
export type AdminUpdateOrderStatusInput = z.infer<typeof adminUpdateOrderStatusSchema>;
export type AdminUpdateOrderShipmentInput = z.infer<typeof adminUpdateOrderShipmentSchema>;
