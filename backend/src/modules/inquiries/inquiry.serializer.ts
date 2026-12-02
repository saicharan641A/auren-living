import type { InquiryDocument, InquiryStatus } from "./inquiry.model.js";

export interface InquiryReceiptDTO {
  reference: string;
  status: InquiryStatus;
  submittedAt: string;
}

export function serializeInquiryReceipt(
  doc: Pick<InquiryDocument, "reference" | "status" | "createdAt">
): InquiryReceiptDTO {
  return {
    reference: doc.reference,
    status: doc.status,
    submittedAt: doc.createdAt.toISOString(),
  };
}
