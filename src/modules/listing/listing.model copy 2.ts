import mongoose, { Schema } from "mongoose";

// import { CONDITIONS, LISTING_STATUSES } from "../../constants/listing.js";

import type { IListing } from "./listing.interface.js";

const listingSchema = new Schema<IListing>(
  {
    title: {
      type: String,
      required: [true, "Listing title is required"],
      trim: true,
      minlength: [3, "Title must contain at least 3 characters"],
      maxlength: [150, "Title cannot exceed 150 characters"],
    },

    description: {
      type: String,
      required: [true, "Listing description is required"],
      trim: true,
      minlength: [10, "Description must contain at least 10 characters"],
      maxlength: [5000, "Description cannot exceed 5000 characters"],
    },

    images: {
      type: [
        {
          type: String,
          trim: true,
        },
      ],
      required: [true, "At least one listing image is required"],
      validate: {
        validator: (images: string[]) =>
          Array.isArray(images) &&
          images.length > 0 &&
          images.every((image) => image.length > 0),
        message: "At least one valid listing image is required",
      },
    },

    price: {
      type: Number,
      required: [true, "Listing price is required"],
      min: [1, "Price must be greater than zero"],
    },

    categoryId: {
      type: Schema.Types.ObjectId,
      ref: "Category",
      required: [true, "Listing category is required"],
    },

    condition: {
      type: String,
      enum: {
        // values: [...CONDITIONS],
        message: "Invalid product condition",
      },
      required: [true, "Product condition is required"],
    },

    location: {
      type: String,
      required: [true, "Listing location is required"],
      trim: true,
      maxlength: [200, "Location cannot exceed 200 characters"],
    },

    sellerId: {
      type: Schema.Types.ObjectId,
      ref: "User",
      required: [true, "Seller is required"],
      immutable: true,
    },

    status: {
      type: String,
      enum: {
        // values: [...LISTING_STATUSES],
        message: "Invalid listing status",
      },
      default: "pending",
      required: true,
    },

    isFeatured: {
      type: Boolean,
      default: false,
    },

    isDeleted: {
      type: Boolean,
      default: false,
    },

    views: {
      type: Number,
      default: 0,
      min: [0, "Views cannot be negative"],
    },
  },
  {
    timestamps: true,
    versionKey: false,
    strict: "throw",
    collection: "listings",
  },
);

/**
 * Listing indexes.
 */

// Public listing retrieval and newest-first sorting.
listingSchema.index(
  { status: 1, isDeleted: 1, createdAt: -1 },
  { name: "listing_public_feed" },
);

// Category filtering and newest-first sorting.
listingSchema.index(
  { categoryId: 1, status: 1, isDeleted: 1, createdAt: -1 },
  { name: "listing_category_feed" },
);

// Price sorting and filtering.
listingSchema.index(
  { status: 1, isDeleted: 1, price: 1 },
  { name: "listing_price_filter" },
);

// Seller dashboard listing retrieval.
listingSchema.index(
  { sellerId: 1, isDeleted: 1, createdAt: -1 },
  { name: "listing_seller_dashboard" },
);

// Admin listing management.
listingSchema.index(
  { status: 1, createdAt: -1 },
  { name: "listing_admin_management" },
);

export const Listing = mongoose.model<IListing>("Listing", listingSchema);
