import type { NextFunction, Request, RequestHandler, Response } from "express";

import { ERROR_CODES } from "../constants/errorCodes.js";
import type { UserRole } from "../constants/roles.js";
import { AppError } from "../utils/AppError.js";

type AuthenticatedRequest = Request & {
  user?: {
    role: UserRole;
    sellerStatus?: string;
  };
};

/**
 * Restricts access to explicitly permitted user roles.
 */
export const authorizeRoles = (...allowedRoles: UserRole[]): RequestHandler => {
  return (req: Request, _res: Response, next: NextFunction): void => {
    const authenticatedReq = req as AuthenticatedRequest;

    if (!authenticatedReq.user) {
      next(
        new AppError(
          401,
          "Authentication required",
          ERROR_CODES.AUTH_UNAUTHORIZED,
        ),
      );
      return;
    }

    if (!allowedRoles.includes(authenticatedReq.user.role)) {
      next(
        new AppError(
          403,
          "You do not have permission to access this resource",
          ERROR_CODES.FORBIDDEN,
        ),
      );

      return;
    }

    next();
  };
};

/**
 * Allows only approved sellers to access seller business operations.
 */
export const authorizeApprovedSeller: RequestHandler = (req, _res, next) => {
  const authenticatedReq = req as AuthenticatedRequest;

  if (!authenticatedReq.user) {
    next(
      new AppError(
        401,
        "Authentication required",
        ERROR_CODES.AUTH_UNAUTHORIZED,
      ),
    );

    return;
  }

  if (authenticatedReq.user.role !== "seller") {
    next(new AppError(403, "Seller access required", ERROR_CODES.FORBIDDEN));
    return;
  }

  if (authenticatedReq.user.sellerStatus !== "approved") {
    next(
      new AppError(
        403,
        "Your seller account has not been approved",
        ERROR_CODES.FORBIDDEN,
      ),
    );

    return;
  }

  next();
};
