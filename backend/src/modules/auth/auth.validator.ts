import { z } from "zod";

const INDIAN_MOBILE_REGEX = /^(?:\+91|91|0)?[6-9]\d{9}$/;

export function normalizeIndianPhoneToE164(raw: string): string {
  const cleaned = raw.replace(/[\s()-]/g, "");
  const tenDigits = cleaned.replace(/^(?:\+91|91|0)/, "");
  return `+91${tenDigits}`;
}

export const registerSchema = z.object({
  firstName: z
    .string()
    .trim()
    .min(2, "First name must be at least 2 characters")
    .max(60, "First name must be 60 characters or fewer"),
  lastName: z
    .string()
    .trim()
    .min(2, "Last name must be at least 2 characters")
    .max(60, "Last name must be 60 characters or fewer"),
  email: z.string().trim().toLowerCase().email("Please provide a valid email address"),
  password: z
    .string()
    .min(8, "Password must be at least 8 characters")
    .max(128, "Password must be 128 characters or fewer")
    .refine((val) => /[A-Za-z]/.test(val) && /\d/.test(val), {
      message: "Password must contain at least one letter and one number",
    }),
  phone: z
    .string()
    .trim()
    .refine((val) => INDIAN_MOBILE_REGEX.test(val.replace(/[\s()-]/g, "")), {
      message: "Enter a valid 10-digit Indian mobile number",
    })
    .transform(normalizeIndianPhoneToE164)
    .optional(),
  studioName: z.string().trim().max(120).optional(),
});

export const loginSchema = z.object({
  email: z.string().trim().toLowerCase().email("Please provide a valid email address"),
  password: z.string().min(1, "Password is required").max(128),
});

export const logoutSchema = z
  .object({
    allDevices: z.boolean().optional().default(false),
  })
  .optional();

export type RegisterInput = z.infer<typeof registerSchema>;
export type LoginInput = z.infer<typeof loginSchema>;
export type LogoutInput = z.infer<typeof logoutSchema>;
