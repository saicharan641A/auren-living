import mongoose, { Schema, type Document, type Model, type Types } from "mongoose";

export interface WishlistItemSubdoc {
  product: Types.ObjectId;
  addedAt: Date;
}

export interface WishlistDocument extends Document {
  user: Types.ObjectId;
  items: WishlistItemSubdoc[];
  createdAt: Date;
  updatedAt: Date;
}

const WishlistItemSchema = new Schema<WishlistItemSubdoc>(
  {
    product: { type: Schema.Types.ObjectId, ref: "Product", required: true },
    addedAt: { type: Date, default: Date.now },
  },
  { _id: false }
);

const WishlistSchema = new Schema<WishlistDocument>(
  {
    user: { type: Schema.Types.ObjectId, ref: "User", required: true, unique: true },
    items: { type: [WishlistItemSchema], default: [] },
  },
  { timestamps: true }
);

WishlistSchema.pre("validate", function () {
  const seen = new Set<string>();
  for (const item of this.items) {
    const id = item.product.toString();
    if (seen.has(id)) {
      this.invalidate("items", `Duplicate product in wishlist: ${id}`);
      break;
    }
    seen.add(id);
  }
});

export const WishlistModel: Model<WishlistDocument> =
  mongoose.models.Wishlist || mongoose.model<WishlistDocument>("Wishlist", WishlistSchema);
