import type { RequestHandler } from "express";

import { catchAsync } from "../../utils/catchAsync.js";
import { sendResponse } from "../../utils/sendResponse.js";
import { UserService } from "./user.service.js";
import type {
  BanBody,
  ProfileBody,
  SellerStatusBody,
  UserParams,
  UserQuery,
} from "./user.validation.js";

/**
 * GET /users/me
 * Get authenticated user's profile.
 */
const getMe: RequestHandler = catchAsync(async (req, res) => {
  const user = await UserService.getMe({
    id: req.user!.id,
  });

  sendResponse(res, {
    statusCode: 200,
    message: "Profile fetched successfully",
    data: user,
  });
});

/**
 * PATCH /users/me
 * Update authenticated user's profile.
 */
const updateMe: RequestHandler = catchAsync(async (req, res) => {
  const user = await UserService.updateMe(
    { id: req.user!.id },
    req.validated!.body as ProfileBody,
  );

  sendResponse(res, {
    statusCode: 200,
    message: "Profile updated successfully",
    data: user,
  });
});

/**
 * GET /users/me/wishlist
 * Get authenticated user's wishlist.
 */
const getWishlist: RequestHandler = catchAsync(async (req, res) => {
  const wishlist = await UserService.getWishlist(req.user!.id);

  sendResponse(res, {
    statusCode: 200,
    message: "Wishlist fetched successfully",
    data: wishlist,
  });
});

/**
 * POST /users/me/wishlist/:id
 * Add a listing to the authenticated user's wishlist.
 */
const addToWishlist: RequestHandler = catchAsync(async (req, res) => {
  const { id } = req.validated!.params as UserParams;

  await UserService.addToWishlist(req.user!.id, id);

  sendResponse(res, {
    statusCode: 200,
    message: "Added to wishlist",
    data: null,
  });
});

/**
 * DELETE /users/me/wishlist/:id
 * Remove a listing from the authenticated user's wishlist.
 */
const removeFromWishlist: RequestHandler = catchAsync(async (req, res) => {
  const { id } = req.validated!.params as UserParams;

  await UserService.removeFromWishlist(req.user!.id, id);

  sendResponse(res, {
    statusCode: 200,
    message: "Removed from wishlist",
    data: null,
  });
});

/**
 * GET /users
 * Admin: List users with filtering and pagination.
 */
const listUsers: RequestHandler = catchAsync(async (req, res) => {
  const result = await UserService.listUsers(req.validated!.query as UserQuery);

  sendResponse(res, {
    statusCode: 200,
    message: "Users fetched successfully",
    data: result.data,
    meta: { ...result.pagination },
  });
});

/**
 * GET /users/:id
 * Admin: Retrieve detailed user information for inspection.
 */
const getUser: RequestHandler = catchAsync(async (req, res) => {
  const { id } = req.validated!.params as UserParams;

  const user = await UserService.getUserDetails(id);

  sendResponse(res, {
    statusCode: 200,
    message: "User details fetched successfully",
    data: user,
  });
});

/**
 * PATCH /users/:id/ban
 * Admin: Ban or unban a user.
 */
const setBan: RequestHandler = catchAsync(async (req, res) => {
  const { id } = req.validated!.params as UserParams;
  const { isBanned } = req.validated!.body as BanBody;

  const user = await UserService.setBan(req.user!.id, id, isBanned);

  sendResponse(res, {
    statusCode: 200,
    message: isBanned ? "User banned" : "User unbanned",
    data: user,
  });
});

/**
 * PATCH /users/:id/seller-status
 * Admin: Approve or reject a seller account.
 */
const setSellerStatus: RequestHandler = catchAsync(async (req, res) => {
  const { id } = req.validated!.params as UserParams;
  const { sellerStatus } = req.validated!.body as SellerStatusBody;

  const user = await UserService.setSellerStatus(
    req.user!.id,
    id,
    sellerStatus,
  );

  sendResponse(res, {
    statusCode: 200,
    message: "Seller status updated",
    data: user,
  });
});

export const UserController = {
  getMe,
  updateMe,
  getWishlist,
  addToWishlist,
  removeFromWishlist,
  listUsers,
  getUser,
  setBan,
  setSellerStatus,
};
