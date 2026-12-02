import { NewsletterModel } from "./newsletter.model.js";
import { serializeNewsletterSubscription, } from "./newsletter.serializer.js";
export async function subscribeToNewsletter(input) {
    const existing = await NewsletterModel.findOne({ email: input.email });
    if (existing) {
        if (existing.status === "unsubscribed") {
            existing.status = "subscribed";
            existing.subscribedAt = new Date();
            existing.unsubscribedAt = null;
            existing.source = input.source;
            await existing.save();
        }
        return {
            subscription: serializeNewsletterSubscription(existing),
            isNew: false,
        };
    }
    try {
        const created = await NewsletterModel.create({
            email: input.email,
            status: "subscribed",
            source: input.source,
            subscribedAt: new Date(),
            unsubscribedAt: null,
        });
        return {
            subscription: serializeNewsletterSubscription(created),
            isNew: true,
        };
    }
    catch (error) {
        const isDuplicate = typeof error === "object" &&
            error !== null &&
            "code" in error &&
            error.code === 11000;
        if (isDuplicate) {
            const winner = await NewsletterModel.findOne({ email: input.email });
            if (winner) {
                return {
                    subscription: serializeNewsletterSubscription(winner),
                    isNew: false,
                };
            }
        }
        throw error;
    }
}
