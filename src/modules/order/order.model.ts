import mongoose, { Schema, type Model } from "mongoose";

import {
  ORDER_STATUS_VALUES,
  ORDER_STATUSES,
  PAYMENT_STATUS_VALUES,
  PAYMENT_STATUSES,
} from "../../constants/order.js";

import type {
  IOrder,
  IOrderListingSnapshot,
  IOrderTimeline,
  IRefundRequest,
  IShippingAddress,
} from "./order.interface.js";

// ----------------
// Embedded schemas
// ----------------

const listingSnapshotSchema = new Schema<IOrderListingSnapshot>(
  {
    title: {
      type: String,
      required: true,
      trim: true,
      maxlength: 150,
    },
    image: {
      type: String,
      default: null,
    },
  },
  {
    _id: false,
    id: false,
  },
);

const shippingAddressSchema = new Schema<IShippingAddress>(
  {
    name: {
      type: String,
      required: [true, "Recipient name is required"],
      trim: true,
      minlength: 2,
      maxlength: 100,
    },
    phone: {
      type: String,
      required: [true, "Recipient phone number is required"],
      trim: true,
      minlength: 7,
      maxlength: 20,
    },
    address: {
      type: String,
      required: [true, "Shipping address is required"],
      trim: true,
      minlength: 5,
      maxlength: 300,
    },
    city: {
      type: String,
      required: [true, "City is required"],
      trim: true,
      minlength: 2,
      maxlength: 100,
    },
  },
  {
    _id: false,
    id: false,
  },
);

const refundRequestSchema = new Schema<IRefundRequest>(
  {
    reason: {
      type: String,
      required: true,
      trim: true,
      minlength: 10,
      maxlength: 500,
    },
    requestedAt: {
      type: Date,
      required: true,
      default: Date.now,
    },
  },
  {
    _id: false,
    id: false,
  },
);

const orderTimelineSchema = new Schema<IOrderTimeline>(
  {
    status: {
      type: String,
      enum: ORDER_STATUS_VALUES,
      required: true,
    },
    at: {
      type: Date,
      required: true,
      default: Date.now,
    },
  },
  {
    _id: false,
    id: false,
  },
);

// -----------------
// Main order schema
// -----------------

const orderSchema = new Schema<IOrder>(
  {
    buyerId: {
      type: Schema.Types.ObjectId,
      ref: "User",
      required: [true, "Buyer reference is required"],
      immutable: true,
    },

    sellerId: {
      type: Schema.Types.ObjectId,
      ref: "User",
      required: [true, "Seller reference is required"],
      immutable: true,
    },

    listingId: {
      type: Schema.Types.ObjectId,
      ref: "Listing",
      required: [true, "Listing reference is required"],
      immutable: true,
    },

    // Preserves listing information at purchase time.
    listingSnapshot: {
      type: listingSnapshotSchema,
      required: true,
      immutable: true,
    },

    amount: {
      type: Number,
      required: [true, "Order amount is required"],
      min: [0.01, "Order amount must be greater than zero"],
    },

    status: {
      type: String,
      enum: {
        values: ORDER_STATUS_VALUES,
        message: "Invalid order status",
      },
      default: ORDER_STATUSES.PENDING,
      required: true,
    },

    paymentStatus: {
      type: String,
      enum: {
        values: PAYMENT_STATUS_VALUES,
        message: "Invalid payment status",
      },
      default: PAYMENT_STATUSES.UNPAID,
      required: true,
    },

    shippingAddress: {
      type: shippingAddressSchema,
      required: true,
    },

    refundRequest: {
      type: refundRequestSchema,
      default: undefined,
    },

    refundLock: {
      type: Boolean,
      default: false,
    },

    timeline: {
      type: [orderTimelineSchema],
      default: [],
    },
  },
  {
    timestamps: true,
    versionKey: false,
    collection: "orders",
    strict: "throw",
  },
);

// --------
// Indexes
// -------

/**
 * Buyer order history.
 */
orderSchema.index(
  {
    buyerId: 1,
    createdAt: -1,
  },
  {
    name: "order_buyer_history_idx",
  },
);

/**
 * Seller order management.
 */
orderSchema.index(
  {
    sellerId: 1,
    status: 1,
    createdAt: -1,
  },
  {
    name: "order_seller_management_idx",
  },
);

/**
 * Listing-related order lookup.
 */
orderSchema.index(
  {
    listingId: 1,
    createdAt: -1,
  },
  {
    name: "order_listing_lookup_idx",
  },
);

/**
 * Admin order management.
 */
orderSchema.index(
  {
    status: 1,
    paymentStatus: 1,
    createdAt: -1,
  },
  {
    name: "order_admin_management_idx",
  },
);

/**
 * Refund processing and review.
 */
orderSchema.index(
  {
    refundLock: 1,
    status: 1,
    updatedAt: -1,
  },
  {
    name: "order_refund_processing_idx",
  },
);

// -----
// Model
// -----

// export const Order =
//   mongoose.models.Order ?? mongoose.model<IOrder>("Order", orderSchema);

export const Order: Model<IOrder> =
  (mongoose.models.Order as Model<IOrder> | undefined) ??
  mongoose.model<IOrder>("Order", orderSchema);
