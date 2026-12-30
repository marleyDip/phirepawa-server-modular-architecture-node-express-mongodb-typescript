import { AppError } from "../../utils/AppError.js";
// import { Listing } from "../listing/listing.model.js";
import { Category } from "./category.model.js";
import type {
  CreateCategoryInput,
  SearchCategoryQuery,
  UpdateCategoryInput,
} from "./category.validation.js";

// Escape special regex characters to prevent unintended regex patterns.
const escapeRegex = (value: string) =>
  value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

// Handle MongoDB duplicate key errors.
const handleDuplicateKey = (error: unknown): never => {
  if (
    typeof error === "object" &&
    error !== null &&
    "code" in error &&
    error.code === 11000
  ) {
    throw new AppError(
      409,
      "A category with this name or slug already exists.",
    );
  }

  throw error;
};

// List categories with search, filtering, sorting and pagination.
export async function listCategories(
  query: SearchCategoryQuery,
  includeInactive = false,
) {
  const { search, isActive, page, limit, sortBy, sortOrder } = query;

  const filter: Record<string, unknown> = {};

  // Public users only see active categories.
  if (includeInactive) {
    if (isActive !== undefined) {
      filter.isActive = isActive;
    }
  } else {
    filter.isActive = true;
  }

  // Search by category name or slug.
  if (search) {
    const searchRegex = new RegExp(escapeRegex(search), "i");

    filter.$or = [{ name: searchRegex }, { slug: searchRegex }];
  }

  const skip = (page - 1) * limit;

  const [data, total] = await Promise.all([
    Category.find(filter)
      .sort({ [sortBy]: sortOrder === "asc" ? 1 : -1 })
      .skip(skip)
      .limit(limit)
      .lean(),

    Category.countDocuments(filter),
  ]);

  return {
    data,
    pagination: {
      total,
      page,
      limit,
      totalPages: Math.ceil(total / limit),
      hasNextPage: page * limit < total,
      hasPrevPage: page > 1,
    },
  };
}

// Create category.
export async function createCategory(data: CreateCategoryInput) {
  try {
    return await Category.create(data);
  } catch (error) {
    return handleDuplicateKey(error);
  }
}

// Update category.
export async function updateCategory(id: string, data: UpdateCategoryInput) {
  try {
    const category = await Category.findByIdAndUpdate(
      id,
      { $set: data },
      {
        returnDocument: "after",
        runValidators: true,
      },
    );

    if (!category) {
      throw new AppError(404, "Category not found");
    }

    return category;
  } catch (error) {
    return handleDuplicateKey(error);
  }
}

// Delete category.
export async function deleteCategory(id: string) {
  const category = await Category.findById(id);

  if (!category) {
    throw new AppError(404, "Category not found");
  }

  /* const hasListings = await Listing.exists({
    categoryId: category._id,
  });

  if (hasListings) {
    throw new AppError(
      409,
      "This category has listings. Deactivate it instead.",
    );
  } */

  await category.deleteOne();
}
