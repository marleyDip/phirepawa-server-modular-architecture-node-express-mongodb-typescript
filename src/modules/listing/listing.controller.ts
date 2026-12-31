import type { RequestHandler } from "express";

import { ERROR_CODES } from "../../constants/errorCodes.js";
import { USER_ROLES } from "../../constants/roles.js";
import { AppError } from "../../utils/AppError.js";
import { catchAsync } from "../../utils/catchAsync.js";
import { sendResponse } from "../../utils/sendResponse.js";
import { ListingService } from "./listing.service.js";

// Public listing search
const search: RequestHandler = catchAsync(async (req, res) => {
  const result = await ListingService.searchPublic(
    req.validated!.query as Parameters<typeof ListingService.searchPublic>[0],
  );

  sendResponse(res, {
    statusCode: 200,
    message: "Listings fetched successfully",
    data: result.data,
    meta: { ...result.pagination },
  });
});

// Featured listings
const featured: RequestHandler = catchAsync(async (_req, res) => {
  const listings = await ListingService.featured();

  sendResponse(res, {
    statusCode: 200,
    message: "Featured listings fetched successfully",
    data: listings,
  });
});

// Authenticated seller's listings
const mine: RequestHandler = catchAsync(async (req, res) => {
  const result = await ListingService.listForOwner(
    req.user!.id,
    req.validated!.query as Parameters<typeof ListingService.listForOwner>[1],
  );

  sendResponse(res, {
    statusCode: 200,
    message: "Your listings fetched successfully",
    data: result.data,
    meta: { ...result.pagination },
  });
});

// Admin listing management
const adminList: RequestHandler = catchAsync(async (req, res) => {
  const result = await ListingService.listForAdmin(
    req.validated!.query as Parameters<typeof ListingService.listForAdmin>[0],
  );

  sendResponse(res, {
    statusCode: 200,
    message: "Listings fetched successfully",
    data: result.data,
    meta: { ...result.pagination },
  });
});

// Get a single listing
const getOne: RequestHandler = catchAsync(async (req, res) => {
  const listing = await ListingService.getOne(
    req.params.id as string,
    req.user,
  );

  sendResponse(res, {
    statusCode: 200,
    message: "Listing fetched successfully",
    data: listing,
  });
});

// Create listing
const create: RequestHandler = catchAsync(async (req, res) => {
  if (!req.user) {
    throw new AppError(
      401,
      "Authentication Seller Id is required",
      ERROR_CODES.AUTH_UNAUTHORIZED,
    );
  }

  const listing = await ListingService.create(
    req.user!.id,
    req.validated!.body as Parameters<typeof ListingService.create>[1],
  );

  /* const listing = await ListingService.create(
    req.validated!.body as Parameters<typeof ListingService.create>[0],
  ); */

  sendResponse(res, {
    statusCode: 201,
    message: "Listing submitted for approval successfully",
    data: listing,
  });
});

// Update own listing
const update: RequestHandler = catchAsync(async (req, res) => {
  if (!req.user) {
    throw new AppError(
      401,
      "Authentication is required",
      ERROR_CODES.AUTH_UNAUTHORIZED,
    );
  }

  const listing = await ListingService.update(
    req.params.id as string,
    req.user!.id,
    req.validated!.body as Parameters<typeof ListingService.update>[2],
  );

  sendResponse(res, {
    statusCode: 200,
    message: "Listing updated and resubmitted for approval",
    data: listing,
  });
});

// Delete listing
const remove: RequestHandler = catchAsync(async (req, res) => {
  const { id } = req.params;
  const user = req.user!;

  if (user.role === USER_ROLES.ADMIN) {
    await ListingService.removeByAdmin(id as string);
  } else {
    await ListingService.removeOwn(id as string, user.id);
  }

  sendResponse(res, {
    statusCode: 200,
    message: "Listing deleted successfully",
    data: null,
  });
});

// Approve or reject listing
const moderate: RequestHandler = catchAsync(async (req, res) => {
  const { id } = req.params;
  const { status } = req.validated!.body as {
    status: Parameters<typeof ListingService.moderate>[1];
  };

  const listing = await ListingService.moderate(id as string, status);

  sendResponse(res, {
    statusCode: 200,
    message: `Listing ${status} successfully`,
    data: listing,
  });
});

// Update featured status
const feature: RequestHandler = catchAsync(async (req, res) => {
  const { isFeatured } = req.validated!.body as {
    isFeatured: Parameters<typeof ListingService.setFeatured>[1];
  };

  const listing = await ListingService.setFeatured(
    req.params.id as string,
    isFeatured,
  );

  sendResponse(res, {
    statusCode: 200,
    message: "Listing featured status updated successfully",
    data: listing,
  });
});

export const ListingController = {
  search,
  featured,
  mine,
  adminList,
  getOne,
  create,
  update,
  remove,
  moderate,
  feature,
};
