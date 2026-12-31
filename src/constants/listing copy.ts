/**
 * Available product conditions.
 */
export const CONDITIONS = ["new", "like-new", "used", "refurbished"] as const;

export type ListingCondition = (typeof CONDITIONS)[number];

/**
 * Listing lifecycle statuses.
 *
 * pending   - Waiting for admin approval.
 * approved  - Approved by admin (legacy-compatible status).
 * active    - Publicly available for purchase.
 * rejected  - Rejected by admin.
 * sold      - Product has been sold.
 */
export const LISTING_STATUSES = [
  "pending",
  "approved",
  "rejected",
  "sold",
  "active",
] as const;

export type ListingStatus = (typeof LISTING_STATUSES)[number];

/**
 * Publicly visible listing statuses.
 *
 * Both active and approved are supported for compatibility.
 * Use active as the canonical status for newly approved listings.
 */
export const PUBLIC_STATUSES = ["active", "approved"] as const;

export type PublicListingStatus = (typeof PUBLIC_STATUSES)[number];
