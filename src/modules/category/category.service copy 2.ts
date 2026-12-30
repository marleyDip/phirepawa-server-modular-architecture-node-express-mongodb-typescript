import { ERROR_CODES } from "../../constants/errorCodes.js";
import { AppError } from "../../utils/AppError.js";
import {
  buildPagination,
  searchRegex,
  skipFor,
} from "../../utils/pagination.js";
import { Listing } from "../listing/listing.model.js";
import { Category } from "./category.model.js";
import type {
  CreateCategoryInput,
  SearchCategoryQuery,
  UpdateCategoryInput,
} from "./category.validation.js";

/**
 * Get categories with search, filtering, sorting and pagination.
 */
export async function listCategories(
  query: SearchCategoryQuery,
  includeInactive = false,
) {
  const { page, limit, search, isActive, sortBy, sortOrder } = query;

  // Build MongoDB filter.
  const filter: Record<string, unknown> = {};

  if (includeInactive) {
    if (isActive !== undefined) {
      filter.isActive = isActive;
    }
  } else {
    filter.isActive = true;
  }

  // Search category name and slug.
  if (search) {
    const regex = searchRegex(search);

    filter.$or = [{ name: regex }, { slug: regex }];
  }

  const [data, total] = await Promise.all([
    Category.find(filter)
      .sort({
        [sortBy]: sortOrder === "asc" ? 1 : -1,
        _id: 1,
      })
      .skip(skipFor({ page, limit }))
      .limit(limit)
      .lean(),

    Category.countDocuments(filter),
  ]);

  return {
    data,
    pagination: buildPagination({ page, limit }, total),
  };
}

/**
 * Create a category.
 */
export async function createCategory(data: CreateCategoryInput) {
  return Category.create(data);
}

/**
 * Update a category.
 */
export async function updateCategory(id: string, data: UpdateCategoryInput) {
  const category = await Category.findByIdAndUpdate(
    id,
    { $set: data },
    {
      returnDocument: "after",
      runValidators: true,
    },
  );

  if (!category) {
    throw new AppError(404, "Category not found", ERROR_CODES.NOT_FOUND);
  }

  return category;
}

/**
 * Delete a category.
 *
 * Categories containing listings cannot be deleted.
 */
export async function deleteCategory(id: string): Promise<void> {
  const category = await Category.findById(id).select("_id").lean();

  if (!category) {
    throw new AppError(404, "Category not found", ERROR_CODES.NOT_FOUND);
  }

  const hasListings = await Listing.exists({
    categoryId: category._id,
  });

  if (hasListings) {
    throw new AppError(
      409,
      "This category has listings. Deactivate it instead.",
      ERROR_CODES.DUPLICATE_RESOURCE,
    );
  }

  await Category.findByIdAndDelete(category._id);
}
