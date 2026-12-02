import mongoose, { Schema } from "mongoose";
const WishlistItemSchema = new Schema({
    product: { type: Schema.Types.ObjectId, ref: "Product", required: true },
    addedAt: { type: Date, default: Date.now },
}, { _id: false });
const WishlistSchema = new Schema({
    user: { type: Schema.Types.ObjectId, ref: "User", required: true, unique: true },
    items: { type: [WishlistItemSchema], default: [] },
}, { timestamps: true });
WishlistSchema.pre("validate", function () {
    const seen = new Set();
    for (const item of this.items) {
        const id = item.product.toString();
        if (seen.has(id)) {
            this.invalidate("items", `Duplicate product in wishlist: ${id}`);
            break;
        }
        seen.add(id);
    }
});
export const WishlistModel = mongoose.models.Wishlist || mongoose.model("Wishlist", WishlistSchema);
