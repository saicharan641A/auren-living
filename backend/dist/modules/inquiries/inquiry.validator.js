import { z } from "zod";
import { normalizeIndianPhoneToE164 } from "../auth/auth.validator.js";
const INDIAN_MOBILE_REGEX = /^(?:\+91|91|0)?[6-9]\d{9}$/;
export const createInquirySchema = z.object({
    name: z
        .string()
        .trim()
        .min(2, "Name must be at least 2 characters")
        .max(100, "Name must be 100 characters or fewer"),
    email: z
        .string()
        .trim()
        .toLowerCase()
        .email("Please provide a valid email address")
        .max(254, "Email must be 254 characters or fewer"),
    phone: z
        .string()
        .trim()
        .optional()
        .transform((val) => (val === "" ? undefined : val))
        .refine((val) => val === undefined || INDIAN_MOBILE_REGEX.test(val.replace(/[\s()-]/g, "")), { message: "Enter a valid 10-digit Indian mobile number" })
        .transform((val) => (val ? normalizeIndianPhoneToE164(val) : undefined)),
    subject: z
        .string()
        .trim()
        .min(2, "Subject must be at least 2 characters")
        .max(150, "Subject must be 150 characters or fewer"),
    category: z
        .string()
        .trim()
        .max(80, "Category must be 80 characters or fewer")
        .optional()
        .transform((val) => (val === "" ? undefined : val)),
    message: z
        .string()
        .trim()
        .min(10, "Message must be at least 10 characters")
        .max(2000, "Message must be 2000 characters or fewer"),
});
