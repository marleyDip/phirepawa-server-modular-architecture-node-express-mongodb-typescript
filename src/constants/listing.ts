export const CONDITIONS = {
  NEW: "new",
  LIKE_NEW: "like-new",
  USED: "used",
  REFURBISHED: "refurbished",
} as const;

export type ListingCondition = (typeof CONDITIONS)[keyof typeof CONDITIONS];

export const LISTING_STATUSES = {
  PENDING: "pending",
  APPROVED: "approved",
  REJECTED: "rejected",
  SOLD: "sold",
  ACTIVE: "active",
} as const;

export type ListingStatus =
  (typeof LISTING_STATUSES)[keyof typeof LISTING_STATUSES];

/**
 * Listings visible to public users.
 *
 * Both active and approved are supported for compatibility.
 * Prefer ACTIVE as the canonical status for newly approved listings.
 */
export const PUBLIC_STATUSES = [
  LISTING_STATUSES.ACTIVE,
  LISTING_STATUSES.APPROVED,
] as const satisfies readonly ListingStatus[];

export type PublicListingStatus = (typeof PUBLIC_STATUSES)[number];
