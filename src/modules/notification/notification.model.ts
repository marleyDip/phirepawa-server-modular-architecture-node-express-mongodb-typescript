import mongoose, { Schema, type Model } from "mongoose";

import {
  NOTIFICATION_TYPES,
  type INotification,
} from "./notification.interface.js";

const notificationSchema = new Schema<INotification>(
  {
    userId: {
      type: Schema.Types.ObjectId,
      ref: "User",
      required: true,
      immutable: true,
    },

    title: {
      type: String,
      required: true,
      trim: true,
      minlength: 2,
      maxlength: 120,
    },

    message: {
      type: String,
      required: true,
      trim: true,
      minlength: 1,
      maxlength: 1000,
    },

    link: {
      type: String,
      default: null,
      trim: true,
      maxlength: 500,
    },

    type: {
      type: String,
      enum: Object.values(NOTIFICATION_TYPES),
      default: NOTIFICATION_TYPES.SYSTEM,
      required: true,
    },

    isRead: {
      type: Boolean,
      default: false,
      required: true,
    },

    readAt: {
      type: Date,
      default: null,
    },
  },
  {
    timestamps: true,
    versionKey: false,
    collection: "notifications",
    strict: "throw",
  },
);

// User notification history.
notificationSchema.index(
  {
    userId: 1,
    createdAt: -1,
  },
  {
    name: "user_notification_history",
  },
);

// Efficient unread notification queries.
notificationSchema.index(
  {
    userId: 1,
    isRead: 1,
    createdAt: -1,
  },
  {
    name: "user_notification_read_status",
  },
);

// Efficient category-based notification filtering.
notificationSchema.index(
  {
    userId: 1,
    type: 1,
    createdAt: -1,
  },
  {
    name: "user_notification_type",
  },
);

export const Notification: Model<INotification> =
  (mongoose.models.Notification as Model<INotification> | undefined) ??
  mongoose.model<INotification>("Notification", notificationSchema);
