import { Router } from "express";

import { USER_ROLES } from "../../constants/roles.js";
import { authenticate } from "../../middlewares/authenticate.js";
import { authorizeRoles } from "../../middlewares/authorizeRoles.js";
import { validateRequest } from "../../middlewares/validateRequest.js";
import { zodValidator } from "../../middlewares/validateZod.js";

import { CategoryController } from "./category.controller.js";
import {
  categoryParams,
  createCategoryBody,
  searchCategoryQuery,
  updateCategoryBody,
} from "./category.validation.js";

const router = Router();

/**
 * Public category routes
 */

// GET /categories
router.get(
  "/",
  validateRequest({
    query: zodValidator(searchCategoryQuery),
  }),
  CategoryController.list,
);

/**
 * Admin-only category routes
 *
 * All routes below require authentication and admin authorization.
 */
router.use(authenticate, authorizeRoles(USER_ROLES.ADMIN));

// GET /categories/admin
router.get(
  "/admin",
  validateRequest({
    query: zodValidator(searchCategoryQuery),
  }),
  CategoryController.listAll,
);

// POST /categories
router.post(
  "/",
  validateRequest({
    body: zodValidator(createCategoryBody),
  }),
  CategoryController.create,
);

// PATCH /categories/:id
router.patch(
  "/:id",
  validateRequest({
    params: zodValidator(categoryParams),
    body: zodValidator(updateCategoryBody),
  }),
  CategoryController.update,
);

// DELETE /categories/:id
router.delete(
  "/:id",
  validateRequest({
    params: zodValidator(categoryParams),
  }),
  CategoryController.remove,
);

export const CategoryRoutes = router;
