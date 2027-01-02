import { z } from "zod";

import {
  ORDER_STATUS_VALUES,
  PAYMENT_STATUS_VALUES,
} from "../../constants/order.js";
import { pageQuery } from "../../utils/query.js";

// ----------------
// Reusable schemas
// ----------------

export const orderObjectId = z
  .string()
  .regex(/^[0-9a-fA-F]{24}$/, "Invalid MongoDB ObjectId");

const trimmedString = (min: number, max: number, field: string) =>
  z
    .string()
    .trim()
    .min(min, `${field} must contain at least ${min} characters`)
    .max(max, `${field} cannot exceed ${max} characters`);

const phoneSchema = z
  .string()
  .trim()
  .min(7, "Phone number must contain at least 7 characters")
  .max(20, "Phone number cannot exceed 20 characters")
  .regex(/^\+?[0-9][0-9\s()-]*$/, "Enter a valid phone number");

// ------------
// Create order
// ------------

export const createOrderBody = z.strictObject({
  listingId: orderObjectId,

  shippingAddress: z.strictObject({
    name: trimmedString(2, 100, "Recipient name"),

    phone: phoneSchema,

    address: trimmedString(5, 300, "Shipping address"),

    city: trimmedString(2, 100, "City"),
  }),
});

// ---------------
// Order ID params
// ---------------

export const orderParams = z.strictObject({
  id: orderObjectId,
});

// -------------------------------
// Order listing / filtering query
// -------------------------------

export const orderQuery = pageQuery
  .extend({
    status: z.enum(ORDER_STATUS_VALUES).optional(),

    paymentStatus: z.enum(PAYMENT_STATUS_VALUES).optional(),

    search: z
      .string()
      .trim()
      .min(1, "Search cannot be empty")
      .max(100, "Search cannot exceed 100 characters")
      .optional(),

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

// -------------------
// Order status update
// -------------------

export const updateOrderStatusBody = z.strictObject({
  status: z.enum(["confirmed", "shipped", "delivered", "cancelled"]),
});

// --------------
// Refund request
// --------------

export const refundRequestBody = z.strictObject({
  reason: trimmedString(10, 500, "Refund reason"),
});

// ---------------------
// Export inferred types
// ---------------------

export type CreateOrderInput = z.infer<typeof createOrderBody>;

export type OrderParams = z.infer<typeof orderParams>;

export type OrderQuery = z.infer<typeof orderQuery>;

export type UpdateOrderStatusInput = z.infer<typeof updateOrderStatusBody>;

export type RefundRequestInput = z.infer<typeof refundRequestBody>;

/* If you are validating on your Express/Next.js backend where mongodb or mongoose is installed, you can use their built-in check instead of writing regex:

import { ObjectId } from "mongodb"; // or mongoose.Types.ObjectId

const orderObjectId = z
  .string()
  .refine((val) => ObjectId.isValid(val), "Invalid MongoDB ObjectId");
*/
