import { Router, type Response } from "express";
import { z } from "zod";

import env from "../../config/env.js";
import { USER_ROLES } from "../../constants/roles.js";
import { authenticate } from "../../middlewares/authenticate.js";
import {
  authorizeApprovedSeller,
  authorizeRoles,
} from "../../middlewares/authorizeRoles.js";
import { validateRequest } from "../../middlewares/validateRequest.js";
import { zodValidator } from "../../middlewares/validateZod.js";
import { catchAsync } from "../../utils/catchAsync.js";
import { sendResponse } from "../../utils/sendResponse.js";

import * as PaymentService from "./payment.service.js";
import {
  initiatePaymentBody,
  paymentQuery,
  type PaymentQuery,
} from "./payment.validation.js";

const router = Router();

// ----------
// Validation
// ----------

/**
 * SSLCommerz sends additional gateway fields.
 * z.object() accepts those fields but validates the ones we need.
 */
const successCallbackBody = z.object({
  tran_id: z.string().trim().min(1).max(100),
  val_id: z.string().trim().min(1).max(200),
});

const failureCallbackBody = z.object({
  tran_id: z.string().trim().min(1).max(100),
});

// -------
// Helpers
// -------

const buyerRoles = authorizeRoles(USER_ROLES.USER, USER_ROLES.SELLER);

const adminOnly = authorizeRoles(USER_ROLES.ADMIN);

const validatePaymentQuery = validateRequest({
  query: zodValidator(paymentQuery),
});

/**
 * Prevent gateway response details from being exposed
 * through buyer and seller payment history.
 */
function withoutGateway<T extends { data: unknown[] }>(result: T) {
  return {
    ...result,
    data: result.data.map((payment) => {
      const { gatewayResponse: _gatewayResponse, ...safePayment } =
        payment as Record<string, unknown>;

      return safePayment;
    }),
  };
}

/**
 * Redirect users to the frontend payment result page.
 * The destination is always the configured frontend URL.
 */
function redirectToPaymentPage(
  res: Response,
  page: "success" | "fail" | "cancel",
  orderId?: string,
): void {
  const frontendUrl = new URL(env.WEB_URL);

  const redirectUrl = new URL(`/payment/${page}`, frontendUrl);

  if (orderId) {
    redirectUrl.searchParams.set("orderId", orderId);
  }

  res.redirect(303, redirectUrl.toString());
}

// -------------------------------------------------
// SSLCommerz callbacks
// Public routes: SSLCommerz cannot provide user JWT.
// --------------------------------------------------

/**
 * Successful payment callback.
 *
 * A successful redirect is not proof of payment.
 * PaymentService.confirm performs server-to-server validation.
 */
router.post("/success", async (req, res) => {
  const parsed = successCallbackBody.safeParse(req.body);

  if (!parsed.success) {
    return redirectToPaymentPage(res, "fail");
  }

  try {
    const { tran_id, val_id } = parsed.data;

    const result = await PaymentService.confirm(tran_id, val_id);

    return redirectToPaymentPage(res, "success", result.orderId);
  } catch {
    // Do not expose gateway or internal error details in redirects.
    return redirectToPaymentPage(res, "fail");
  }
});

/**
 * Failed and cancelled payment callbacks.
 */
router.post(
  "/fail",
  catchAsync(async (req, res) => {
    const parsed = failureCallbackBody.safeParse(req.body);

    if (!parsed.success) {
      return redirectToPaymentPage(res, "fail");
    }

    const orderId = await PaymentService.markFailed(parsed.data.tran_id);

    return redirectToPaymentPage(res, "fail", orderId);
  }),
);

router.post(
  "/cancel",
  catchAsync(async (req, res) => {
    const parsed = failureCallbackBody.safeParse(req.body);

    if (!parsed.success) {
      return redirectToPaymentPage(res, "cancel");
    }

    const orderId = await PaymentService.markFailed(parsed.data.tran_id);

    return redirectToPaymentPage(res, "cancel", orderId);
  }),
);

/**
 * Instant Payment Notification.
 *
 * IPN is also untrusted input. confirm() validates the
 * transaction directly with SSLCommerz before updating records.
 */
router.post(
  "/ipn",
  catchAsync(async (req, res) => {
    const parsed = successCallbackBody.safeParse(req.body);

    if (!parsed.success) {
      res.status(400).json({
        success: false,
        message: "Invalid payment notification",
      });
      return;
    }

    const { tran_id, val_id } = parsed.data;

    await PaymentService.confirm(tran_id, val_id);

    sendResponse(res, {
      statusCode: 200,
      message: "Payment notification processed successfully",
      data: null,
    });
  }),
);

// ----------------------------
// Authenticated payment routes
// ----------------------------

router.use(authenticate);

/**
 * Initiate SSLCommerz checkout.
 *
 * POST /payments/init
 */
router.post(
  "/init",
  buyerRoles,
  validateRequest({
    body: zodValidator(initiatePaymentBody),
  }),
  catchAsync(async (req, res) => {
    const { orderId } = req.validated?.body as {
      orderId: string;
    };

    const result = await PaymentService.init(orderId, req.user!.id);

    sendResponse(res, {
      statusCode: 200,
      message: "Payment session created successfully",
      data: result,
    });
  }),
);

/**
 * Buyer's payment history.
 *
 * GET /payments/mine
 */
router.get(
  "/mine",
  buyerRoles,
  validatePaymentQuery,
  catchAsync(async (req, res) => {
    const query = req.validated?.query as PaymentQuery;

    const result = await PaymentService.history(
      {
        buyerId: req.user!.id,
      },
      query,
    );

    sendResponse(res, {
      statusCode: 200,
      message: "Payment history retrieved successfully",
      data: withoutGateway(result),
    });
  }),
);

/**
 * Seller's payment history.
 *
 * GET /payments/sales
 */
router.get(
  "/sales",
  authorizeApprovedSeller,
  validatePaymentQuery,
  catchAsync(async (req, res) => {
    const query = req.validated?.query as PaymentQuery;

    const result = await PaymentService.history(
      {
        sellerId: req.user!.id,
      },
      query,
    );

    sendResponse(res, {
      statusCode: 200,
      message: "Sales payment history retrieved successfully",
      data: withoutGateway(result),
    });
  }),
);

/**
 * Admin payment history.
 *
 * GET /payments
 */
router.get(
  "/",
  adminOnly,
  validatePaymentQuery,
  catchAsync(async (req, res) => {
    const query = req.validated?.query as PaymentQuery;

    const result = await PaymentService.history({}, query);

    sendResponse(res, {
      statusCode: 200,
      message: "All payment records retrieved successfully",
      data: result,
    });
  }),
);

export const paymentRoutes = router;
