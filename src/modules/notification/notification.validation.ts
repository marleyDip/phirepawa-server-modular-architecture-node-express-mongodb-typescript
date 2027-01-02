import { z } from "zod";

import { paginationShape } from "../../utils/pagination.js";
import { NOTIFICATION_TYPES } from "./notification.interface.js";

const objectId = z
  .string()
  .regex(/^[0-9a-fA-F]{24}$/, "Invalid notification ID");

const trimmedString = (min: number, max: number, field: string) =>
  z
    .string()
    .trim()
    .min(min, `${field} must contain at least ${min} characters`)
    .max(max, `${field} cannot exceed ${max} characters`);

/**
 * Only allow internal application paths.
 * Prevents external redirect URLs from being stored as notification links.
 */
const internalLink = z
  .string()
  .trim()
  .max(500)
  .refine(
    (value) =>
      value === "" || (value.startsWith("/") && !value.startsWith("//")),
    "Notification link must be an internal application path",
  )
  .nullable()
  .optional();

export const createNotificationBody = z.strictObject({
  userId: objectId,

  title: trimmedString(2, 120, "Title"),

  message: trimmedString(1, 1000, "Message"),

  link: internalLink,

  type: z
    .enum(Object.values(NOTIFICATION_TYPES) as [string, ...string[]])
    .default(NOTIFICATION_TYPES.SYSTEM),
});

export const notificationParams = z.strictObject({
  id: objectId,
});

export const notificationQuery = z.strictObject({
  ...paginationShape,

  type: z
    .enum(Object.values(NOTIFICATION_TYPES) as [string, ...string[]])
    .optional(),

  isRead: z
    .enum(["true", "false"])
    .transform((value) => value === "true")
    .optional(),

  sortOrder: z.enum(["asc", "desc"]).default("desc"),
});

export const markNotificationReadBody = z.strictObject({
  isRead: z.boolean().default(true),
});

export type CreateNotificationInput = z.infer<typeof createNotificationBody>;

export type NotificationParams = z.infer<typeof notificationParams>;

export type NotificationQuery = z.infer<typeof notificationQuery>;

export type MarkNotificationReadInput = z.infer<
  typeof markNotificationReadBody
>;
