import mongoose from "mongoose";

import {
  LISTING_STATUSES,
  PUBLIC_STATUSES,
  type ListingStatus,
} from "../../constants/listing.js";

import { ERROR_CODES } from "../../constants/errorCodes.js";
import { SELLER_STATUSES, USER_ROLES } from "../../constants/roles.js";
import { AppError } from "../../utils/AppError.js";
import {
  buildPagination,
  searchRegex,
  skipFor,
} from "../../utils/pagination.js";

import { Category } from "../category/category.model.js";
import { notify } from "../notification/notification.service.js";
import { Order } from "../order/order.model.js";
// import { ratingFor } from "../review/review.service.js";
import { User } from "../user/user.model.js";

import { Listing } from "./listing.model.js";
import type {
  CreateListingInput,
  ListingQuery,
  ModerateListingInput,
  UpdateListingInput,
} from "./listing.validation.js";

/**
 * Minimal authenticated viewer information.
 *
 * AuthUser is not exported by your existing auth middleware.
 */
interface ListingViewer {
  id: string;
  role: string;
}

/**
 * Listing sorting configuration.
 */
const SORTS = {
  newest: { createdAt: -1, _id: -1 },
  price_asc: { price: 1, _id: 1 },
  price_desc: { price: -1, _id: -1 },
  popular: { views: -1, _id: -1 },
} as const;

/**
 * Common population configuration.
 */
const POPULATE = [
  {
    path: "categoryId",
    select: "name slug",
  },
  {
    path: "sellerId",
    select: "name businessName profileImage",
  },
];

/**
 * Public listing filter.
 *
 * Excludes:
 * - Deleted listings
 * - Unapproved listings
 * - Banned sellers
 * - Sellers without approved seller status
 */
async function publicFilter() {
  const blockedSellerIds = await User.distinct("_id", {
    $or: [
      { isBanned: true },
      {
        role: USER_ROLES.SELLER,
        sellerStatus: { $ne: SELLER_STATUSES.APPROVED },
      },
    ],
  });

  return {
    isDeleted: false,
    status: { $in: PUBLIC_STATUSES },
    //  status: { $in: [...PUBLIC_STATUSES] },
    sellerId: { $nin: blockedSellerIds },
  };
}

/**
 * Build optional search and filtering conditions.
 */
function buildFilter(query: Partial<ListingQuery>) {
  const conditions: object[] = [];

  if (query.search) {
    const term = searchRegex(query.search);

    conditions.push({
      $or: [{ title: term }, { description: term }],
    });
  }

  if (query.category) {
    conditions.push({
      categoryId: new mongoose.Types.ObjectId(query.category),
    });
  }

  if (query.condition) {
    conditions.push({
      condition: query.condition,
    });
  }

  if (query.location) {
    conditions.push({
      location: searchRegex(query.location),
    });
  }

  if (query.minPrice !== undefined || query.maxPrice !== undefined) {
    const price: {
      $gte?: number;
      $lte?: number;
    } = {};

    if (query.minPrice !== undefined) {
      price.$gte = query.minPrice;
    }

    if (query.maxPrice !== undefined) {
      price.$lte = query.maxPrice;
    }

    conditions.push({ price });
  }

  return conditions;
}

/**
 * Shared listing pagination.
 */
async function run(baseFilter: object, query: ListingQuery) {
  const filter = {
    $and: [baseFilter, ...buildFilter(query)],
  };

  const [listings, total] = await Promise.all([
    Listing.find(filter)
      .sort(SORTS[query.sort])
      .skip(skipFor(query))
      .limit(query.limit)
      .populate(POPULATE)
      .lean(),

    Listing.countDocuments(filter),
  ]);

  return {
    data: listings,
    pagination: buildPagination(query, total),
  };
}

/**
 * Public: Search and browse approved listings.
 */
async function searchPublic(query: ListingQuery) {
  const filter = await publicFilter();

  return run(filter, query);
}

/**
 * Seller: List own listings.
 */
async function listForOwner(sellerId: string, query: ListingQuery) {
  const baseFilter: {
    sellerId: string;
    isDeleted: boolean;
    status?: ListingStatus;
  } = {
    sellerId,
    isDeleted: false,
  };

  if (query.status !== undefined) {
    baseFilter.status = query.status;
  }

  return run(baseFilter, query);
}

/**
 * Admin: List all non-deleted listings.
 */
async function listForAdmin(query: ListingQuery) {
  const baseFilter: {
    isDeleted: boolean;
    status?: ListingStatus;
    sellerId?: string;
  } = {
    isDeleted: false,
  };

  if (query.status !== undefined) {
    baseFilter.status = query.status;
  }

  if (query.sellerId) {
    baseFilter.sellerId = query.sellerId;
  }

  return run(baseFilter, query);
}

/**
 * Public: Get featured listings.
 */
/* async function featured() {
  const blockedSellerIds = await User.distinct("_id", {
    $or: [
      { isBanned: true },
      {
        role: USER_ROLES.SELLER,
        sellerStatus: { $ne: SELLER_STATUSES.APPROVED },
      },
    ],
  });

  return Listing.find({
    isDeleted: false,
    status: { $in: [...PUBLIC_STATUSES] },
    sellerId: { $nin: blockedSellerIds },
    isFeatured: true,
  })
    .sort({ updatedAt: -1, _id: -1 })
    .limit(8)
    .populate(POPULATE)
    .lean();
} */

async function featured() {
  const filter = await publicFilter();

  const query: Record<string, any> = {
    ...filter,
    isFeatured: true,
  };

  return Listing.find(query)
    .sort({ updatedAt: -1, _id: -1 })
    .limit(8)
    .populate(POPULATE)
    .lean();
}

/**
 * Get a single listing.
 *
 * Admin and owner can access their own non-deleted listings
 * regardless of moderation status.
 *
 * Public viewers can only access publicly visible listings.
 */
async function getOne(id: string, viewer?: ListingViewer) {
  const listing = await Listing.findById(id).populate(POPULATE);

  if (!listing || listing.isDeleted) {
    throw new AppError(404, "Listing not found", ERROR_CODES.NOT_FOUND);
  }

  const sellerId = String(
    (listing.sellerId as unknown as { _id: mongoose.Types.ObjectId })._id ??
      listing.sellerId,
  );

  const isAdmin = viewer?.role === USER_ROLES.ADMIN;
  const isOwner = viewer?.id === sellerId;
  const isPrivileged = isAdmin || isOwner;

  if (!isPrivileged) {
    const visibilityFilter = await publicFilter();

    const visible = await Listing.exists({
      _id: id,
      ...visibilityFilter,
    } as any);

    if (!visible) {
      throw new AppError(404, "Listing not found", ERROR_CODES.NOT_FOUND);
    }

    // Increment views atomically without updating updatedAt.
    await Listing.updateOne(
      { _id: id },
      { $inc: { views: 1 } },
      { timestamps: false },
    );

    listing.views += 1;
  }

  // const sellerRating = await ratingFor(sellerId);

  return {
    ...listing.toObject(),
    // sellerRating,
  };
}

/**
 * Verify category exists and is active.
 */
async function assertCategory(categoryId: string): Promise<void> {
  const categoryExists = await Category.exists({
    _id: categoryId,
    isActive: true,
  });

  if (!categoryExists) {
    throw new AppError(400, "Choose a valid active category");
  }
}

/**
 * Seller: Create listing.
 *
 * Route must use authenticate and authorizeApprovedSeller.
 */
// async function create(data: CreateListingInput) {
async function create(sellerId: string, data: CreateListingInput) {
  await assertCategory(data.categoryId);

  return Listing.create({
    ...data,
    sellerId,
    status: LISTING_STATUSES.PENDING,
    isFeatured: false,
    isDeleted: false,
    views: 0,
  });
}

/**
 * Find a listing owned by a seller.
 */
async function findOwned(id: string, sellerId: string) {
  const listing = await Listing.findOne({
    _id: id,
    sellerId,
    isDeleted: false,
  });

  if (!listing) {
    throw new AppError(404, "Listing not found", ERROR_CODES.NOT_FOUND);
  }

  return listing;
}

/**
 * Check whether a listing has an active order.
 */
async function hasActiveOrder(listingId: string): Promise<boolean> {
  return Boolean(
    await Order.exists({
      listingId,
      status: {
        $in: ["confirmed", "shipped"],
      },
    }),
  );
}

/**
 * Seller: Update own listing.
 *
 * Every edit requires admin re-approval.
 */
async function update(id: string, sellerId: string, data: UpdateListingInput) {
  const listing = await findOwned(id, sellerId);

  if (listing.status === LISTING_STATUSES.SOLD) {
    throw new AppError(409, "Sold listings cannot be edited");
  }

  if (await hasActiveOrder(id)) {
    throw new AppError(409, "A listing with an active order cannot be edited");
  }

  if (data.categoryId !== undefined) {
    await assertCategory(data.categoryId);
  }

  // Any seller edit requires fresh admin moderation.
  listing.set({
    ...data,
    status: LISTING_STATUSES.PENDING,
    isFeatured: false,
  });

  return listing.save();
}

/**
 * Seller: Soft-delete own listing.
 *
 * Existing orders and reviews remain intact.
 */
async function removeOwn(id: string, sellerId: string): Promise<void> {
  const listing = await findOwned(id, sellerId);

  if (listing.status === LISTING_STATUSES.SOLD) {
    throw new AppError(409, "Sold listings cannot be deleted");
  }

  if (await hasActiveOrder(id)) {
    throw new AppError(
      409,
      "Complete the active order before deleting this listing",
    );
  }

  listing.isDeleted = true;
  listing.isFeatured = false;

  await listing.save();
}

/**
 * Admin: Soft-delete any listing.
 */
async function removeByAdmin(id: string) {
  const listing = await Listing.findOneAndUpdate(
    {
      _id: id,
      isDeleted: false,
    },
    {
      $set: {
        isDeleted: true,
        isFeatured: false,
      },
    },
    {
      returnDocument: "after",
    },
  );

  if (!listing) {
    throw new AppError(404, "Listing not found", ERROR_CODES.NOT_FOUND);
  }

  await notify(
    listing.sellerId.toString(),
    "Listing removed",
    `"${listing.title}" was removed by an admin.`,
  );

  return listing;
}

/**
 * Admin: Approve or reject a pending listing.
 */
async function moderate(id: string, data: ModerateListingInput) {
  const { status, reason } = data;

  const nextStatus =
    status === "approved" ? LISTING_STATUSES.ACTIVE : LISTING_STATUSES.REJECTED;

  const listing = await Listing.findOneAndUpdate(
    {
      _id: id,
      status: LISTING_STATUSES.PENDING,
      isDeleted: false,
    },
    {
      $set: {
        status: nextStatus,
        isFeatured: false,
      },
    },
    {
      returnDocument: "after",
      runValidators: true,
    },
  );

  if (!listing) {
    throw new AppError(
      409,
      "Only pending listings can be approved or rejected",
    );
  }

  await notify(
    listing.sellerId.toString(),
    `Listing ${status}`,
    `"${listing.title}" was ${status}.${reason ? ` Reason: ${reason}` : ""}`,
    "/dashboard/seller/listings",
  );

  return listing;
}

/**
 * Admin: Feature or unfeature an active listing.
 */
async function setFeatured(id: string, isFeatured: boolean) {
  const listing = await Listing.findOneAndUpdate(
    {
      _id: id,
      isDeleted: false,
      status: {
        $in: PUBLIC_STATUSES,
      },
    },
    {
      $set: {
        isFeatured,
      },
    },
    {
      returnDocument: "after",
      runValidators: true,
    },
  );

  if (!listing) {
    throw new AppError(409, "Only publicly active listings can be featured");
  }

  return listing;
}

/**
 * Listing service exports.
 */
export const ListingService = {
  publicFilter,
  buildFilter,
  searchPublic,
  listForOwner,
  listForAdmin,
  featured,
  getOne,
  create,
  update,
  removeOwn,
  removeByAdmin,
  moderate,
  setFeatured,
};
