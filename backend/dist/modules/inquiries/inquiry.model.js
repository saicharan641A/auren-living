import mongoose, { Schema } from "mongoose";
export const INQUIRY_STATUSES = ["received", "in_review", "resolved"];
const InquirySchema = new Schema({
    reference: { type: String, required: true, unique: true, trim: true, uppercase: true },
    name: { type: String, required: true, trim: true, minlength: 2, maxlength: 100 },
    email: {
        type: String,
        required: true,
        lowercase: true,
        trim: true,
        maxlength: 254,
    },
    phone: { type: String, trim: true, maxlength: 20 },
    subject: { type: String, required: true, trim: true, minlength: 2, maxlength: 150 },
    category: { type: String, trim: true, maxlength: 80 },
    message: { type: String, required: true, trim: true, minlength: 10, maxlength: 2000 },
    status: {
        type: String,
        enum: INQUIRY_STATUSES,
        default: "received",
    },
    user: { type: Schema.Types.ObjectId, ref: "User", default: undefined },
    ipHash: { type: String, select: false },
}, { timestamps: true });
InquirySchema.index({ email: 1, createdAt: -1 });
InquirySchema.index({ status: 1, createdAt: -1 });
export const InquiryModel = mongoose.models.Inquiry || mongoose.model("Inquiry", InquirySchema);
