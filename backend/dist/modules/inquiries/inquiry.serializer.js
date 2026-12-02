export function serializeInquiryReceipt(doc) {
    return {
        reference: doc.reference,
        status: doc.status,
        submittedAt: doc.createdAt.toISOString(),
    };
}
