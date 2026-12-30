import type { NextFunction, Request, Response } from "express";
import assert from "node:assert/strict";
import test from "node:test";

import { USER_ROLES, type UserRole } from "../constants/roles.js";
import { AppError } from "../utils/AppError.js";
import { authorizeRoles } from "./authorizeRoles.js";

interface MiddlewareResult {
  nextCalled: boolean;
  error: unknown;
}

const invoke = (
  userRole: UserRole | undefined,
  ...allowedRoles: UserRole[]
): MiddlewareResult => {
  let nextCalled = false;
  let capturedError: unknown;

  const req = {
    user: userRole
      ? {
          id: "test-user-id",
          name: "Test User",
          email: "test@example.com",
          phone: null,
          profileImage: null,
          role: userRole,
          sellerStatus: null,
          isBanned: false,
        }
      : undefined,
  } as unknown as Request;

  const res = {} as Response;

  const next = ((error?: unknown) => {
    nextCalled = true;
    capturedError = error;
  }) as NextFunction;

  authorizeRoles(...allowedRoles)(req, res, next);

  return {
    nextCalled,
    error: capturedError,
  };
};

test("authorizeRoles allows an Admin", () => {
  const result = invoke(USER_ROLES.ADMIN, USER_ROLES.ADMIN);

  assert.equal(result.nextCalled, true);
  assert.equal(result.error, undefined);
});

test("authorizeRoles allows an authorized User", () => {
  const result = invoke(USER_ROLES.USER, USER_ROLES.USER);

  assert.equal(result.nextCalled, true);
  assert.equal(result.error, undefined);
});

test("authorizeRoles allows an authorized Seller", () => {
  const result = invoke(USER_ROLES.SELLER, USER_ROLES.SELLER);

  assert.equal(result.nextCalled, true);
  assert.equal(result.error, undefined);
});

test("authorizeRoles allows multiple permitted roles", () => {
  const result = invoke(USER_ROLES.SELLER, USER_ROLES.ADMIN, USER_ROLES.SELLER);

  assert.equal(result.nextCalled, true);
  assert.equal(result.error, undefined);
});

test("authorizeRoles rejects a User without permission with 403", () => {
  const result = invoke(USER_ROLES.USER, USER_ROLES.ADMIN);

  assert.equal(result.nextCalled, true);
  assert.ok(result.error instanceof AppError);
  assert.equal(result.error.statusCode, 403);
});

test("authorizeRoles rejects a Seller without permission with 403", () => {
  const result = invoke(USER_ROLES.SELLER, USER_ROLES.ADMIN);

  assert.equal(result.nextCalled, true);
  assert.ok(result.error instanceof AppError);
  assert.equal(result.error.statusCode, 403);
});

test("authorizeRoles rejects an unauthenticated request with 401", () => {
  const result = invoke(undefined, USER_ROLES.ADMIN);

  assert.equal(result.nextCalled, true);
  assert.ok(result.error instanceof AppError);
  assert.equal(result.error.statusCode, 401);
});
