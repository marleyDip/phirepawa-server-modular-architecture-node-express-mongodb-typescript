import mongoose, { Schema } from "mongoose";

import { SELLER_STATUSES } from "../../constants/roles.js";
import type { ISellerApplication } from "./sellerApplication.interface.js";

const sellerApplicationSchema = new Schema<ISellerApplication>(
  {
    userId: {
      type: Schema.Types.ObjectId,
      ref: "User",
      required: [true, "User ID is required"],
      immutable: true,
    },

    businessName: {
      type: String,
      required: [true, "Business name is required"],
      trim: true,
      minlength: 2,
      maxlength: 150,
    },

    businessDescription: {
      type: String,
      required: [true, "Business description is required"],
      trim: true,
      minlength: 10,
      maxlength: 2000,
    },

    verificationDocument: {
      type: String,
      required: [true, "Verification document is required"],
      trim: true,
      maxlength: 1000,
    },

    status: {
      type: String,
      enum: Object.values(SELLER_STATUSES),
      default: SELLER_STATUSES.PENDING,
      required: true,
    },

    reviewedBy: {
      type: Schema.Types.ObjectId,
      ref: "User",
      default: undefined,
    },

    reviewedAt: {
      type: Date,
      default: undefined,
    },

    rejectionReason: {
      type: String,
      trim: true,
      maxlength: 1000,
      default: undefined,
    },
  },
  {
    timestamps: true,
    versionKey: false,
    collection: "sellerApplications",
  },
);

/**
 * Prevent multiple pending applications from the same user.
 * A user can submit another application after the previous
 * application has been approved or rejected.
 */
sellerApplicationSchema.index(
  { userId: 1 },
  {
    unique: true,
    name: "unique_pending_seller_application_per_user",
    partialFilterExpression: {
      status: SELLER_STATUSES.PENDING,
    },
  },
);

/**
 * Efficient admin application listing and filtering.
 */
sellerApplicationSchema.index(
  { status: 1, createdAt: -1 },
  { name: "seller_application_status_created_at" },
);

/**
 * Efficient application history lookup for an individual user.
 */
sellerApplicationSchema.index(
  { userId: 1, createdAt: -1 },
  { name: "seller_application_user_created_at" },
);

export const SellerApplication = mongoose.model<ISellerApplication>(
  "SellerApplication",
  sellerApplicationSchema,
);
