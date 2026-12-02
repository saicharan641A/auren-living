import mongoose, { Schema, type Document, type Model } from "mongoose";

export const NEWSLETTER_STATUSES = ["subscribed", "unsubscribed"] as const;
export type NewsletterStatus = (typeof NEWSLETTER_STATUSES)[number];

export interface NewsletterDocument extends Document {
  email: string;
  status: NewsletterStatus;
  source: string;
  subscribedAt: Date;
  unsubscribedAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
}

const NewsletterSchema = new Schema<NewsletterDocument>(
  {
    email: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true,
      maxlength: 254,
    },
    status: {
      type: String,
      enum: NEWSLETTER_STATUSES,
      default: "subscribed",
    },
    source: { type: String, trim: true, default: "website", maxlength: 60 },
    subscribedAt: { type: Date, default: Date.now },
    unsubscribedAt: { type: Date, default: null },
  },
  { timestamps: true }
);

NewsletterSchema.index({ status: 1, createdAt: -1 });

export const NewsletterModel: Model<NewsletterDocument> =
  mongoose.models.Newsletter ||
  mongoose.model<NewsletterDocument>("Newsletter", NewsletterSchema);
