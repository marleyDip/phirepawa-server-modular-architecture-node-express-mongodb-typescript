import type { RequestHandler } from "express";

import { catchAsync } from "../../utils/catchAsync.js";
import { sendResponse } from "../../utils/sendResponse.js";

import * as NotificationService from "./notification.service.js";
import type {
  NotificationParams,
  NotificationQuery,
} from "./notification.validation.js";

/**
 * GET /notifications/mine
 */
export const list: RequestHandler = catchAsync(async (req, res) => {
  const query = req.validated?.query as NotificationQuery;

  const result = await NotificationService.list(req.user!.id, query);

  sendResponse(res, {
    statusCode: 200,
    message: "Notifications retrieved successfully",
    data: result,
  });
});

/**
 * GET /notifications/unread-count
 */
export const unreadCount: RequestHandler = catchAsync(async (req, res) => {
  const result = await NotificationService.unreadCount(req.user!.id);

  sendResponse(res, {
    statusCode: 200,
    message: "Unread notification count retrieved successfully",
    data: result,
  });
});

/**
 * GET /notifications/:id
 */
export const getOne: RequestHandler = catchAsync(async (req, res) => {
  const { id } = req.validated?.params as NotificationParams;

  const notification = await NotificationService.getOne(id, req.user!.id);

  sendResponse(res, {
    statusCode: 200,
    message: "Notification retrieved successfully",
    data: notification,
  });
});

/**
 * PATCH /notifications/:id/read
 */
export const markAsRead: RequestHandler = catchAsync(async (req, res) => {
  const { id } = req.validated?.params as NotificationParams;

  const notification = await NotificationService.updateReadStatus(
    id,
    req.user!.id,
    true,
  );

  sendResponse(res, {
    statusCode: 200,
    message: "Notification marked as read",
    data: notification,
  });
});

/**
 * PATCH /notifications/:id/unread
 */
export const markAsUnread: RequestHandler = catchAsync(async (req, res) => {
  const { id } = req.validated?.params as NotificationParams;

  const notification = await NotificationService.updateReadStatus(
    id,
    req.user!.id,
    false,
  );

  sendResponse(res, {
    statusCode: 200,
    message: "Notification marked as unread",
    data: notification,
  });
});

/**
 * PATCH /notifications/read-all
 */
export const markAllAsRead: RequestHandler = catchAsync(async (req, res) => {
  const result = await NotificationService.markAllAsRead(req.user!.id);

  sendResponse(res, {
    statusCode: 200,
    message: "All notifications marked as read",
    data: result,
  });
});

/**
 * DELETE /notifications/:id
 */
export const remove: RequestHandler = catchAsync(async (req, res) => {
  const { id } = req.validated?.params as NotificationParams;

  const result = await NotificationService.remove(id, req.user!.id);

  sendResponse(res, {
    statusCode: 200,
    message: "Notification deleted successfully",
    data: result,
  });
});

/**
 * DELETE /notifications/clear-read
 */
export const clearRead: RequestHandler = catchAsync(async (req, res) => {
  const result = await NotificationService.clearRead(req.user!.id);

  sendResponse(res, {
    statusCode: 200,
    message: "Read notifications cleared successfully",
    data: result,
  });
});
