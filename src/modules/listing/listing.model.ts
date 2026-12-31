import mongoose, { Schema } from "mongoose";

import { CONDITIONS, LISTING_STATUSES } from "../../constants/listing.js";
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
      type: [String],
      required: [true, "At least one listing image is required"],
      validate: {
        validator: (images: string[]) =>
          Array.isArray(images) &&
          images.length >= 1 &&
          images.length <= 10 &&
          images.every((image) => image.trim().length > 0),
        message: "A listing must contain between 1 and 10 valid images",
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
      required: [true, "Category is required"],
    },

    condition: {
      type: String,
      enum: {
        values: Object.values(CONDITIONS),
        message: "Invalid listing condition",
      },
      required: [true, "Product condition is required"],
    },

    location: {
      type: String,
      required: [true, "Listing location is required"],
      trim: true,
      minlength: [2, "Location must contain at least 2 characters"],
      maxlength: [200, "Location cannot exceed 200 characters"],
    },

    sellerId: {
      type: Schema.Types.ObjectId,
      ref: "User",
      required: [true, "Seller reference is required"],
      immutable: true,
    },

    status: {
      type: String,
      enum: {
        values: Object.values(LISTING_STATUSES),
        message: "Invalid listing status",
      },
      default: LISTING_STATUSES.PENDING,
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
    collection: "listings",
  },
);

/**
 * Public listing queries:
 * status + deletion filter + newest first.
 */
listingSchema.index(
  {
    status: 1,
    isDeleted: 1,
    createdAt: -1,
  },
  {
    name: "listing_public_feed_idx",
  },
);

/**
 * Listing price filtering and sorting.
 */
listingSchema.index(
  {
    status: 1,
    isDeleted: 1,
    price: 1,
  },
  {
    name: "listing_price_filter_idx",
  },
);

/**
 * Seller dashboard listing queries.
 */
listingSchema.index(
  {
    sellerId: 1,
    isDeleted: 1,
    createdAt: -1,
  },
  {
    name: "listing_seller_dashboard_idx",
  },
);

/**
 * Category-based listing queries.
 */
listingSchema.index(
  {
    categoryId: 1,
    status: 1,
    isDeleted: 1,
    createdAt: -1,
  },
  {
    name: "listing_category_feed_idx",
  },
);

export const Listing = mongoose.model<IListing>("Listing", listingSchema);
