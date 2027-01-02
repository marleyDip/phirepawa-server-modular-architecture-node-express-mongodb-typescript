import { Router } from "express";

import { authenticate } from "../../middlewares/authenticate.js";
import { validateRequest } from "../../middlewares/validateRequest.js";
import { zodValidator } from "../../middlewares/validateZod.js";

import * as NotificationController from "./notification.controller.js";
import {
  notificationParams,
  notificationQuery,
} from "./notification.validation.js";

const router = Router();

// All notification endpoints require authentication.
router.use(authenticate);

// --------------------
// Notification history
// --------------------

router.get(
  "/mine",
  validateRequest({
    query: zodValidator(notificationQuery),
  }),
  NotificationController.list,
);

// -------------------
// Notification counts
// -------------------

router.get("/unread-count", NotificationController.unreadCount);

// --------------------------------------
// Bulk operations
// Keep static routes before /:id routes.
// --------------------------------------

router.patch("/read-all", NotificationController.markAllAsRead);

router.delete("/clear-read", NotificationController.clearRead);

// ----------------------------------
// Individual notification operations
// ----------------------------------

const validateNotificationParams = validateRequest({
  params: zodValidator(notificationParams),
});

router.get("/:id", validateNotificationParams, NotificationController.getOne);

router.patch(
  "/:id/read",
  validateNotificationParams,
  NotificationController.markAsRead,
);

router.patch(
  "/:id/unread",
  validateNotificationParams,
  NotificationController.markAsUnread,
);

router.delete(
  "/:id",
  validateNotificationParams,
  NotificationController.remove,
);

export const notificationRoutes = router;
