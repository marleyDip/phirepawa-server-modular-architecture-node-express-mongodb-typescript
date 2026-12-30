import { z } from "zod";

import { SELLER_STATUSES } from "../../constants/roles.js";
import { httpUrl, pageQuery } from "../../utils/query.js";

/**
 * Shared seller application field validations.
 */

const businessNameSchema = z
  .string()
  .trim()
  .min(2, "Business name must contain at least 2 characters")
  .max(150, "Business name cannot exceed 150 characters");

const businessDescriptionSchema = z
  .string()
  .trim()
  .min(10, "Business description must contain at least 10 characters")
  .max(2000, "Business description cannot exceed 2000 characters");

const verificationDocumentSchema = httpUrl;

/**
 * User: Submit a seller application.
 *
 * The verification document should point to a private,
 * securely stored document rather than a publicly accessible URL.
 */
export const applyBody = z.strictObject({
  businessName: businessNameSchema,
  businessDescription: businessDescriptionSchema,
  verificationDocument: verificationDocumentSchema,
});

/**
 * Admin: List and filter seller applications.
 */
export const listQuery = pageQuery.extend({
  status: z
    .enum([
      SELLER_STATUSES.PENDING,
      SELLER_STATUSES.APPROVED,
      SELLER_STATUSES.REJECTED,
    ])
    .optional(),

  sortOrder: z.enum(["asc", "desc"]).default("desc"),
});

/**
 * Admin: Review a seller application.
 *
 * A rejection reason is optional for approval but required for rejection.
 */
export const reviewBody = z
  .strictObject({
    status: z.enum([SELLER_STATUSES.APPROVED, SELLER_STATUSES.REJECTED], {
      error: "Status must be approved or rejected",
    }),

    rejectionReason: z
      .string()
      .trim()
      .min(10, "Rejection reason must contain at least 10 characters")
      .max(1000, "Rejection reason cannot exceed 1000 characters")
      .optional(),
  })
  .superRefine((data, ctx) => {
    if (data.status === SELLER_STATUSES.REJECTED && !data.rejectionReason) {
      ctx.addIssue({
        code: "custom",
        path: ["rejectionReason"],
        message: "A rejection reason is required when rejecting an application",
      });
    }

    if (data.status === SELLER_STATUSES.APPROVED && data.rejectionReason) {
      ctx.addIssue({
        code: "custom",
        path: ["rejectionReason"],
        message:
          "A rejection reason cannot be provided when approving an application",
      });
    }
  });

/**
 * MongoDB seller application ID parameter.
 */
export const sellerApplicationParams = z.strictObject({
  id: z.string().regex(/^[0-9a-fA-F]{24}$/, "Invalid seller application ID"),
});

/**
 * Inferred TypeScript types.
 */
export type ApplyInput = z.infer<typeof applyBody>;
export type ListQuery = z.infer<typeof listQuery>;
export type ReviewInput = z.infer<typeof reviewBody>;
export type SellerApplicationParams = z.infer<typeof sellerApplicationParams>;
