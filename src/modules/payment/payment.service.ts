import mongoose, { type QueryFilter } from "mongoose";
import { randomUUID } from "node:crypto";

import env from "../../config/env.js";
import { ORDER_STATUSES, PAYMENT_STATUSES } from "../../constants/order.js";
import {
  PAYMENT_METHODS,
  PAYMENT_RECORD_STATUSES,
} from "../../constants/payment.js";
import { AppError } from "../../utils/AppError.js";
import {
  buildPagination,
  searchRegex,
  skipFor,
} from "../../utils/pagination.js";

import { Listing } from "../listing/listing.model.js";
import { notify } from "../notification/notification.service.js";
import { Order } from "../order/order.model.js";
import { User } from "../user/user.model.js";

import * as gateway from "./payment.gateway.js";
import type { IPayment } from "./payment.interface.js";
import { Payment } from "./payment.model.js";
import type { PaymentQuery } from "./payment.validation.js";

const PAYMENT_CURRENCY = "BDT";
const MIN_PAYMENT_AMOUNT = 10;
const MAX_PAYMENT_AMOUNT = 500_000;

type PaymentHistoryFilter = QueryFilter<IPayment>;

interface GatewayPaymentResult {
  orderId: string;
  alreadyProcessed?: boolean;
  manualRefundRequired?: boolean;
}

const createTransactionId = (): string =>
  `PH-${Date.now()}-${randomUUID().replaceAll("-", "").slice(0, 12)}`;

const getString = (value: unknown): string | undefined =>
  typeof value === "string" && value.trim() ? value.trim() : undefined;

const getGatewayResponse = (value: unknown): Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : {};

async function notifySafely(
  userId: unknown,
  title: string,
  message: string,
  link: string,
): Promise<void> {
  try {
    await notify(String(userId), title, message, link);
  } catch {
    // Notification failure must not reverse a completed payment operation.
  }
}

async function notifyAdmins(
  title: string,
  message: string,
  link: string,
): Promise<void> {
  try {
    const adminIds = await User.distinct("_id", { role: "admin" });

    await Promise.allSettled(
      adminIds.map((adminId) => notifySafely(adminId, title, message, link)),
    );
  } catch {
    // Payment processing must remain independent of notification availability.
  }
}

/**
 * Creates an SSLCommerz checkout session for an existing buyer order.
 *
 * The amount is taken exclusively from the persisted order.
 * A failed payment can be retried with a new transaction ID.
 */
export async function init(orderId: string, buyerId: string) {
  if (!mongoose.isValidObjectId(orderId)) {
    throw new AppError(400, "Invalid order ID");
  }

  const order = await Order.findOne({
    _id: orderId,
    buyerId,
  });

  if (!order) {
    throw new AppError(404, "Order not found");
  }

  if (
    order.status !== ORDER_STATUSES.PENDING ||
    (order.paymentStatus !== PAYMENT_STATUSES.UNPAID &&
      order.paymentStatus !== PAYMENT_STATUSES.FAILED)
  ) {
    throw new AppError(409, "This order cannot be paid");
  }

  if (order.refundLock) {
    throw new AppError(409, "This order is currently locked");
  }

  const amount = Number(order.amount);

  if (
    !Number.isFinite(amount) ||
    amount < MIN_PAYMENT_AMOUNT ||
    amount > MAX_PAYMENT_AMOUNT
  ) {
    throw new AppError(
      400,
      "Order amount is outside the supported payment range",
    );
  }

  // Confirm that the listing is still publicly available.
  const listing = await Listing.findOne({
    _id: order.listingId,
    isDeleted: false,
    status: { $in: ["active", "approved"] },
  }).select("title");

  if (!listing) {
    throw new AppError(409, "This item is no longer available");
  }

  const buyer = await User.findById(buyerId);

  if (!buyer) {
    throw new AppError(404, "Buyer account not found");
  }

  const shippingAddress = order.shippingAddress;

  if (!shippingAddress?.phone) {
    throw new AppError(400, "A valid phone number is required for payment");
  }

  // Avoid creating multiple active checkout sessions for one order.
  const existingPendingPayment = await Payment.exists({
    orderId: order._id,
    status: PAYMENT_RECORD_STATUSES.PENDING,
  });

  if (existingPendingPayment) {
    throw new AppError(
      409,
      "A payment session is already pending for this order",
    );
  }

  const transactionId = createTransactionId();

  const payment = await Payment.create({
    orderId: order._id,
    buyerId: order.buyerId,
    sellerId: order.sellerId,
    transactionId,
    amount,
    method: PAYMENT_METHODS.SSLCOMMERZ,
    status: PAYMENT_RECORD_STATUSES.PENDING,
  });

  try {
    const session = await gateway.createSession({
      total_amount: amount.toFixed(2),
      currency: PAYMENT_CURRENCY,
      tran_id: transactionId,
      success_url: env.SSLCOMMERZ.SUCCESS_URL,
      fail_url: env.SSLCOMMERZ.FAIL_URL,
      cancel_url: env.SSLCOMMERZ.CANCEL_URL,
      ipn_url: env.SSLCOMMERZ.IPN_URL,

      product_name: listing.title,
      product_category: "Pre-owned",
      product_profile: "general",
      shipping_method: "Courier",
      num_of_item: "1",

      cus_name: buyer.name,
      cus_email: buyer.email,
      cus_phone: shippingAddress.phone,
      cus_add1: shippingAddress.address,
      cus_city: shippingAddress.city,
      cus_country: "Bangladesh",

      ship_name: shippingAddress.name,
      ship_add1: shippingAddress.address,
      ship_city: shippingAddress.city,
      ship_postcode: "0000",
      ship_country: "Bangladesh",

      format: "json",
    });

    // Ensure the gateway did not return a different transaction ID.
    if (session.transactionId && session.transactionId !== transactionId) {
      throw new AppError(
        502,
        "SSLCommerz returned an unexpected transaction ID",
      );
    }

    await Payment.updateOne(
      {
        _id: payment._id,
        status: PAYMENT_RECORD_STATUSES.PENDING,
      },
      {
        $set: {
          gatewayResponse: {
            sessionKey: session.sessionKey,
            gatewayPageUrl: session.gatewayPageUrl,
          },
        },
      },
    );

    return {
      gatewayUrl: session.gatewayPageUrl,
      transactionId,
      orderId: order.id,
    };
  } catch (error) {
    await Payment.updateOne(
      {
        _id: payment._id,
        status: PAYMENT_RECORD_STATUSES.PENDING,
      },
      {
        $set: {
          status: PAYMENT_RECORD_STATUSES.FAILED,
          gatewayResponse: {
            sessionInitializationFailed: true,
          },
        },
      },
    );

    await Order.updateOne(
      {
        _id: order._id,
        paymentStatus: PAYMENT_STATUSES.UNPAID,
      },
      {
        $set: {
          paymentStatus: PAYMENT_STATUSES.FAILED,
        },
      },
    );

    throw error;
  }
}

/**
 * Verifies an SSLCommerz transaction with the gateway.
 *
 * Never trust the success callback alone. Both the success callback
 * and IPN handler can call this function safely.
 */
export async function confirm(
  transactionId: string,
  validationId: string,
): Promise<GatewayPaymentResult> {
  const normalizedTransactionId = transactionId.trim();
  const normalizedValidationId = validationId.trim();

  if (!normalizedTransactionId || !normalizedValidationId) {
    throw new AppError(400, "Invalid payment verification details");
  }

  const payment = await Payment.findOne({
    transactionId: normalizedTransactionId,
  });

  if (!payment) {
    throw new AppError(404, "Payment not found");
  }

  if (
    payment.status === PAYMENT_RECORD_STATUSES.PAID ||
    payment.status === PAYMENT_RECORD_STATUSES.REFUNDED
  ) {
    return {
      orderId: payment.orderId.toString(),
      alreadyProcessed: true,
    };
  }

  const result = await gateway.validatePayment(normalizedValidationId);

  const verifiedStatus =
    result.status === "VALID" || result.status === "VALIDATED";

  const verifiedAmount = Number(result.amount);
  const verifiedCurrency = result.currency?.toUpperCase();

  const isVerified =
    verifiedStatus &&
    result.tran_id === payment.transactionId &&
    Number.isFinite(verifiedAmount) &&
    Math.abs(verifiedAmount - payment.amount) < 0.01 &&
    verifiedCurrency === PAYMENT_CURRENCY;

  if (!isVerified) {
    throw new AppError(400, "Payment could not be verified");
  }

  // Do not automatically accept transactions flagged as high risk.
  if (String(result.risk_level) === "1") {
    await Payment.updateOne(
      {
        _id: payment._id,
        status: PAYMENT_RECORD_STATUSES.PENDING,
      },
      {
        $set: {
          gatewayResponse: {
            ...result,
            requiresManualReview: true,
          },
        },
      },
    );

    await notifyAdmins(
      "Payment requires manual review",
      `Payment ${payment.transactionId} was flagged by SSLCommerz.`,
      `/admin/payments`,
    );

    throw new AppError(
      409,
      "Payment requires manual review before confirmation",
    );
  }

  const outcome = await mongoose.connection.transaction(
    async (session): Promise<GatewayPaymentResult | null> => {
      // Reload the order inside the transaction.
      const order = await Order.findById(payment.orderId).session(session);

      if (!order) {
        throw new AppError(404, "Associated order not found");
      }

      // Atomically claim this successful payment.
      // successfulAt is retained even after a refund, preventing a
      // second successful payment for the same order.
      const claimedPayment = await Payment.findOneAndUpdate(
        {
          _id: payment._id,
          status: {
            $in: [
              PAYMENT_RECORD_STATUSES.PENDING,
              PAYMENT_RECORD_STATUSES.FAILED,
            ],
          },
          successfulAt: { $exists: false },
        },
        {
          $set: {
            status: PAYMENT_RECORD_STATUSES.PAID,
            successfulAt: new Date(),
            gatewayResponse: result,
          },
        },
        {
          new: true,
          session,
        },
      );

      if (!claimedPayment) {
        return null;
      }

      // Only the first successful payment can claim the listing.
      let listingClaimed = false;

      if (
        order.status === ORDER_STATUSES.PENDING &&
        order.paymentStatus !== PAYMENT_STATUSES.PAID &&
        order.paymentStatus !== PAYMENT_STATUSES.REFUNDED
      ) {
        const listing = await Listing.findOneAndUpdate(
          {
            _id: order.listingId,
            isDeleted: false,
            status: { $in: ["active", "approved"] },
          },
          {
            $set: {
              status: "sold",
              isFeatured: false,
            },
          },
          {
            new: true,
            session,
          },
        );

        listingClaimed = Boolean(listing);
      }

      const nextStatus = listingClaimed
        ? ORDER_STATUSES.CONFIRMED
        : ORDER_STATUSES.CANCELLED;

      order.set({
        status: nextStatus,
        paymentStatus: PAYMENT_STATUSES.PAID,
        // Keep the order locked if an admin must arrange a manual refund.
        refundLock: !listingClaimed,
      });

      order.timeline.push({
        status: nextStatus,
        at: new Date(),
      });

      await order.save({ session });

      return {
        orderId: order.id,
        manualRefundRequired: !listingClaimed,
      };
    },
  );

  // A duplicate callback may arrive after another callback has processed it.
  if (!outcome) {
    const latestPayment = await Payment.findById(payment._id).select(
      "status orderId",
    );

    if (
      latestPayment?.status === PAYMENT_RECORD_STATUSES.PAID ||
      latestPayment?.status === PAYMENT_RECORD_STATUSES.REFUNDED
    ) {
      return {
        orderId: latestPayment.orderId.toString(),
        alreadyProcessed: true,
      };
    }

    throw new AppError(
      409,
      "Payment has already been processed or cannot be claimed",
    );
  }

  const link = `/orders/${outcome.orderId}`;

  if (outcome.manualRefundRequired) {
    await notifySafely(
      payment.buyerId,
      "Payment received - item unavailable",
      "Your payment was received, but the item is no longer available. An administrator will arrange your refund.",
      link,
    );

    await notifyAdmins(
      "Manual refund required",
      `Payment ${payment.transactionId} succeeded, but its listing could not be reserved.`,
      `/admin/payments`,
    );
  } else {
    await Promise.all([
      notifySafely(
        payment.buyerId,
        "Payment successful",
        "Your payment was successful and your order is confirmed.",
        link,
      ),
      notifySafely(
        payment.sellerId,
        "New paid order",
        "You have received a new paid order.",
        link,
      ),
    ]);
  }

  return outcome;
}

/**
 * Handles failed and cancelled gateway callbacks.
 *
 * A later verified success is still allowed to win.
 */
export async function markFailed(
  transactionId: string,
): Promise<string | undefined> {
  const payment = await Payment.findOneAndUpdate(
    {
      transactionId: transactionId.trim(),
      status: PAYMENT_RECORD_STATUSES.PENDING,
      successfulAt: { $exists: false },
    },
    {
      $set: {
        status: PAYMENT_RECORD_STATUSES.FAILED,
      },
    },
    {
      new: true,
    },
  );

  if (!payment) {
    return undefined;
  }

  await Order.updateOne(
    {
      _id: payment.orderId,
      paymentStatus: PAYMENT_STATUSES.UNPAID,
    },
    {
      $set: {
        paymentStatus: PAYMENT_STATUSES.FAILED,
      },
    },
  );

  return payment.orderId.toString();
}

/**
 * Processes an approved refund through SSLCommerz.
 *
 * A gateway response of "processing" is not a completed refund.
 * The order remains locked until the refund is confirmed through
 * the gateway's refund-status verification flow.
 */
export async function refund(orderId: string) {
  if (!mongoose.isValidObjectId(orderId)) {
    throw new AppError(400, "Invalid order ID");
  }

  // Atomically acquire the refund lock.
  const order = await Order.findOneAndUpdate(
    {
      _id: orderId,
      paymentStatus: PAYMENT_STATUSES.PAID,
      refundLock: false,
      status: {
        $in: [
          ORDER_STATUSES.CONFIRMED,
          ORDER_STATUSES.SHIPPED,
          ORDER_STATUSES.DELIVERED,
          ORDER_STATUSES.CANCELLED,
        ],
      },
    },
    {
      $set: {
        refundLock: true,
      },
    },
    {
      new: true,
    },
  );

  if (!order) {
    throw new AppError(
      409,
      "This order cannot be refunded or is already being processed",
    );
  }

  let payment: InstanceType<typeof Payment> | null = null;

  try {
    payment = await Payment.findOne({
      orderId: order._id,
      status: PAYMENT_RECORD_STATUSES.PAID,
    });

    if (!payment) {
      throw new AppError(404, "Successful payment record not found");
    }

    const originalResponse = getGatewayResponse(payment.gatewayResponse);

    const bankTransactionId = getString(originalResponse.bank_tran_id);

    if (!bankTransactionId) {
      throw new AppError(
        409,
        "Bank transaction ID is unavailable for this payment",
      );
    }

    const refundTransactionId = `RF-${randomUUID()
      .replaceAll("-", "")
      .slice(0, 24)}`;

    const result = await gateway.refundPayment({
      bankTranId: bankTransactionId,
      amount: payment.amount,
      refundTransactionId,
      referenceId: payment.transactionId,
      remarks: `Refund for order ${order.id}`,
    });

    const refundStatus = result.status?.toLowerCase();

    // Preserve the gateway response for reconciliation.
    payment.gatewayResponse = {
      ...originalResponse,
      refund: result,
    };

    await payment.save();

    if (refundStatus === "processing") {
      // Keep refundLock=true. Do not allow another refund request or
      // shipment while the gateway is still processing this refund.
      return {
        orderId: order.id,
        paymentId: payment.id,
        status: "processing" as const,
        message:
          "The refund request was accepted and is still being processed by SSLCommerz.",
      };
    }

    if (refundStatus !== "success") {
      throw new AppError(
        502,
        result.errorReason || "SSLCommerz could not process the refund",
      );
    }

    const refundedOrder = await mongoose.connection.transaction(
      async (session) => {
        const updatedPayment = await Payment.findOneAndUpdate(
          {
            _id: payment!._id,
            status: PAYMENT_RECORD_STATUSES.PAID,
          },
          {
            $set: {
              status: PAYMENT_RECORD_STATUSES.REFUNDED,
              gatewayResponse: {
                ...originalResponse,
                refund: result,
              },
            },
          },
          {
            new: true,
            session,
          },
        );

        if (!updatedPayment) {
          throw new AppError(409, "Payment refund state has already changed");
        }

        const updatedOrder = await Order.findOneAndUpdate(
          {
            _id: order._id,
            paymentStatus: PAYMENT_STATUSES.PAID,
            refundLock: true,
          },
          {
            $set: {
              status: ORDER_STATUSES.REFUNDED,
              paymentStatus: PAYMENT_STATUSES.REFUNDED,
              refundLock: false,
            },
            $push: {
              timeline: {
                status: ORDER_STATUSES.REFUNDED,
                at: new Date(),
              },
            },
          },
          {
            new: true,
            session,
          },
        );

        if (!updatedOrder) {
          throw new AppError(409, "Order refund state has already changed");
        }

        // Restore the listing only if it was never shipped or delivered.
        if (order.status === ORDER_STATUSES.CONFIRMED) {
          await Listing.updateOne(
            {
              _id: order.listingId,
              status: "sold",
              isDeleted: false,
            },
            {
              $set: {
                status: "active",
              },
            },
            { session },
          );
        }

        return updatedOrder;
      },
    );

    await notifySafely(
      order.buyerId,
      "Refund completed",
      "Your payment refund has been confirmed.",
      `/orders/${order.id}`,
    );

    await notifySafely(
      order.sellerId,
      "Order refunded",
      "An order associated with your listing has been refunded.",
      `/orders/${order.id}`,
    );

    return refundedOrder;
  } catch (error) {
    // Do not unlock a gateway-accepted processing refund.
    const gatewayResponse = payment
      ? getGatewayResponse(payment.gatewayResponse)
      : {};

    const refundResponse = getGatewayResponse(gatewayResponse.refund);

    if (refundResponse.status?.toString().toLowerCase() !== "processing") {
      await Order.updateOne(
        {
          _id: order._id,
          refundLock: true,
        },
        {
          $set: {
            refundLock: false,
          },
        },
      );
    }

    throw error;
  }
}

/**
 * Returns paginated payment history.
 *
 * Pass a base filter for buyer, seller, or admin access.
 */
export async function history(base: PaymentHistoryFilter, query: PaymentQuery) {
  const filter: PaymentHistoryFilter = {
    ...base,
  };

  if (query.status) {
    filter.status = query.status;
  }

  if (query.method) {
    filter.method = query.method;
  }

  if (query.search) {
    filter.transactionId = searchRegex(query.search);
  }

  if (query.from || query.to) {
    const createdAt: {
      $gte?: Date;
      $lte?: Date;
    } = {};

    if (query.from) {
      const from = new Date(query.from);
      from.setHours(0, 0, 0, 0);
      createdAt.$gte = from;
    }

    if (query.to) {
      const to = new Date(query.to);
      to.setHours(23, 59, 59, 999);
      createdAt.$lte = to;
    }

    filter.createdAt = createdAt;
  }

  const [data, total] = await Promise.all([
    Payment.find(filter)
      .populate("buyerId", "name email")
      .populate("sellerId", "name businessName")
      .populate("orderId", "status paymentStatus amount")
      .sort({
        [query.sortBy]: query.sortOrder === "asc" ? 1 : -1,
      })
      .skip(skipFor(query))
      .limit(query.limit)
      .lean(),

    Payment.countDocuments(filter),
  ]);

  return {
    data,
    pagination: buildPagination(query, total),
  };
}
