import { model, Schema } from "mongoose";

export const ROLES = ["admin", "user", "seller"] as const;
export type Role = (typeof ROLES)[number];
export const SELLER_STATUSES = ["pending", "approved", "rejected"] as const;

// BetterAuth creates these documents. Passwords live in its "account" collection.
const schema = new Schema(
  {
    name: { type: String, required: true, trim: true },
    email: { type: String, required: true, unique: true, lowercase: true },
    profileImage: String,
    phone: String,
    address: String,
    role: { type: String, enum: ROLES, default: "user", index: true },
    sellerStatus: { type: String, enum: SELLER_STATUSES },
    businessName: String,
    businessDescription: String,
    isBanned: { type: Boolean, default: false },
    wishlist: [{ type: Schema.Types.ObjectId, ref: "Listing" }],
  },
  { timestamps: true, collection: "users" },
);

export const User = model("User", schema);
