import mongoose, { type HydratedDocument } from "mongoose";

import { ERROR_CODES } from "../../constants/errorCodes.js";
import {
  SELLER_STATUSES,
  USER_ROLES,
  type SellerStatus,
} from "../../constants/roles.js";
import { AppError } from "../../utils/AppError.js";
import {
  buildPagination,
  skipFor,
  type PageQuery,
} from "../../utils/pagination.js";

import { notify } from "../notification/notification.service.js";
import { User } from "../user/user.model.js";
import type { ISellerApplication } from "./sellerApplication.interface.js";
import { SellerApplication } from "./sellerApplication.model.js";
import type { ApplyInput } from "./sellerApplication.validation.js";

export interface SellerApplicationQuery extends PageQuery {
  status?: SellerStatus;
}

export type SellerReviewStatus =
  | typeof SELLER_STATUSES.APPROVED
  | typeof SELLER_STATUSES.REJECTED;

interface AuthenticatedUser {
  id: string;
}

const isDuplicateKeyError = (error: unknown): boolean =>
  typeof error === "object" &&
  error !== null &&
  "code" in error &&
  error.code === 11000;

/**
 * Submit a seller application.
 */
const apply = async (
  authenticatedUser: AuthenticatedUser,
  data: ApplyInput,
): Promise<HydratedDocument<ISellerApplication>> => {
  const session = await mongoose.startSession();

  try {
    const application = await session.withTransaction(async () => {
      const user = await User.findById(authenticatedUser.id).session(session);

      if (!user) {
        throw new AppError(
          404,
          "User account not found",
          ERROR_CODES.NOT_FOUND,
        );
      }

      if (user.isBanned) {
        throw new AppError(
          403,
          "Banned accounts cannot submit seller applications",
          ERROR_CODES.AUTH_ACCOUNT_INACTIVE,
        );
      }

      if (user.role === USER_ROLES.ADMIN) {
        throw new AppError(
          403,
          "Administrators cannot submit seller applications",
          ERROR_CODES.FORBIDDEN,
        );
      }

      if (
        user.role === USER_ROLES.SELLER &&
        user.sellerStatus === SELLER_STATUSES.APPROVED
      ) {
        throw new AppError(
          409,
          "You are already an approved seller",
          ERROR_CODES.DUPLICATE_RESOURCE,
        );
      }

      const pendingApplication = await SellerApplication.exists({
        userId: user._id,
        status: SELLER_STATUSES.PENDING,
      }).session(session);

      if (pendingApplication) {
        throw new AppError(
          409,
          "You already have a pending seller application",
          ERROR_CODES.DUPLICATE_RESOURCE,
        );
      }

      const [createdApplication] = await SellerApplication.create(
        [
          {
            ...data,
            userId: user._id,
            status: SELLER_STATUSES.PENDING,
          },
        ],
        { session },
      );

      if (!createdApplication) {
        throw new AppError(500, "Unable to create seller application");
      }

      // Previously rejected sellers can reapply.
      if (user.role === USER_ROLES.SELLER) {
        user.sellerStatus = SELLER_STATUSES.PENDING;
        await user.save({ session });
      }

      return createdApplication;
    });

    if (!application) {
      throw new AppError(500, "Unable to create seller application");
    }

    return application;
  } catch (error) {
    if (isDuplicateKeyError(error)) {
      throw new AppError(
        409,
        "You already have a pending seller application",
        ERROR_CODES.DUPLICATE_RESOURCE,
      );
    }

    throw error;
  } finally {
    await session.endSession();
  }
};

/**
 * Retrieve the latest seller application belonging to a user.
 */
const latestFor = (userId: string) =>
  SellerApplication.findOne({ userId }).sort({ createdAt: -1, _id: -1 }).lean();

/**
 * Retrieve paginated seller applications.
 */
const list = async (query: SellerApplicationQuery) => {
  const { page, limit, status } = query;

  const filter = status ? { status } : {};

  const [applications, total] = await Promise.all([
    SellerApplication.find(filter)
      .populate({
        path: "userId",
        select: "name email profileImage role sellerStatus",
      })
      .populate({
        path: "reviewedBy",
        select: "name email",
      })
      .sort({ createdAt: -1, _id: -1 })
      .skip(skipFor({ page, limit }))
      .limit(limit)
      .lean(),

    SellerApplication.countDocuments(filter),
  ]);

  return {
    data: applications,
    pagination: buildPagination({ page, limit }, total),
  };
};

/**
 * Approve or reject a pending seller application.
 */
const review = async (
  adminId: string,
  applicationId: string,
  status: SellerReviewStatus,
  rejectionReason?: string,
): Promise<HydratedDocument<ISellerApplication>> => {
  const session = await mongoose.startSession();

  try {
    const result = await session.withTransaction(async () => {
      const application = await SellerApplication.findOne({
        _id: applicationId,
        status: SELLER_STATUSES.PENDING,
      }).session(session);

      if (!application) {
        const exists = await SellerApplication.exists({
          _id: applicationId,
        }).session(session);

        if (!exists) {
          throw new AppError(
            404,
            "Seller application not found",
            ERROR_CODES.NOT_FOUND,
          );
        }

        throw new AppError(
          409,
          "Seller application has already been reviewed",
          ERROR_CODES.DUPLICATE_RESOURCE,
        );
      }

      const user = await User.findById(application.userId).session(session);

      if (!user) {
        throw new AppError(
          404,
          "Applicant account not found",
          ERROR_CODES.NOT_FOUND,
        );
      }

      if (user.role === USER_ROLES.ADMIN) {
        throw new AppError(
          409,
          "Administrator accounts cannot become sellers",
          ERROR_CODES.DUPLICATE_RESOURCE,
        );
      }

      application.set({
        status,
        reviewedBy: adminId,
        reviewedAt: new Date(),
        rejectionReason:
          status === SELLER_STATUSES.REJECTED
            ? rejectionReason?.trim() || undefined
            : undefined,
      });

      if (status === SELLER_STATUSES.APPROVED) {
        user.set({
          role: USER_ROLES.SELLER,
          sellerStatus: SELLER_STATUSES.APPROVED,
          businessName: application.businessName,
          businessDescription: application.businessDescription,
        });
      } else if (user.role === USER_ROLES.SELLER) {
        user.sellerStatus = SELLER_STATUSES.REJECTED;
      }

      await application.save({ session });
      await user.save({ session });

      return {
        application,
        userId: user._id,
      };
    });

    if (!result) {
      throw new AppError(500, "Unable to complete seller application review");
    }

    await notify(
      result.userId.toString(),
      `Seller application ${status}`,
      status === SELLER_STATUSES.APPROVED
        ? "Your seller application has been approved. You can now create listings."
        : "Your seller application has been rejected. You can submit a new application.",
      "/dashboard",
    );

    return result.application;
  } finally {
    await session.endSession();
  }
};

export const SellerApplicationService = {
  apply,
  latestFor,
  list,
  review,
};
