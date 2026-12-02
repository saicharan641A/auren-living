import { NewsletterModel } from "./newsletter.model.js";
import {
  serializeNewsletterSubscription,
  type NewsletterSubscriptionDTO,
} from "./newsletter.serializer.js";
import type { SubscribeNewsletterInput } from "./newsletter.validator.js";

export interface NewsletterSubscribeResult {
  subscription: NewsletterSubscriptionDTO;
  isNew: boolean;
}

export async function subscribeToNewsletter(
  input: SubscribeNewsletterInput
): Promise<NewsletterSubscribeResult> {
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
  } catch (error) {
    const isDuplicate =
      typeof error === "object" &&
      error !== null &&
      "code" in error &&
      (error as { code?: number }).code === 11000;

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
