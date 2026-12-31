import { Router } from "express";

import { authenticate } from "../../middlewares/authenticate.js";
import {
  authorizeApprovedSeller,
  authorizeRoles,
} from "../../middlewares/authorizeRoles.js";
import { validateRequest } from "../../middlewares/validateRequest.js";
import { zodValidator } from "../../middlewares/validateZod.js";

import { USER_ROLES } from "../../constants/roles.js";
import { ListingController } from "./listing.controller.js";
import {
  createListingBody,
  featureBody,
  listingParams,
  listingQuery,
  moderateBody,
  updateListingBody,
} from "./listing.validation.js";

const router = Router();

// Reusable validation middleware
const validateListingQuery = validateRequest({
  query: zodValidator(listingQuery),
});

const validateListingParams = validateRequest({
  params: zodValidator(listingParams),
});

const validateCreateListing = validateRequest({
  body: zodValidator(createListingBody),
});

const validateUpdateListing = validateRequest({
  params: zodValidator(listingParams),
  body: zodValidator(updateListingBody),
});

const validateModerateListing = validateRequest({
  params: zodValidator(listingParams),
  body: zodValidator(moderateBody),
});

const validateFeatureListing = validateRequest({
  params: zodValidator(listingParams),
  body: zodValidator(featureBody),
});

// Reusable authorization middleware
const adminOnly = [authenticate, authorizeRoles(USER_ROLES.ADMIN)];

const approvedSellerOnly = [authenticate, authorizeApprovedSeller];

// -------------
// Public routes
// -------------

// Search and filter listings
router.get("/", validateListingQuery, ListingController.search);

// Get featured listings
router.get("/featured", ListingController.featured);

// Get a single listing
router.get("/:id", validateListingParams, ListingController.getOne);

// -------------
// Seller routes
// -------------

// Get authenticated seller's listings
router.get(
  "/mine",
  ...approvedSellerOnly,
  validateListingQuery,
  ListingController.mine,
);

// Create listing
router.post(
  "/",
  ...approvedSellerOnly,
  validateCreateListing,
  ListingController.create,
);

// router.post("/", validateCreateListing, ListingController.create);

// Update own listing
router.patch(
  "/:id",
  ...approvedSellerOnly,
  validateUpdateListing,
  ListingController.update,
);

// ------------
// Admin routes
// ------------

// Get all listings for administration
router.get(
  "/admin",
  ...adminOnly,
  validateListingQuery,
  ListingController.adminList,
);

// Approve or reject a listing
router.patch(
  "/:id/moderate",
  ...adminOnly,
  validateModerateListing,
  ListingController.moderate,
);

// Feature or unfeature a listing
router.patch(
  "/:id/feature",
  ...adminOnly,
  validateFeatureListing,
  ListingController.feature,
);

// --------------------------------
// Delete listing (seller or admin)
// --------------------------------

router.delete(
  "/:id",
  authenticate,
  validateListingParams,
  ListingController.remove,
);

export const listingRoutes = router;
