import { z } from "zod";
import { ORDER_STATUSES, PAYMENT_STATUSES } from "../orders/order.model.js";

const MAX_DATE_RANGE_DAYS = 366;
const MAX_DATE_RANGE_MS = MAX_DATE_RANGE_DAYS * 24 * 60 * 60 * 1000;

function hasValidDateRange(fromDate?: Date, toDate?: Date): boolean {
  if (!fromDate || !toDate) return true;
  return fromDate <= toDate;
}

function hasBoundedDateRange(fromDate?: Date, toDate?: Date): boolean {
  if (!fromDate || !toDate) return true;
  return toDate.getTime() - fromDate.getTime() <= MAX_DATE_RANGE_MS;
}

export const dashboardOverviewQuerySchema = z
  .object({
    lowStockThreshold: z.coerce.number().int().min(1).max(1000).default(5),
    recentLimit: z.coerce.number().int().min(1).max(20).default(5),
  })
  .strict();

export const dashboardRevenueQuerySchema = z
  .object({
    fromDate: z.coerce.date().optional(),
    toDate: z.coerce.date().optional(),
    groupBy: z.enum(["day", "week", "month"]).default("day"),
  })
  .strict()
  .refine((d) => hasValidDateRange(d.fromDate, d.toDate), {
    message: "fromDate must be before or equal to toDate",
    path: ["fromDate"],
  })
  .refine((d) => hasBoundedDateRange(d.fromDate, d.toDate), {
    message: `Date range cannot exceed ${MAX_DATE_RANGE_DAYS} days`,
    path: ["toDate"],
  });

export const dashboardOrdersQuerySchema = z
  .object({
    fromDate: z.coerce.date().optional(),
    toDate: z.coerce.date().optional(),
    orderStatus: z.enum(ORDER_STATUSES).optional(),
    paymentStatus: z.enum(PAYMENT_STATUSES).optional(),
    recentLimit: z.coerce.number().int().min(1).max(20).default(10),
  })
  .strict()
  .refine((d) => hasValidDateRange(d.fromDate, d.toDate), {
    message: "fromDate must be before or equal to toDate",
    path: ["fromDate"],
  })
  .refine((d) => hasBoundedDateRange(d.fromDate, d.toDate), {
    message: `Date range cannot exceed ${MAX_DATE_RANGE_DAYS} days`,
    path: ["toDate"],
  });

export const dashboardInventoryQuerySchema = z
  .object({
    lowStockThreshold: z.coerce.number().int().min(1).max(1000).default(5),
    lowStockLimit: z.coerce.number().int().min(1).max(50).default(20),
  })
  .strict();

export const dashboardCustomersQuerySchema = z
  .object({
    fromDate: z.coerce.date().optional(),
    toDate: z.coerce.date().optional(),
    recentLimit: z.coerce.number().int().min(1).max(20).default(10),
  })
  .strict()
  .refine((d) => hasValidDateRange(d.fromDate, d.toDate), {
    message: "fromDate must be before or equal to toDate",
    path: ["fromDate"],
  })
  .refine((d) => hasBoundedDateRange(d.fromDate, d.toDate), {
    message: `Date range cannot exceed ${MAX_DATE_RANGE_DAYS} days`,
    path: ["toDate"],
  });

export const dashboardExportSalesQuerySchema = z
  .object({
    fromDate: z.coerce.date().optional(),
    toDate: z.coerce.date().optional(),
    includeNonPaid: z
      .enum(["true", "false"])
      .optional()
      .transform((val) => val === "true"),
  })
  .strict()
  .refine((d) => hasValidDateRange(d.fromDate, d.toDate), {
    message: "fromDate must be before or equal to toDate",
    path: ["fromDate"],
  });

export const dashboardExportCustomersQuerySchema = z
  .object({
    fromDate: z.coerce.date().optional(),
    toDate: z.coerce.date().optional(),
  })
  .strict()
  .refine((d) => hasValidDateRange(d.fromDate, d.toDate), {
    message: "fromDate must be before or equal to toDate",
    path: ["fromDate"],
  });

export const dashboardExportInventoryQuerySchema = z
  .object({
    lowStockThreshold: z.coerce.number().int().min(1).max(1000).default(5),
  })
  .strict();

export const dashboardExportCompleteQuerySchema = z
  .object({
    fromDate: z.coerce.date().optional(),
    toDate: z.coerce.date().optional(),
    lowStockThreshold: z.coerce.number().int().min(1).max(1000).default(5),
    includeNonPaid: z
      .enum(["true", "false"])
      .optional()
      .transform((val) => val === "true"),
  })
  .strict()
  .refine((d) => hasValidDateRange(d.fromDate, d.toDate), {
    message: "fromDate must be before or equal to toDate",
    path: ["fromDate"],
  });

export type DashboardOverviewQuery = z.infer<typeof dashboardOverviewQuerySchema>;
export type DashboardRevenueQuery = z.infer<typeof dashboardRevenueQuerySchema>;
export type DashboardOrdersQuery = z.infer<typeof dashboardOrdersQuerySchema>;
export type DashboardInventoryQuery = z.infer<typeof dashboardInventoryQuerySchema>;
export type DashboardCustomersQuery = z.infer<typeof dashboardCustomersQuerySchema>;
export type DashboardExportSalesQuery = z.infer<typeof dashboardExportSalesQuerySchema>;
export type DashboardExportCustomersQuery = z.infer<typeof dashboardExportCustomersQuerySchema>;
export type DashboardExportInventoryQuery = z.infer<typeof dashboardExportInventoryQuerySchema>;
export type DashboardExportCompleteQuery = z.infer<typeof dashboardExportCompleteQuerySchema>;
