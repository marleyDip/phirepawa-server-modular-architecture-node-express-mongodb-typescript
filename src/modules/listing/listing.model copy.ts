import mongoose, { Schema } from "mongoose";

export const CONDITIONS = ["new", "like-new", "used", "refurbished"] as const;
export const LISTING_STATUSES = [
  "pending",
  "approved",
  "rejected",
  "sold",
  "active",
] as const;
/** Admin approval sets "active". "approved" is accepted as an equivalent. */
export const PUBLIC_STATUSES = ["active", "approved"] as const;

const schema = new Schema(
  {
    title: { type: String, required: true, trim: true },
    description: { type: String, required: true },
    images: { type: [String], required: true },
    price: { type: Number, required: true, min: 1 },
    categoryId: {
      type: Schema.Types.ObjectId,
      ref: "Category",
      required: true,
      index: true,
    },
    condition: { type: String, enum: CONDITIONS, required: true },
    location: { type: String, required: true },
    sellerId: {
      type: Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true,
    },
    status: { type: String, enum: LISTING_STATUSES, default: "pending" },
    isFeatured: { type: Boolean, default: false },
    isDeleted: { type: Boolean, default: false },
    views: { type: Number, default: 0 },
  },
  { timestamps: true },
);
schema.index({ status: 1, isDeleted: 1, createdAt: -1 });
schema.index({ status: 1, price: 1 });

export const Listing = mongoose.model("Listing", schema);
