import { z } from "zod";

import { SELLER_STATUSES, USER_ROLES } from "../../constants/roles.js";
import { httpUrl, pageQuery } from "../../utils/query.js";

/**
 * Shared user field validations.
 */

const nameSchema = z
  .string()
  .trim()
  .min(2, "Name must contain at least 2 characters")
  .max(100, "Name cannot exceed 100 characters");

const profileImageSchema = z.union([httpUrl, z.literal("")]).optional();

const phoneSchema = z
  .string()
  .trim()
  .max(20, "Phone number cannot exceed 20 characters")
  .regex(/^[+()\d\s.-]*$/, "Enter a valid phone number");

const addressSchema = z
  .string()
  .trim()
  .max(300, "Address cannot exceed 300 characters");

const businessNameSchema = z
  .string()
  .trim()
  .min(2, "Business name must contain at least 2 characters")
  .max(150, "Business name cannot exceed 150 characters");

const businessDescriptionSchema = z
  .union([
    z
      .string()
      .trim()
      .min(10, "Business description must contain at least 10 characters")
      .max(2000, "Business description cannot exceed 2000 characters"),
    z.literal(""),
  ])
  .optional();

/**
 * Update authenticated user's profile.
 *
 * Role, sellerStatus, and isBanned cannot be changed here.
 */
export const profileBody = z
  .strictObject({
    name: nameSchema.optional(),
    profileImage: profileImageSchema,
    phone: phoneSchema.optional(),
    address: addressSchema.optional(),
    businessName: businessNameSchema.optional(),
    businessDescription: businessDescriptionSchema,
  })
  .refine((data) => Object.keys(data).length > 0, {
    message: "At least one profile field must be provided",
  });

/**
 * Admin: Search, filter, sort, and paginate users.
 */
export const userQuery = pageQuery.extend({
  role: z
    .enum([USER_ROLES.ADMIN, USER_ROLES.USER, USER_ROLES.SELLER])
    .optional(),

  sellerStatus: z
    .enum([
      SELLER_STATUSES.PENDING,
      SELLER_STATUSES.APPROVED,
      SELLER_STATUSES.REJECTED,
    ])
    .optional(),

  isBanned: z
    .enum(["true", "false"])
    .transform((value) => value === "true")
    .optional(),

  search: z
    .string()
    .trim()
    .min(1, "Search cannot be empty")
    .max(100, "Search query cannot exceed 100 characters")
    .optional(),

  sortBy: z
    .enum(["name", "email", "createdAt", "updatedAt"])
    .default("createdAt"),

  sortOrder: z.enum(["asc", "desc"]).default("desc"),
});

/**
 * Admin: Ban or unban a user.
 */
export const banBody = z.strictObject({
  isBanned: z.boolean({
    error: "Ban status must be a boolean",
  }),
});

/**
 * Admin: Approve or reject a seller application.
 */
export const sellerStatusBody = z.strictObject({
  sellerStatus: z.enum([SELLER_STATUSES.APPROVED, SELLER_STATUSES.REJECTED], {
    error: "Seller status must be approved or rejected",
  }),
});

/**
 * MongoDB user ID parameter.
 */
export const userParams = z.strictObject({
  id: z.string().regex(/^[0-9a-fA-F]{24}$/, "Invalid user ID"),
});

/**
 * Submit a seller application.
 */
export const sellerApplicationBody = z.strictObject({
  businessName: businessNameSchema,
  businessDescription: businessDescriptionSchema,
});

/**
 * Inferred TypeScript types.
 */
export type ProfileBody = z.infer<typeof profileBody>;
export type UserQuery = z.infer<typeof userQuery>;
export type BanBody = z.infer<typeof banBody>;
export type SellerStatusBody = z.infer<typeof sellerStatusBody>;
export type SellerApplicationBody = z.infer<typeof sellerApplicationBody>;
export type UserParams = z.infer<typeof userParams>;
