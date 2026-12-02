import type { NewsletterDocument, NewsletterStatus } from "./newsletter.model.js";

export interface NewsletterSubscriptionDTO {
  status: NewsletterStatus;
  subscribedAt: string;
}

export function serializeNewsletterSubscription(
  doc: Pick<NewsletterDocument, "status" | "subscribedAt">
): NewsletterSubscriptionDTO {
  return {
    status: doc.status,
    subscribedAt: doc.subscribedAt.toISOString(),
  };
}
