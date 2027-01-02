import mongoose, { type QueryFilter } from "mongoose";

import { AppError } from "../../utils/AppError.js";
import { buildPagination, skipFor } from "../../utils/pagination.js";

import type {
  ICreateNotification,
  INotification,
  NotificationType,
} from "./notification.interface.js";
import { Notification } from "./notification.model.js";
import type { NotificationQuery } from "./notification.validation.js";

/**
 * Creates a notification for a user.
 *
 * This function is intended for trusted internal services.
 */
export async function notify(
  userId: string,
  title: string,
  message: string,
  link?: string,
  type: NotificationType = "system",
) {
  if (!mongoose.isValidObjectId(userId)) {
    throw new AppError(400, "Invalid notification recipient");
  }

  return Notification.create({
    userId: new mongoose.Types.ObjectId(userId),
    title,
    message,
    link: link ?? null,
    type,
  } satisfies ICreateNotification);
}

/**
 * Retrieves paginated notifications belonging to the authenticated user.
 */
export async function list(userId: string, query: NotificationQuery) {
  const filter: QueryFilter<INotification> = {
    userId: new mongoose.Types.ObjectId(userId),
  };

  if (query.type) {
    filter.type = query.type as NotificationType;
  }

  if (query.isRead !== undefined) {
    filter.isRead = query.isRead;
  }

  const [data, total] = await Promise.all([
    Notification.find(filter)
      .sort({
        createdAt: query.sortOrder === "asc" ? 1 : -1,
      })
      .skip(skipFor(query))
      .limit(query.limit)
      .lean(),

    Notification.countDocuments(filter),
  ]);

  return {
    data,
    pagination: buildPagination(query, total),
  };
}

/**
 * Returns the unread notification count for a user.
 */
export async function unreadCount(userId: string) {
  const count = await Notification.countDocuments({
    userId,
    isRead: false,
  });

  return { unreadCount: count };
}

/**
 * Retrieves one notification belonging to the authenticated user.
 */
export async function getOne(notificationId: string, userId: string) {
  if (!mongoose.isValidObjectId(notificationId)) {
    throw new AppError(400, "Invalid notification ID");
  }

  const notification = await Notification.findOne({
    _id: notificationId,
    userId,
  });

  if (!notification) {
    throw new AppError(404, "Notification not found");
  }

  return notification;
}

/**
 * Marks one notification as read or unread.
 */
export async function updateReadStatus(
  notificationId: string,
  userId: string,
  isRead = true,
) {
  if (!mongoose.isValidObjectId(notificationId)) {
    throw new AppError(400, "Invalid notification ID");
  }

  const notification = await Notification.findOneAndUpdate(
    {
      _id: notificationId,
      userId,
    },
    {
      $set: {
        isRead,
        readAt: isRead ? new Date() : null,
      },
    },
    {
      new: true,
      runValidators: true,
    },
  );

  if (!notification) {
    throw new AppError(404, "Notification not found");
  }

  return notification;
}

/**
 * Marks all unread notifications as read.
 */
export async function markAllAsRead(userId: string) {
  const result = await Notification.updateMany(
    {
      userId,
      isRead: false,
    },
    {
      $set: {
        isRead: true,
        readAt: new Date(),
      },
    },
    {
      runValidators: true,
    },
  );

  return {
    modifiedCount: result.modifiedCount,
  };
}

/**
 * Deletes one notification belonging to the authenticated user.
 */
export async function remove(notificationId: string, userId: string) {
  if (!mongoose.isValidObjectId(notificationId)) {
    throw new AppError(400, "Invalid notification ID");
  }

  const notification = await Notification.findOneAndDelete({
    _id: notificationId,
    userId,
  });

  if (!notification) {
    throw new AppError(404, "Notification not found");
  }

  return {
    deleted: true,
    notificationId,
  };
}

/**
 * Deletes all read notifications belonging to the authenticated user.
 */
export async function clearRead(userId: string) {
  const result = await Notification.deleteMany({
    userId,
    isRead: true,
  });

  return {
    deletedCount: result.deletedCount,
  };
}
