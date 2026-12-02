import mongoose, { Schema, type Document, type Model, type Types } from "mongoose";

export const MAX_CART_ITEM_QUANTITY = 20;

export interface CartItemSubdoc {
  product: Types.ObjectId;
  variantId: string;
  quantity: number;
  addedAt: Date;
  updatedAt: Date;
}

export type CartMergeStatus = "idle" | "merging";

export interface CartDocument extends Document {
  user?: Types.ObjectId;
  guestTokenHash?: string;
  items: CartItemSubdoc[];
  expiresAt?: Date;
  mergeStatus?: CartMergeStatus;
  mergeClaimedAt?: Date;
  mergedIntoUser?: Types.ObjectId;
  createdAt: Date;
  updatedAt: Date;
}

const CartItemSchema = new Schema<CartItemSubdoc>(
  {
    product: { type: Schema.Types.ObjectId, ref: "Product", required: true },
    variantId: { type: String, required: true, trim: true, minlength: 1 },
    quantity: {
      type: Number,
      required: true,
      min: 1,
      max: MAX_CART_ITEM_QUANTITY,
      validate: {
        validator: (value: number) =>
          Number.isSafeInteger(value) && value >= 1 && value <= MAX_CART_ITEM_QUANTITY,
        message: `quantity must be an integer between 1 and ${MAX_CART_ITEM_QUANTITY}`,
      },
    },
    addedAt: { type: Date, default: Date.now },
    updatedAt: { type: Date, default: Date.now },
  },
  { _id: false }
);

const CartSchema = new Schema<CartDocument>(
  {
    user: { type: Schema.Types.ObjectId, ref: "User", default: undefined },
    guestTokenHash: { type: String, default: undefined },
    items: { type: [CartItemSchema], default: [] },
    expiresAt: { type: Date, default: undefined },
    mergeStatus: { type: String, enum: ["idle", "merging"], default: undefined },
    mergeClaimedAt: { type: Date, default: undefined },
    mergedIntoUser: { type: Schema.Types.ObjectId, ref: "User", default: undefined },
  },
  { timestamps: true, optimisticConcurrency: true }
);

CartSchema.pre("validate", function () {
  if (!this.user && !this.guestTokenHash) {
    this.invalidate("user", "Cart must belong to either a user or a guest session");
  }

  if (this.user && this.guestTokenHash) {
    this.invalidate("guestTokenHash", "Cart cannot belong to both a user and a guest session");
  }

  const seen = new Set<string>();
  for (const item of this.items) {
    const key = `${item.product.toString()}::${item.variantId}`;
    if (seen.has(key)) {
      this.invalidate("items", `Duplicate product/variant combination in cart: ${key}`);
      break;
    }
    seen.add(key);
  }
});

// One active cart per authenticated user; sparse allows multiple guest carts
CartSchema.index({ user: 1 }, { unique: true, sparse: true });
CartSchema.index({ guestTokenHash: 1 }, { unique: true, sparse: true });
CartSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });

export const CartModel: Model<CartDocument> =
  mongoose.models.Cart || mongoose.model<CartDocument>("Cart", CartSchema);
