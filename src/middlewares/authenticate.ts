import type { NextFunction, Request, Response } from "express";
import mongoose from "mongoose";
import env from "../config/env.js";
import { ERROR_CODES } from "../constants/errorCodes.js";
import { User } from "../modules/user/user.model.js";
import { AppError } from "../utils/AppError.js";

/* declare global {
  namespace Express {
    interface Request {
      user: {
        id: string;
        name: string;
        email: string;
        phone: string | null;
        profileImage: string | null;
        role: string;
        sellerStatus: string | null;
        isBanned: boolean;
      };
    }
  }
} */

type JoseModule = typeof import("jose", {
  with: { "resolution-mode": "import" },
});

type RemoteJwksFn = ReturnType<JoseModule["createRemoteJWKSet"]>;

let joseModulePromise: Promise<JoseModule> | null = null;
let cachedJwks: RemoteJwksFn | null = null;

const getJoseAndJwks = async (): Promise<{
  jwtVerify: JoseModule["jwtVerify"];
  jwks: RemoteJwksFn;
}> => {
  if (!joseModulePromise) {
    joseModulePromise = import("jose");
  }

  const jose = await joseModulePromise;

  if (!cachedJwks) {
    cachedJwks = jose.createRemoteJWKSet(new URL(env.BETTER_AUTH_JWKS_URL));
  }

  return {
    jwtVerify: jose.jwtVerify,
    jwks: cachedJwks,
  };
};

const extractBearerJwt = (req: Request): string | null => {
  const authHeader = req.header("authorization");

  if (!authHeader || !/^Bearer\s+/i.test(authHeader)) {
    return null;
  }

  const token = authHeader.replace(/^Bearer\s+/i, "").trim();

  return token.length > 0 ? token : null;
};

/**
 * Verifies Better Auth JWT and loads the current user.
 * Banned users cannot access protected resources.
 */
export const authenticate = async (
  req: Request,
  _res: Response,
  next: NextFunction,
): Promise<void> => {
  try {
    const token = extractBearerJwt(req);

    if (!token) {
      throw new AppError(
        401,
        "Authentication required",
        ERROR_CODES.AUTH_UNAUTHORIZED,
      );
    }

    let userId: string | undefined;

    try {
      const { jwtVerify, jwks } = await getJoseAndJwks();

      const { payload } = await jwtVerify(token, jwks, {
        issuer: env.BETTER_AUTH_URL,
        audience: env.BETTER_AUTH_URL,
      });

      userId = typeof payload.sub === "string" ? payload.sub : undefined;
    } catch {
      throw new AppError(
        401,
        "Invalid or expired JWT token",
        ERROR_CODES.AUTH_UNAUTHORIZED,
      );
    }

    if (!userId) {
      throw new AppError(
        401,
        "Invalid JWT subject",
        ERROR_CODES.AUTH_UNAUTHORIZED,
      );
    }

    const user = await User.findById(userId);

    if (!user) {
      throw new AppError(
        401,
        "Authenticated user not found",
        ERROR_CODES.AUTH_UNAUTHORIZED,
      );
    }

    if (user.isBanned) {
      const db = mongoose.connection.db;

      if (db) {
        await db.collection("sessions").deleteMany({
          userId: {
            $in: [user._id, user._id.toString()],
          },
        });
      }

      throw new AppError(
        403,
        "Your account has been banned",
        ERROR_CODES.AUTH_ACCOUNT_INACTIVE,
      );
    }

    req.user = {
      id: user._id.toString(),
      name: user.name,
      email: user.email,
      phone: user.phone || null,
      profileImage: user.profileImage || null,
      role: user.role,
      sellerStatus: user.sellerStatus ?? null,
      isBanned: user.isBanned,
    };

    next();
  } catch (error) {
    next(error);
  }
};
