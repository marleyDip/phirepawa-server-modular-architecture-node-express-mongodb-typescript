import type { RequestHandler } from "express";
import { catchAsync } from "../../utils/catchAsync.js";
import { sendResponse } from "../../utils/sendResponse.js";
// import * as service from "./category.service.js";
import { CategoryService } from "./category.service.js";
import type {
  CreateCategoryInput,
  SearchCategoryQuery,
  UpdateCategoryInput,
} from "./category.validation.js";

/**
 * GET /categories
 * List active categories.
 */
export const list: RequestHandler = catchAsync(async (_req, res) => {
  const result = await CategoryService.listCategories(
    res.locals.query as SearchCategoryQuery,
    false,
  );

  sendResponse(res, {
    statusCode: 200,
    message: "Categories retrieved successfully",
    data: result.data,
    meta: {
      ...result.pagination,
      hasNextPage: result.pagination.page < result.pagination.totalPages,
      hasPrevPage: result.pagination.page > 1,
    },
  });
});

/**
 * GET /admin/categories
 * List all categories, including inactive categories.
 */
export const listAll: RequestHandler = catchAsync(async (_req, res) => {
  const result = await CategoryService.listCategories(
    res.locals.query as SearchCategoryQuery,
    true,
  );

  sendResponse(res, {
    statusCode: 200,
    message: "Categories retrieved successfully",
    data: result.data,
    meta: {
      ...result.pagination,
      hasNextPage: result.pagination.page < result.pagination.totalPages,
      hasPrevPage: result.pagination.page > 1,
    },
  });
});

/**
 * POST /categories
 * Create a category.
 */
export const create: RequestHandler = catchAsync(async (_req, res) => {
  const category = await CategoryService.createCategory(
    res.locals.body as CreateCategoryInput,
  );

  sendResponse(res, {
    statusCode: 201,
    message: "Category created successfully",
    data: category,
  });
});

/**
 * PATCH /categories/:id
 * Update a category.
 */
export const update: RequestHandler = catchAsync(async (_req, res) => {
  const category = await CategoryService.updateCategory(
    res.locals.params.id,
    res.locals.body as UpdateCategoryInput,
  );

  sendResponse(res, {
    statusCode: 200,
    message: "Category updated successfully",
    data: category,
  });
});

/**
 * DELETE /categories/:id
 * Delete a category.
 */
export const remove: RequestHandler = catchAsync(async (_req, res) => {
  await CategoryService.deleteCategory(res.locals.params.id);

  sendResponse(res, {
    statusCode: 200,
    message: "Category deleted successfully",
    data: null,
  });
});
