import crypto from "node:crypto";
import { Types } from "mongoose";
import { hashTokenSha256 } from "../../utils/security.js";
import { InquiryModel } from "./inquiry.model.js";
import { serializeInquiryReceipt, type InquiryReceiptDTO } from "./inquiry.serializer.js";
import type { CreateInquiryInput } from "./inquiry.validator.js";

export interface InquiryContext {
  userId?: string;
  ip?: string;
}

function generateInquiryReference(): string {
  const year = new Date().getFullYear();
  const suffix = crypto.randomBytes(3).toString("hex").toUpperCase();
  return `INQ-${year}-${suffix}`;
}

export async function createInquiry(
  input: CreateInquiryInput,
  context: InquiryContext = {}
): Promise<InquiryReceiptDTO> {
  const ipHash = context.ip ? hashTokenSha256(context.ip) : undefined;

  for (let attempt = 0; attempt < 3; attempt++) {
    try {
      const doc = await InquiryModel.create({
        reference: generateInquiryReference(),
        name: input.name,
        email: input.email,
        ...(input.phone ? { phone: input.phone } : {}),
        subject: input.subject,
        ...(input.category ? { category: input.category } : {}),
        message: input.message,
        status: "received",
        ...(context.userId && Types.ObjectId.isValid(context.userId)
          ? { user: new Types.ObjectId(context.userId) }
          : {}),
        ...(ipHash ? { ipHash } : {}),
      });

      return serializeInquiryReceipt(doc);
    } catch (error) {
      const isDuplicateRef =
        typeof error === "object" &&
        error !== null &&
        "code" in error &&
        (error as { code?: number }).code === 11000 &&
        attempt < 2;

      if (!isDuplicateRef) {
        throw error;
      }
    }
  }

  throw new Error("Failed to generate unique inquiry reference");
}
