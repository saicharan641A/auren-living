export function serializeNewsletterSubscription(doc) {
    return {
        status: doc.status,
        subscribedAt: doc.subscribedAt.toISOString(),
    };
}
