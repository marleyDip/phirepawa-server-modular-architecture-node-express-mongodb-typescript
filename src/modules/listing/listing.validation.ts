import { z } from "zod";

import { CONDITIONS, LISTING_STATUSES } from "../../constants/listing.js";
import { httpUrl, pageQuery } from "../../utils/query.js";

/**
 * Reusable MongoDB ObjectId validation.
 */
export const objectId = z
  .string()
  .regex(/^[0-9a-fA-F]{24}$/, "Invalid MongoDB ID");

/**
 * Shared listing field validations.
 */

const titleSchema = z
  .string()
  .trim()
  .min(3, "Title must contain at least 3 characters")
  .max(150, "Title cannot exceed 150 characters");

const descriptionSchema = z
  .string()
  .trim()
  .min(20, "Description must contain at least 20 characters")
  .max(5000, "Description cannot exceed 5000 characters");

const imagesSchema = z
  .array(httpUrl)
  .min(1, "Add at least one listing image")
  .max(10, "A listing cannot contain more than 10 images")
  .refine(
    (images) => new Set(images).size === images.length,
    "Duplicate listing images are not allowed",
  );

const priceSchema = z
  .number()
  .finite("Price must be a valid number")
  .min(1, "Price must be at least 1")
  .max(100_000_000, "Price cannot exceed 100,000,000");

const categoryIdSchema = objectId;

const conditionSchema = z.enum(Object.values(CONDITIONS), {
  error: "Select a valid product condition",
});

const locationSchema = z
  .string()
  .trim()
  .min(2, "Location must contain at least 2 characters")
  .max(200, "Location cannot exceed 200 characters");

/**
 * Seller: Create a new listing.
 *
 * sellerId, status, isFeatured, isDeleted, and views
 * are controlled by the server.
 */
export const createListingBody = z.strictObject({
  title: titleSchema,
  description: descriptionSchema,
  images: imagesSchema,
  price: priceSchema,
  categoryId: categoryIdSchema,
  condition: conditionSchema,
  location: locationSchema,
});

/**
 * Seller: Update an existing listing.
 *
 * At least one editable field must be provided.
 */
export const updateListingBody = createListingBody
  .partial()
  .refine((data) => Object.keys(data).length > 0, {
    message: "At least one listing field must be provided",
  });

/**
 * Shared listing search and filter query.
 */
export const listingQuery = pageQuery
  .extend({
    category: objectId.optional(),

    condition: conditionSchema.optional(),

    search: z
      .string()
      .trim()
      .min(1, "Search cannot be empty")
      .max(100, "Search query cannot exceed 100 characters")
      .optional(),

    location: z
      .string()
      .trim()
      .min(1, "Location cannot be empty")
      .max(200, "Location cannot exceed 200 characters")
      .optional(),

    minPrice: z.coerce
      .number()
      .min(0, "Minimum price cannot be negative")
      .max(100_000_000, "Minimum price is too high")
      .optional(),

    maxPrice: z.coerce
      .number()
      .min(0, "Maximum price cannot be negative")
      .max(100_000_000, "Maximum price is too high")
      .optional(),

    sort: z
      .enum(["newest", "price_asc", "price_desc", "popular"])
      .default("newest"),

    /**
     * Admin and authorized owner views only.
     * Public controllers must not blindly apply this parameter.
     */
    status: z.enum(Object.values(LISTING_STATUSES)).optional(),

    sellerId: objectId.optional(),
  })
  .refine(
    (data) =>
      data.minPrice === undefined ||
      data.maxPrice === undefined ||
      data.minPrice <= data.maxPrice,
    {
      path: ["maxPrice"],
      message: "Maximum price must be greater than or equal to minimum price",
    },
  );

/**
 * Admin: Approve or reject a listing.
 */
export const moderateBody = z
  .strictObject({
    status: z.enum(["approved", "rejected"], {
      error: "Status must be approved or rejected",
    }),

    reason: z
      .string()
      .trim()
      .min(10, "Reason must contain at least 10 characters")
      .max(300, "Reason cannot exceed 300 characters")
      .optional(),
  })
  .superRefine((data, ctx) => {
    if (data.status === "rejected" && !data.reason) {
      ctx.addIssue({
        code: "custom",
        path: ["reason"],
        message: "A rejection reason is required",
      });
    }

    if (data.status === "approved" && data.reason !== undefined) {
      ctx.addIssue({
        code: "custom",
        path: ["reason"],
        message: "A rejection reason cannot be provided when approving",
      });
    }
  });

/**
 * Admin: Feature or unfeature a listing.
 */
export const featureBody = z.strictObject({
  isFeatured: z.boolean({
    error: "Featured status must be a boolean",
  }),
});

/**
 * Listing ID route parameter.
 */
export const listingParams = z.strictObject({
  id: objectId,
});

/**
 * Inferred TypeScript types.
 */
export type CreateListingInput = z.infer<typeof createListingBody>;
export type UpdateListingInput = z.infer<typeof updateListingBody>;
export type ListingQuery = z.infer<typeof listingQuery>;
export type ModerateListingInput = z.infer<typeof moderateBody>;
export type FeatureListingInput = z.infer<typeof featureBody>;
export type ListingParams = z.infer<typeof listingParams>;
