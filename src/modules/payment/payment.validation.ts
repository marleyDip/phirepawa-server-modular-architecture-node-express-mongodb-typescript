import { z } from "zod";

import {
  PAYMENT_METHOD_VALUES,
  PAYMENT_RECORD_STATUS_VALUES,
} from "../../constants/payment.js";

import { pageQuery } from "../../utils/query.js";

const objectId = z
  .string()
  .regex(/^[0-9a-fA-F]{24}$/, "Invalid MongoDB ObjectId");

/**
 * Buyer initiates payment using an existing order.
 *
 * No amount, buyerId, sellerId, or transactionId is accepted.
 */
export const initiatePaymentBody = z.strictObject({
  orderId: objectId,
  method: z.enum(PAYMENT_METHOD_VALUES).default("sslcommerz"),
});

/**
 * Payment route parameters.
 */
export const paymentParams = z.strictObject({
  id: objectId,
});

/**
 * Payment history query.
 */
export const paymentQuery = pageQuery
  .extend({
    status: z.enum(PAYMENT_RECORD_STATUS_VALUES).optional(),

    method: z.enum(PAYMENT_METHOD_VALUES).optional(),

    search: z.string().trim().min(1).max(100).optional(),

    from: z.coerce.date().optional(),

    to: z.coerce.date().optional(),

    sortBy: z.enum(["createdAt", "updatedAt", "amount"]).default("createdAt"),

    sortOrder: z.enum(["asc", "desc"]).default("desc"),
  })
  .refine(
    (data) =>
      data.from === undefined || data.to === undefined || data.from <= data.to,
    {
      path: ["to"],
      message: "End date must be greater than or equal to start date",
    },
  );

/**
 * SSLCommerz callback transaction ID.
 *
 * This validates the identifier format only.
 * The gateway response itself must be verified server-side.
 */
export const transactionParams = z.strictObject({
  transactionId: z.string().trim().min(1).max(100),
});

export type InitiatePaymentInput = z.infer<typeof initiatePaymentBody>;

export type PaymentParams = z.infer<typeof paymentParams>;

export type PaymentQuery = z.infer<typeof paymentQuery>;

export type TransactionParams = z.infer<typeof transactionParams>;
