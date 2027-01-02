import type { RequestHandler } from "express";

import { catchAsync } from "../../utils/catchAsync.js";
import { sendResponse } from "../../utils/sendResponse.js";

import * as OrderService from "./order.service.js";

/**
 * Create a new order.
 * Requires an authenticated buyer.
 */
export const create: RequestHandler = catchAsync(async (req, res) => {
  const order = await OrderService.create(
    req.user!,
    req.validated!.body as {
      listingId: string;
      shippingAddress: {
        name: string;
        phone: string;
        address: string;
        city: string;
      };
    },
  );

  sendResponse(res, {
    statusCode: 201,
    message: "Order created successfully",
    data: order,
  });
});

/**
 * Get the authenticated buyer's purchase history.
 */
export const purchases: RequestHandler = catchAsync(async (req, res) => {
  const result = await OrderService.listPurchases(
    req.user!.id,
    req.validated!.query as Parameters<typeof OrderService.listPurchases>[1],
  );

  sendResponse(res, {
    statusCode: 200,
    message: "Purchase history retrieved successfully",
    data: result.data,
    meta: { ...result.pagination },
  });
});

/**
 * Get the authenticated seller's sales history.
 */
export const sales: RequestHandler = catchAsync(async (req, res) => {
  const result = await OrderService.listSales(
    req.user!.id,
    req.validated!.query as Parameters<typeof OrderService.listSales>[1],
  );

  sendResponse(res, {
    statusCode: 200,
    message: "Sales history retrieved successfully",
    data: result.data,
    meta: { ...result.pagination },
  });
});

/**
 * Get all orders.
 * Admin access should be enforced by the route middleware.
 */
export const all: RequestHandler = catchAsync(async (req, res) => {
  const result = await OrderService.listAll(
    req.validated!.query as Parameters<typeof OrderService.listAll>[0],
  );

  sendResponse(res, {
    statusCode: 200,
    message: "Orders retrieved successfully",
    data: result.data,
    meta: { ...result.pagination },
  });
});

/**
 * Get one order by ID.
 * Access is restricted to its buyer, seller, or an admin.
 */
export const getOne: RequestHandler = catchAsync(async (req, res) => {
  const { id } = req.validated!.params as { id: string };
  const order = await OrderService.getOne(id, req.user!);

  sendResponse(res, {
    statusCode: 200,
    message: "Order retrieved successfully",
    data: order,
  });
});

/**
 * Get the payment receipt for an order.
 */
export const receipt: RequestHandler = catchAsync(async (req, res) => {
  const { id } = req.validated!.params as { id: string };
  const result = await OrderService.receipt(id, req.user!);

  sendResponse(res, {
    statusCode: 200,
    message: "Payment receipt retrieved successfully",
    data: result,
  });
});

/**
 * Seller marks a paid, confirmed order as shipped.
 */
export const ship: RequestHandler = catchAsync(async (req, res) => {
  const { id } = req.validated!.params as { id: string };
  const order = await OrderService.ship(id, req.user!.id);

  sendResponse(res, {
    statusCode: 200,
    message: "Order shipped successfully",
    data: order,
  });
});

/**
 * Buyer confirms delivery of a shipped order.
 */
export const deliver: RequestHandler = catchAsync(async (req, res) => {
  const { id } = req.validated!.params as { id: string };
  const order = await OrderService.deliver(id, req.user!.id);

  sendResponse(res, {
    statusCode: 200,
    message: "Order delivery confirmed successfully",
    data: order,
  });
});

/**
 * Buyer cancels an eligible unpaid pending order.
 */
export const cancel: RequestHandler = catchAsync(async (req, res) => {
  const { id } = req.validated!.params as { id: string };
  const order = await OrderService.cancel(id, req.user!.id);

  sendResponse(res, {
    statusCode: 200,
    message: "Order cancelled successfully",
    data: order,
  });
});

/**
 * Buyer requests a refund for an eligible paid order.
 */
export const requestRefund: RequestHandler = catchAsync(async (req, res) => {
  const { id } = req.validated!.params as { id: string };
  const { reason } = req.validated!.body as { reason: string };
  const order = await OrderService.requestRefund(id, req.user!.id, reason);

  sendResponse(res, {
    statusCode: 200,
    message: "Refund requested successfully",
    data: order,
  });
});

export const refund: RequestHandler = catchAsync(async (req, res) => {
  const { id } = req.validated!.params as { id: string };
  const result = await OrderService.refund(id);

  sendResponse(res, {
    statusCode: 200,
    message: "Order refunded successfully",
    data: result,
  });
});
