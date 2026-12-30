export const USER_ROLES = {
  ADMIN: "admin",
  USER: "user",
  SELLER: "seller",
} as const;

export type UserRole = (typeof USER_ROLES)[keyof typeof USER_ROLES];

export const SELLER_STATUSES = {
  PENDING: "pending",
  APPROVED: "approved",
  REJECTED: "rejected",
} as const;

export type SellerStatus =
  (typeof SELLER_STATUSES)[keyof typeof SELLER_STATUSES];
