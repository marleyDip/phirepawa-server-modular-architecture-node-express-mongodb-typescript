import { z } from "zod";
import { httpUrl } from "../../utils/query.js";

const categoryFields = {
  name: z
    .string({
      error: "Category name is required",
    })
    .trim()
    .min(2, "Category name must be at least 2 characters")
    .max(100, "Category name cannot exceed 100 characters"),

  slug: z
    .string()
    .trim()
    .min(2, "Slug must be at least 2 characters")
    .max(120, "Slug cannot exceed 120 characters")
    .regex(
      /^[a-z0-9]+(?:-[a-z0-9]+)*$/,
      "Slug must contain lowercase letters, numbers, and hyphens only",
    ),

  description: z
    .string()
    .trim()
    .max(500, "Description cannot exceed 500 characters"),

  image: httpUrl,

  // image: httpUrl.optional().default(""),

  isActive: z.boolean({
    error: "isActive must be a boolean",
  }),

  displayOrder: z
    .number({
      error: "Display order must be a number",
    })
    .int("Display order must be an integer")
    .min(0, "Display order cannot be negative"),
};

// Create category
// export const createCategorySchema = z.object().strict();
export const createCategoryBody = z.strictObject({
  name: categoryFields.name,
  slug: categoryFields.slug,
  description: categoryFields.description.optional().default(""),
  image: categoryFields.image.optional().default(""),
  isActive: categoryFields.isActive.optional().default(true),
  displayOrder: categoryFields.displayOrder.optional().default(0),
});

// Update category
export const updateCategoryBody = z
  .strictObject({
    name: categoryFields.name.optional(),
    slug: categoryFields.slug.optional(),
    description: categoryFields.description.optional(),
    image: categoryFields.image.optional(),
    isActive: categoryFields.isActive.optional(),
    displayOrder: categoryFields.displayOrder.optional(),
  })
  .refine((data) => Object.keys(data).length > 0, {
    message: "At least one field is required for update",
  });

export const searchCategoryQuery = z.strictObject({
  search: z.string().trim().min(1).max(100).optional(),

  isActive: z
    .enum(["true", "false"])
    .optional()
    .transform((value) => (value === undefined ? undefined : value === "true")),

  page: z.coerce.number().int().min(1).default(1),

  limit: z.coerce.number().int().min(1).max(100).default(10),

  sortBy: z
    .enum(["name", "displayOrder", "createdAt", "updatedAt"])
    .default("displayOrder"),

  sortOrder: z.enum(["asc", "desc"]).default("asc"),
});

export type SearchCategoryQuery = z.infer<typeof searchCategoryQuery>;

export type CreateCategoryInput = z.infer<typeof createCategoryBody>;

export type UpdateCategoryInput = z.infer<typeof updateCategoryBody>;
