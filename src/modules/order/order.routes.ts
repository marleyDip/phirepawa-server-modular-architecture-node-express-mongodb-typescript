import { Router } from "express";

import { authenticate } from "../../middlewares/authenticate.js";
import {
  authorizeApprovedSeller,
  authorizeRoles,
} from "../../middlewares/authorizeRoles.js";
import { validateRequest } from "../../middlewares/validateRequest.js";
import { zodValidator } from "../../middlewares/validateZod.js";

import { USER_ROLES } from "../../constants/roles.js";

import * as OrderController from "./order.controller.js";
import {
  createOrderBody,
  orderParams,
  orderQuery,
  refundRequestBody,
} from "./order.validation.js";

const router = Router();

/**
 * All order routes require authentication.
 */
router.use(authenticate);

/**
 * Authorization middleware.
 */
const buyer = authorizeRoles(USER_ROLES.USER, USER_ROLES.SELLER);

const admin = authorizeRoles(USER_ROLES.ADMIN);

/**
 * Reusable validation middleware.
 */
const validateQuery = validateRequest({
  query: zodValidator(orderQuery),
});

const validateParams = validateRequest({
  params: zodValidator(orderParams),
});

/**
 * Buyer routes
 */

// Create order
router.post(
  "/",
  buyer,
  validateRequest({ body: zodValidator(createOrderBody) }),
  OrderController.create,
);

// Buyer's purchase history
router.get("/mine", buyer, validateQuery, OrderController.purchases);

// Cancel eligible unpaid order
router.patch("/:id/cancel", buyer, validateParams, OrderController.cancel);

// Confirm delivery
router.patch("/:id/deliver", buyer, validateParams, OrderController.deliver);

// Request refund
router.post(
  "/:id/refund-request",
  buyer,
  validateRequest({
    params: zodValidator(orderParams),
    body: zodValidator(refundRequestBody),
  }),
  OrderController.requestRefund,
);

/**
 * Seller routes
 */

// Seller's sales history
router.get(
  "/sales",
  authorizeApprovedSeller,
  validateQuery,
  OrderController.sales,
);

// Ship confirmed and paid order
router.patch(
  "/:id/ship",
  authorizeApprovedSeller,
  validateParams,
  OrderController.ship,
);

/**
 * Admin routes
 */

// Retrieve all orders
router.get("/", admin, validateQuery, OrderController.all);

// Process refund
router.post("/:id/refund", admin, validateParams, OrderController.refund);

/**
 * Shared order routes
 */

// Payment receipt
router.get("/:id/receipt", validateParams, OrderController.receipt);

// Retrieve order details
router.get("/:id", validateParams, OrderController.getOne);

export const orderRoutes = router;
