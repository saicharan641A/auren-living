import mongoose, { Schema } from "mongoose";
const CategoryChildSchema = new Schema({
    name: { type: String, required: true, trim: true },
    slug: { type: String, required: true, trim: true, lowercase: true },
    description: { type: String, trim: true },
}, { _id: false });
const CategorySchema = new Schema({
    name: { type: String, required: true, trim: true },
    slug: { type: String, required: true, unique: true, trim: true, lowercase: true },
    description: { type: String, default: "", trim: true },
    image: { type: String, required: true, trim: true },
    displayOrder: { type: Number, default: 0 },
    isFeatured: { type: Boolean, default: false },
    isActive: { type: Boolean, default: true },
    children: { type: [CategoryChildSchema], default: [] },
}, { timestamps: true });
CategorySchema.index({ isActive: 1, displayOrder: 1, name: 1 });
CategorySchema.index({ isActive: 1, isFeatured: 1, displayOrder: 1 });
export const CategoryModel = mongoose.models.Category ||
    mongoose.model("Category", CategorySchema);
