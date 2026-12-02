import mongoose, { Schema, type Document, type Model } from "mongoose";

export interface CategoryChild {
  name: string;
  slug: string;
  description?: string;
}

export interface CategoryDocument extends Document {
  name: string;
  slug: string;
  description: string;
  image: string;
  displayOrder: number;
  isFeatured: boolean;
  isActive: boolean;
  children: CategoryChild[];
  createdAt: Date;
  updatedAt: Date;
}

const CategoryChildSchema = new Schema<CategoryChild>(
  {
    name: { type: String, required: true, trim: true },
    slug: { type: String, required: true, trim: true, lowercase: true },
    description: { type: String, trim: true },
  },
  { _id: false }
);

const CategorySchema = new Schema<CategoryDocument>(
  {
    name: { type: String, required: true, trim: true },
    slug: { type: String, required: true, unique: true, trim: true, lowercase: true },
    description: { type: String, default: "", trim: true },
    image: { type: String, required: true, trim: true },
    displayOrder: { type: Number, default: 0 },
    isFeatured: { type: Boolean, default: false },
    isActive: { type: Boolean, default: true },
    children: { type: [CategoryChildSchema], default: [] },
  },
  { timestamps: true }
);

CategorySchema.index({ isActive: 1, displayOrder: 1, name: 1 });
CategorySchema.index({ isActive: 1, isFeatured: 1, displayOrder: 1 });

export const CategoryModel: Model<CategoryDocument> =
  mongoose.models.Category ||
  mongoose.model<CategoryDocument>("Category", CategorySchema);
