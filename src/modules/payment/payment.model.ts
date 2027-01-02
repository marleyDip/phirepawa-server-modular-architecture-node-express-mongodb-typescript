import mongoose, { Schema, type Model } from "mongoose";

import {
  PAYMENT_METHODS,
  PAYMENT_METHOD_VALUES,
  PAYMENT_RECORD_STATUSES,
  PAYMENT_RECORD_STATUS_VALUES,
} from "../../constants/payment.js";

import type { IPayment } from "./payment.interface.js";

const paymentSchema = new Schema<IPayment>(
  {
    orderId: {
      type: Schema.Types.ObjectId,
      ref: "Order",
      required: true,
      immutable: true,
    },

    buyerId: {
      type: Schema.Types.ObjectId,
      ref: "User",
      required: true,
      immutable: true,
    },

    sellerId: {
      type: Schema.Types.ObjectId,
      ref: "User",
      required: true,
      immutable: true,
    },

    transactionId: {
      type: String,
      required: true,
      unique: true,
      immutable: true,
      trim: true,
      maxlength: 100,
    },

    amount: {
      type: Number,
      required: true,
      min: [0.01, "Payment amount must be greater than zero"],
      immutable: true,
    },

    method: {
      type: String,
      enum: PAYMENT_METHOD_VALUES,
      default: PAYMENT_METHODS.SSLCOMMERZ,
      required: true,
      immutable: true,
    },

    status: {
      type: String,
      enum: PAYMENT_RECORD_STATUS_VALUES,
      default: PAYMENT_RECORD_STATUSES.PENDING,
      required: true,
    },

    gatewayResponse: {
      type: Schema.Types.Mixed,
      default: null,
    },

    /**
     * Set once after successful gateway verification.
     * Do not clear this field when a payment is refunded.
     */
    successfulAt: {
      type: Date,
      default: undefined,
    },
  },
  {
    timestamps: true,
    versionKey: false,
    collection: "payments",
    strict: "throw",
  },
);

/**
 * Order payment history.
 */
paymentSchema.index(
  { orderId: 1, createdAt: -1 },
  { name: "order_payment_history" },
);

/**
 * Buyer payment history.
 */
paymentSchema.index(
  { buyerId: 1, createdAt: -1 },
  { name: "buyer_payment_history" },
);

/**
 * Seller payment history.
 */
paymentSchema.index(
  { sellerId: 1, createdAt: -1 },
  { name: "seller_payment_history" },
);

/**
 * Admin payment dashboard.
 */
paymentSchema.index(
  { status: 1, createdAt: -1 },
  { name: "payment_status_history" },
);

/**
 * Prevent more than one successful payment per order.
 *
 * successfulAt remains populated even if status becomes refunded.
 * Failed and pending attempts can still have separate records.
 */
paymentSchema.index(
  { orderId: 1 },
  {
    unique: true,
    partialFilterExpression: {
      successfulAt: { $type: "date" },
    },
    name: "one_successful_payment_per_order",
  },
);

export const Payment: Model<IPayment> =
  (mongoose.models.Payment as Model<IPayment> | undefined) ??
  mongoose.model<IPayment>("Payment", paymentSchema);

// export const Payment =
//   mongoose.models.Payment ?? mongoose.model<IPayment>("Payment", paymentSchema);
