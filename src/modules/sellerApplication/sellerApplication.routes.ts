import { Router, type RequestHandler } from "express";

import { USER_ROLES } from "../../constants/roles.js";
import { authenticate } from "../../middlewares/authenticate.js";
import { authorizeRoles } from "../../middlewares/authorizeRoles.js";
import { validateRequest } from "../../middlewares/validateRequest.js";
import { zodValidator } from "../../middlewares/validateZod.js";
import { catchAsync } from "../../utils/catchAsync.js";
import { sendPaginated } from "../../utils/pagination.js";
import { sendResponse } from "../../utils/sendResponse.js";

import { SellerApplicationService } from "./sellerApplication.service.js";
import {
  applyBody,
  listQuery,
  reviewBody,
  sellerApplicationParams,
} from "./sellerApplication.validation.js";

const router = Router();

// All seller application routes require authentication.
router.use(authenticate);

/**
 * Submit a seller application.
 * Accessible to normal users and rejected sellers.
 */
const apply: RequestHandler = catchAsync(async (req, res) => {
  const application = await SellerApplicationService.apply(
    { id: req.user!.id },
    applyBody.parse(req.validated?.body),
  );

  sendResponse(res, {
    statusCode: 201,
    message: "Seller application submitted successfully",
    data: application,
  });
});

router.post(
  "/",
  authorizeRoles(USER_ROLES.USER, USER_ROLES.SELLER),
  validateRequest({
    body: zodValidator(applyBody),
  }),
  apply,
);

/**
 * Retrieve the authenticated user's latest application.
 */
const latestFor: RequestHandler = catchAsync(async (req, res) => {
  const application = await SellerApplicationService.latestFor(req.user!.id);

  sendResponse(res, {
    statusCode: 200,
    message: "Seller application retrieved successfully",
    data: application,
  });
});

router.get("/me", latestFor);

/**
 * Retrieve paginated seller applications.
 * Admin only.
 */
const list: RequestHandler = catchAsync(async (req, res) => {
  const result = await SellerApplicationService.list(
    listQuery.parse(req.validated?.query),
  );

  sendPaginated(res, "Seller applications retrieved successfully", result);
});

router.get(
  "/",
  authorizeRoles(USER_ROLES.ADMIN),
  validateRequest({
    query: zodValidator(listQuery),
  }),
  list,
);

/**
 * Approve or reject a seller application.
 * Admin only.
 */
const review: RequestHandler = catchAsync(async (req, res) => {
  const { status, rejectionReason } = reviewBody.parse(req.validated?.body);

  const application = await SellerApplicationService.review(
    req.user!.id,
    sellerApplicationParams.parse(req.validated?.params).id,
    status,
    rejectionReason,
  );

  sendResponse(res, {
    statusCode: 200,
    message: `Seller application ${status} successfully`,
    data: application,
  });
});

router.patch(
  "/:id/review",
  authorizeRoles(USER_ROLES.ADMIN),
  validateRequest({
    params: zodValidator(sellerApplicationParams),
    body: zodValidator(reviewBody),
  }),
  review,
);

export const SellerApplicationRoutes = router;
