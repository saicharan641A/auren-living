import { z } from "zod";

export const adminStoreConfigHistoryQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
});

const shippingTierPatchSchema = z
  .object({
    isEnabled: z.boolean().optional(),
    feePaise: z.number().int().min(0).max(10_000_000).nullable().optional(),
    complimentaryThresholdPaise: z
      .number()
      .int()
      .min(0)
      .max(100_000_000)
      .nullable()
      .optional(),
    label: z.string().trim().min(2).max(100).optional(),
  })
  .strict();

export const adminUpdateStoreConfigSchema = z
  .object({
    isPricingApproved: z.boolean().optional(),
    tax: z
      .object({
        isApproved: z.boolean().optional(),
        gstRateBps: z.number().int().min(0).max(10_000).nullable().optional(),
        hsnDefault: z.string().trim().min(2).max(20).nullable().optional(),
        isTaxInclusive: z.boolean().optional(),
      })
      .strict()
      .optional(),
    shipping: z
      .object({
        isApproved: z.boolean().optional(),
        tiers: z
          .object({
            "white-glove": shippingTierPatchSchema.optional(),
            expedited: shippingTierPatchSchema.optional(),
            "studio-pickup": shippingTierPatchSchema.optional(),
          })
          .strict()
          .optional(),
      })
      .strict()
      .optional(),
    reservation: z
      .object({
        isApproved: z.boolean().optional(),
        durationMinutes: z.number().int().min(1).max(1440).nullable().optional(),
      })
      .strict()
      .optional(),
    delayedPayment: z
      .object({
        autoRefundOnLateCapture: z.boolean().optional(),
        gracePeriodMinutes: z.number().int().min(0).max(1440).nullable().optional(),
      })
      .strict()
      .optional(),
    cod: z
      .object({
        isApproved: z.boolean().optional(),
        isEnabled: z.boolean().optional(),
        maxOrderTotalPaise: z
          .number()
          .int()
          .min(100)
          .max(100_000_000)
          .nullable()
          .optional(),
      })
      .strict()
      .optional(),
    expectedVersion: z.number().int().min(0).optional(),
    reason: z
      .string()
      .trim()
      .min(3, "Reason must be at least 3 characters")
      .max(200, "Reason must be 200 characters or fewer"),
    note: z.string().trim().max(500).optional(),
  })
  .strict()
  .refine(
    (data) =>
      data.isPricingApproved !== undefined ||
      data.tax !== undefined ||
      data.shipping !== undefined ||
      data.reservation !== undefined ||
      data.delayedPayment !== undefined ||
      data.cod !== undefined,
    { message: "At least one configuration section must be provided" }
  );

export type AdminStoreConfigHistoryQuery = z.infer<
  typeof adminStoreConfigHistoryQuerySchema
>;
export type AdminUpdateStoreConfigInput = z.infer<
  typeof adminUpdateStoreConfigSchema
>;
