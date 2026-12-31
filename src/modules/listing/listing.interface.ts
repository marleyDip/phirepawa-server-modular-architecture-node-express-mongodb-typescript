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
 * Create listing input.
 *
 * Status, views, and administrative flags are controlled by the server.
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
 * Update listing input.
 *
 * Seller-editable listing fields only.
 */
export type IUpdateListing = Partial<ICreateListing>;

/**
 * Listing fields that can be changed by an administrator.
 */
export interface IAdminUpdateListing {
  status?: ListingStatus;
  isFeatured?: boolean;
}

/* import { Types } from "mongoose";

export interface IListing {
  _id: Types.ObjectId;
  title: string;
  description: string;
  images: string[];
  price: number;
  categoryId: Types.ObjectId;
  condition: "new" | "like-new" | "used" | "refurbished";
  location: string;
  sellerId: Types.ObjectId;
  status: "pending" | "approved" | "rejected" | "sold" | "active";
  isFeatured: boolean;
  isDeleted: boolean;
  views: number;
  createdAt: Date;
  updatedAt: Date;
}
 */
