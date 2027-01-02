import mongoose from "mongoose";

import { ERROR_CODES } from "../../constants/errorCodes.js";
import { SELLER_STATUSES, USER_ROLES } from "../../constants/roles.js";
import { AppError } from "../../utils/AppError.js";
import { buildPagination, skipFor } from "../../utils/pagination.js";

import { PUBLIC_STATUSES } from "../../constants/listing.js";
import { Listing } from "../listing/listing.model.js";
import { notify } from "../notification/notification.service.js";
import { Order } from "../order/order.model.js";
import { SellerApplication } from "../sellerApplication/sellerApplication.model.js";
import { User } from "./user.model.js";
import type { ProfileBody, UserQuery } from "./user.validation.js";

/**
 * Authenticated user information required by this service.
 */
interface AuthUser {
  id: string;
}

/**
 * Escape special regex characters.
 *
 * User input is treated as literal search text.
 */
const contains = (text: string): RegExp => {
  const escapedText = text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

  return new RegExp(escapedText, "i");
};

/**
 * Find a user by ID.
 */
const findUser = async (id: string) => {
  const user = await User.findById(id);

  if (!user) {
    throw new AppError(404, "User not found", ERROR_CODES.NOT_FOUND);
  }

  return user;
};

/**
 * Get authenticated user's profile.
 */
const getMe = async (auth: AuthUser) => {
  return findUser(auth.id);
};

/**
 * Update authenticated user's profile.
 *
 * Business information can only be updated by an approved seller.
 * Role, sellerStatus, and isBanned are never updated here.
 */
const updateMe = async (auth: AuthUser, data: ProfileBody) => {
  const user = await findUser(auth.id);

  const { businessName, businessDescription, ...personalInformation } = data;

  // Update personal profile information.
  user.set(personalInformation);

  // Only approved sellers can update business information.
  const hasBusinessChanges =
    businessName !== undefined || businessDescription !== undefined;

  if (hasBusinessChanges) {
    const isApprovedSeller =
      user.role === USER_ROLES.SELLER &&
      user.sellerStatus === SELLER_STATUSES.APPROVED;

    if (!isApprovedSeller) {
      throw new AppError(
        403,
        "Only approved sellers can update business information",
        ERROR_CODES.FORBIDDEN,
      );
    }

    if (businessName !== undefined) {
      user.businessName = businessName;
    }

    if (businessDescription !== undefined) {
      user.businessDescription = businessDescription;
    }
  }

  await user.save();

  return user;
};

/**
 * Admin: List users with search, filtering, sorting, and pagination.
 */
const listUsers = async (query: UserQuery) => {
  const {
    page,
    limit,
    role,
    sellerStatus,
    isBanned,
    search,
    sortBy,
    sortOrder,
  } = query;

  // Let TypeScript infer the MongoDB filter type.
  const filter = {
    ...(role !== undefined && { role }),
    ...(sellerStatus !== undefined && { sellerStatus }),
    ...(isBanned !== undefined && { isBanned }),
    ...(search && {
      $or: [{ name: contains(search) }, { email: contains(search) }],
    }),
  };

  const sortDirection = sortOrder === "asc" ? 1 : -1;

  const [users, total] = await Promise.all([
    User.find(filter)
      .select("-__v")
      .sort({ [sortBy]: sortDirection })
      .skip(skipFor({ page, limit }))
      .limit(limit)
      .lean(),

    User.countDocuments(filter),
  ]);

  return {
    data: users,
    pagination: buildPagination({ page, limit }, total),
  };
};

/**
 * Retrieve detailed user information for admin inspection.
 */
const getUserDetails = async (id: string) => {
  const user = await findUser(id);

  const [orders, sales, listings] = await Promise.all([
    Order.find({ buyerId: id }).sort({ createdAt: -1 }).limit(50).lean(),

    Order.find({
      sellerId: id,
      paymentStatus: { $in: ["paid", "refunded"] },
    })
      .sort({ createdAt: -1 })
      .limit(50)
      .lean(),

    Listing.find({
      sellerId: id,
      isDeleted: false,
    })
      .sort({ createdAt: -1 })
      .limit(50)
      .lean(),
  ]);

  return {
    user,
    orders,
    sales,
    listings,
  };
};

/**
 * Ban or unban a user.
 *
 * Administrators cannot ban themselves or other administrators.
 */
const setBan = async (adminId: string, id: string, isBanned: boolean) => {
  if (adminId === id) {
    throw new AppError(400, "You cannot ban yourself");
  }

  const user = await findUser(id);

  if (user.role === USER_ROLES.ADMIN) {
    throw new AppError(400, "Administrators cannot be banned");
  }

  user.isBanned = isBanned;

  await user.save();

  return user;
};

/**
 * Approve or reject a seller account.
 *
 * Approval promotes a normal user to seller.
 * Rejection preserves the user role for normal applicants.
 * Previously approved sellers retain their seller role but
 * lose approved seller privileges when rejected.
 *
 * Updates the user and pending seller applications transactionally.
 */
const setSellerStatus = async (
  adminId: string,
  id: string,
  status: typeof SELLER_STATUSES.APPROVED | typeof SELLER_STATUSES.REJECTED,
) => {
  const session = await mongoose.startSession();

  try {
    const result = await session.withTransaction(async () => {
      const user = await User.findById(id).session(session);

      if (!user) {
        throw new AppError(404, "User not found");
      }

      if (user.role === USER_ROLES.ADMIN) {
        throw new AppError(400, "An administrator cannot be a seller");
      }

      const pendingApplication = await SellerApplication.exists({
        userId: user._id,
        status: SELLER_STATUSES.PENDING,
      }).session(session);

      if (
        status === SELLER_STATUSES.REJECTED &&
        user.role !== USER_ROLES.SELLER &&
        !pendingApplication
      ) {
        throw new AppError(400, "This user has no pending seller application");
      }

      if (status === SELLER_STATUSES.APPROVED) {
        user.role = USER_ROLES.SELLER;
        user.sellerStatus = SELLER_STATUSES.APPROVED;
      } else if (user.role === USER_ROLES.SELLER) {
        user.sellerStatus = SELLER_STATUSES.REJECTED;
      }

      await user.save({ session });

      // Keep pending application records consistent with the decision.
      await SellerApplication.updateMany(
        {
          userId: user._id,
          status: SELLER_STATUSES.PENDING,
        },
        {
          $set: {
            status,
            reviewedBy: adminId,
            reviewedAt: new Date(),
          },
        },
        { session },
      );

      return user;
    });

    if (!result) {
      throw new AppError(500, "Unable to update seller status");
    }

    // Notify after the transaction has committed.
    await notify(
      result._id.toString(),
      `Seller account ${status}`,
      status === SELLER_STATUSES.APPROVED
        ? "Your seller application has been approved. You can now create listings."
        : "Your seller application has been rejected.",
      "/dashboard",
    );

    return result;
  } finally {
    await session.endSession();
  }
};

/**
 * Retrieve the authenticated user's wishlist.
 *
 * Only existing, non-deleted, publicly visible listings are returned.
 */
const getWishlist = async (userId: string) => {
  const user = await User.findById(userId)
    .populate({
      path: "wishlist",
      match: {
        isDeleted: false,
        status: { $in: PUBLIC_STATUSES },
      },
    })
    .lean();

  return user?.wishlist ?? [];
};

/**
 * Add a publicly visible listing to the user's wishlist.
 */
const addToWishlist = async (
  userId: string,
  listingId: string,
): Promise<void> => {
  const exists = await Listing.exists({
    _id: listingId,
    isDeleted: false,
    status: { $in: PUBLIC_STATUSES },
  });

  if (!exists) {
    throw new AppError(404, "Listing not found");
  }

  await User.updateOne({ _id: userId }, { $addToSet: { wishlist: listingId } });
};

/**
 * Remove a listing from the user's wishlist.
 */
const removeFromWishlist = async (
  userId: string,
  listingId: string,
): Promise<void> => {
  await User.updateOne({ _id: userId }, { $pull: { wishlist: listingId } });
};

export const UserService = {
  getMe,
  updateMe,
  listUsers,
  getUserDetails,
  setBan,
  setSellerStatus,
  getWishlist,
  addToWishlist,
  removeFromWishlist,
};
