import { z } from "zod";

export const subscribeNewsletterSchema = z.object({
  email: z
    .string()
    .trim()
    .toLowerCase()
    .email("Please provide a valid email address")
    .max(254, "Email must be 254 characters or fewer"),
  source: z
    .string()
    .trim()
    .max(60, "Source must be 60 characters or fewer")
    .optional()
    .default("website"),
});

export type SubscribeNewsletterInput = z.infer<typeof subscribeNewsletterSchema>;
