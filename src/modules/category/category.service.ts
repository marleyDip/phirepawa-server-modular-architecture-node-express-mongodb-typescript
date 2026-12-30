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

const escapeRegex = (value: string): string =>
  value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

/**
 * Get categories with search, filtering, sorting and pagination.
 */
async function listCategories(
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

/* Query parameters
Parameter	 Example	       Description
page	     1	             Current page
limit	     10	             Items per page
search	   electronics	   Search category name or slug
sortBy	   displayOrder	   Sort field
sortOrder	 asc	           Ascending or descending

isActive	 true	           Filter active/inactive categories (admin)

GET /api/categories?page=1&limit=10
GET /api/categories?search=mobile
GET /api/categories?sortBy=name&sortOrder=asc
GET /api/categories/admin?isActive=false
GET /api/categories/admin?search=electronics&isActive=true&page=1&limit=5

*/

/**
 * Create a category.
 */
const createCategory = async (data: CreateCategoryInput) => {
  const existingCategory = await Category.findOne({
    $or: [
      {
        name: {
          $regex: `^${escapeRegex(data.name)}$`,
          $options: "i",
        },
      },
      { slug: data.slug },
      { displayOrder: data.displayOrder },
    ],
  });

  if (existingCategory) {
    let message =
      "A category with this name, slug, or display order already exists";

    if (
      existingCategory.name.toLowerCase() === data.name.trim().toLowerCase()
    ) {
      message = `A category with this name ${data.name} already exists`;
    } else if (existingCategory.slug === data.slug) {
      message = `A category with this slug ${data.slug} already exists`;
    } else if (existingCategory.displayOrder === data.displayOrder) {
      message = `Display order ${data.displayOrder} is already assigned to another category`;
    }

    throw new AppError(409, message, ERROR_CODES.DUPLICATE_RESOURCE);
  }

  return Category.create(data);
};

/* const createCategory = async (data: CreateCategoryInput) => {
  const existingCategory = await Category.findOne({
    $or: [
      { name: { $regex: `^${escapeRegex(data.name)}$`, $options: "i" } },
      { slug: data.slug },
    ],
  });

  if (existingCategory) {
    throw new AppError(
      409,
      "A category with this name or slug already exists",
      ERROR_CODES.DUPLICATE_RESOURCE,
    );
  }

  return Category.create(data);
}; */

// const createCategory = async (data: CreateCategoryInput) => {
//   return Category.create(data);
// };

/**
 * Update a category.
 */
/**
 * Update a category.
 * Automatically generates a slug when the category name changes.
 */
async function updateCategory(id: string, data: UpdateCategoryInput) {
  const category = await Category.findById(id);

  if (!category) {
    throw new AppError(404, "Category not found", ERROR_CODES.NOT_FOUND);
  }

  const updateData = { ...data };

  // Generate slug and check duplicate name.
  if (data.name !== undefined) {
    const normalizedName = data.name.trim();

    const existingCategory = await Category.findOne({
      _id: { $ne: category._id },
      name: {
        $regex: `^${escapeRegex(normalizedName)}$`,
        $options: "i",
      },
    });

    if (existingCategory) {
      throw new AppError(
        409,
        "A category with this name already exists",
        ERROR_CODES.DUPLICATE_RESOURCE,
      );
    }

    updateData.slug = normalizedName
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-|-$/g, "");
  }

  // Check duplicate slug.
  if (updateData.slug !== undefined) {
    const existingSlug = await Category.findOne({
      _id: { $ne: category._id },
      slug: updateData.slug,
    });

    if (existingSlug) {
      throw new AppError(
        409,
        "A category with this slug already exists",
        ERROR_CODES.DUPLICATE_RESOURCE,
      );
    }
  }

  // Check duplicate display order.
  if (updateData.displayOrder !== undefined) {
    const existingDisplayOrder = await Category.findOne({
      _id: { $ne: category._id },
      displayOrder: updateData.displayOrder,
    });

    if (existingDisplayOrder) {
      throw new AppError(
        409,
        `Display order ${updateData.displayOrder} is already assigned to another category`,
        ERROR_CODES.DUPLICATE_RESOURCE,
      );
    }
  }

  const updatedCategory = await Category.findByIdAndUpdate(
    category._id,
    { $set: updateData },
    {
      returnDocument: "after",
      runValidators: true,
    },
  );

  return updatedCategory;
}

/* async function updateCategory(id: string, data: UpdateCategoryInput) {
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
} */

/**
 * Delete a category.
 *
 * Categories containing listings cannot be deleted.
 */
async function deleteCategory(id: string): Promise<void> {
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

export const CategoryService = {
  listCategories,
  createCategory,
  updateCategory,
  deleteCategory,
};

/* if (data.name !== undefined) {
    const normalizedName = data.name.trim();

    const existingCategory = await Category.findOne({
      _id: { $ne: category._id },
      name: {
        $regex: `^${escapeRegex(normalizedName)}$`,
        $options: "i",
      },
    }).lean();

    if (existingCategory) {
      throw new AppError(
        409,
        `Category "${normalizedName}" already exists`,
        ERROR_CODES.DUPLICATE_RESOURCE,
      );
    }

    const slug = normalizedName
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-|-$/g, "");

    const existingSlug = await Category.findOne({
      _id: { $ne: category._id },
      slug,
    }).lean();

    if (existingSlug) {
      throw new AppError(
        409,
        `Category slug "${slug}" already exists`,
        ERROR_CODES.DUPLICATE_RESOURCE,
      );
    }

    updateData.slug = slug;
  }

*/
