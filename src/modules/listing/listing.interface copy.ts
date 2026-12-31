import type { Types } from "mongoose";

import type {
  ListingCondition,
  ListingStatus,
} from "../../constants/listing.js";

/**
 * Listing document interface.
 */
export interface IListing {
  title: string;
  description: string;
  images: string[];

  price: number;

  categoryId: Types.ObjectId;
  sellerId: Types.ObjectId;

  condition: ListingCondition;
  location: string;
  status: ListingStatus;

  isFeatured: boolean;
  isDeleted: boolean;

  views: number;

  createdAt: Date;
  updatedAt: Date;
}

/**
 * Fields accepted when creating a listing.
 *
 * Server-controlled fields are intentionally excluded.
 */
export type ICreateListing = Pick<
  IListing,
  | "title"
  | "description"
  | "images"
  | "price"
  | "categoryId"
  | "condition"
  | "location"
>;

/**
 * Fields allowed when updating a listing.
 */
export type IUpdateListing = Partial<ICreateListing>;

/**
 * Listing information used for populated category and seller references.
 */
export interface IListingPopulated extends Omit<
  IListing,
  "categoryId" | "sellerId"
> {
  categoryId: {
    _id: Types.ObjectId;
    name: string;
    slug: string;
  };

  sellerId: {
    _id: Types.ObjectId;
    name: string;
    profileImage: string;
  };
}
