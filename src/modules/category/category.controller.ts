import type { Request, RequestHandler, Response } from "express";
import { catchAsync } from "../../utils/catchAsync.js";
import { sendResponse } from "../../utils/sendResponse.js";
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
const list: RequestHandler = catchAsync(async (req: Request, res:Response) => {
  const query = req.validated?.query as SearchCategoryQuery;

  const result = await CategoryService.listCategories(query, false);

  sendResponse(res, {
    statusCode: 200,
    message: "Categories retrieved successfully",
    data: result.data,
    meta: { ...result.pagination },
  });
});

/**
 * GET /admin/categories
 * List all categories, including inactive categories.
 */
const listAll: RequestHandler = catchAsync(
  async (req: Request, res: Response) => {
    const query = req.validated?.query as SearchCategoryQuery;

    const result = await CategoryService.listCategories(query, true);

    sendResponse(res, {
      statusCode: 200,
      message: "Categories retrieved successfully",
      data: result.data,
      meta: { ...result.pagination },
    });
  },
);

/**
 * POST /categories
 * Create a category.
 */
const create: RequestHandler = catchAsync(
  async (req: Request, res: Response) => {
    const body = req.validated?.body as CreateCategoryInput;

    const category = await CategoryService.createCategory(body);

    sendResponse(res, {
      statusCode: 201,
      message: "Category created successfully",
      data: category,
    });
  },
);

/**
 * PATCH /categories/:id
 * Update a category.
 */
const update: RequestHandler = catchAsync(
  async (req: Request, res: Response) => {
    const params = req.validated?.params as { id: string };
    const body = req.validated?.body as UpdateCategoryInput;

    const category = await CategoryService.updateCategory(params.id, body);

    sendResponse(res, {
      statusCode: 200,
      message: "Category updated successfully",
      data: category,
    });
  },
);

/**
 * DELETE /categories/:id
 * Delete a category.
 */
const remove: RequestHandler = catchAsync(async (req, res) => {
  // const { id } = req.params as { id: string };
  // const { id } = req.validated?.params as { id: string };

  const params = req.validated?.params as { id: string };

  await CategoryService.deleteCategory(params.id);

  sendResponse(res, {
    statusCode: 200,
    message: "Category deleted successfully",
    data: null,
  });
});

export const CategoryController = {
  list,
  listAll,
  create,
  update,
  remove,
};

/* Because RequestHandler already defines the Express middleware function type, including its return type. You don't need to explicitly write Promise<void> when assigning the handler to RequestHandler.

1. Using RequestHandler (recommended)
  const list: RequestHandler = catchAsync(async (req, res) => {
    const result = await CategoryService.getCategories();

    sendResponse(res, {
      statusCode: 200,
      message: "Categories retrieved successfully",
      data: result,
    });
  });


Here:
  - RequestHandler provides the Express request, response, and next types.
  - TypeScript contextually infers req and res.
  - The async function automatically returns a Promise.

2. Explicitly using Promise<void>
  const list = catchAsync(
    async (req: Request, res: Response): Promise<void> => {
      const result = await CategoryService.getCategories();

      sendResponse(res, {
        statusCode: 200,
        message: "Categories retrieved successfully",
        data: result,
      });
    },
  );


This explicitly declares the callback's return type.

Which should you use?
Approach	                       Recommendation
const list: RequestHandler	     Recommended
Explicit Promise<void>	         Valid
Both together	Usually            unnecessary

For PhirePawa, I recommend RequestHandler for controllers and Promise<void> for your custom async handler type (AsyncRequestHandler).

This keeps your controller code concise while maintaining explicit return typing in reusable utilities such as catchAsync.


*/
