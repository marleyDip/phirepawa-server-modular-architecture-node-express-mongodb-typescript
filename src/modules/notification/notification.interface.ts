import type { Types } from "mongoose";

export const NOTIFICATION_TYPES = {
  ORDER: "order",
  PAYMENT: "payment",
  LISTING: "listing",
  ACCOUNT: "account",
  SYSTEM: "system",
} as const;

export type NotificationType =
  (typeof NOTIFICATION_TYPES)[keyof typeof NOTIFICATION_TYPES];

export interface INotification {
  userId: Types.ObjectId;
  title: string;
  message: string;
  link: string | null;
  type: NotificationType;
  isRead: boolean;
  readAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
}

export type ICreateNotification = Pick<
  INotification,
  "userId" | "title" | "message"
> &
  Partial<Pick<INotification, "link" | "type">>;

export type IUpdateNotification = Partial<
  Pick<INotification, "isRead" | "readAt">
>;
