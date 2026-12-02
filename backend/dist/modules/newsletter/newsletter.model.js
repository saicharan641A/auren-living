import mongoose, { Schema } from "mongoose";
export const NEWSLETTER_STATUSES = ["subscribed", "unsubscribed"];
const NewsletterSchema = new Schema({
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
}, { timestamps: true });
NewsletterSchema.index({ status: 1, createdAt: -1 });
export const NewsletterModel = mongoose.models.Newsletter ||
    mongoose.model("Newsletter", NewsletterSchema);
