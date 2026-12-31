import { Router } from "express";

import { USER_ROLES } from "../../constants/roles.js";
import { authenticate } from "../../middlewares/authenticate.js";
import { authorizeRoles } from "../../middlewares/authorizeRoles.js";
import { validateRequest } from "../../middlewares/validateRequest.js";
import { zodValidator } from "../../middlewares/validateZod.js";
import { UserController } from "./user.controller.js";
import {
  banBody,
  profileBody,
  sellerStatusBody,
  userQuery,
  userParams,
} from "./user.validation.js";

const router = Router();
router.use(authenticate);

router.get("/me", UserController.getMe);
router.patch(
  "/me",
  validateRequest({
    body: zodValidator(profileBody),
  }),
  UserController.updateMe,
);
router.get("/me/wishlist", UserController.getWishlist);
router.post(
  "/me/wishlist/:id",
  validateRequest({
    params: zodValidator(userParams),
  }),
  UserController.addToWishlist,
);
router.delete(
  "/me/wishlist/:id",
  validateRequest({
    params: zodValidator(userParams),
  }),
  UserController.removeFromWishlist,
);

// Admin only from here
router.use(authorizeRoles(USER_ROLES.ADMIN));

router.get(
  "/",
  validateRequest({
    query: zodValidator(userQuery),
  }),
  UserController.listUsers,
);

router.get("/:id", validateRequest({ params: zodValidator(userParams) }), UserController.getUser);
router.patch(
  "/:id/ban",
  validateRequest({ params: zodValidator(userParams), body: zodValidator(banBody) }),
  UserController.setBan,
);
router.patch(
  "/:id/seller-status",
  validateRequest({ params: zodValidator(userParams), body: zodValidator(sellerStatusBody) }),
  UserController.setSellerStatus,
);

export const userRoutes = router;
