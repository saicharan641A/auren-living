import { z } from "zod";

export const initiatePaymentSchema = z.object({
  orderReference: z
    .string()
    .trim()
    .toUpperCase()
    .regex(/^AUR-\d{4}-[A-F0-9]{6}$/, "Invalid order reference format"),
});

export const paymentReferenceParamsSchema = z.object({
  paymentReference: z
    .string()
    .trim()
    .toUpperCase()
    .regex(/^PAY-\d{4}-[A-F0-9]{8}$/, "Invalid payment reference format"),
});

export type InitiatePaymentInput = z.infer<typeof initiatePaymentSchema>;
export type PaymentReferenceParamsInput = z.infer<typeof paymentReferenceParamsSchema>;
