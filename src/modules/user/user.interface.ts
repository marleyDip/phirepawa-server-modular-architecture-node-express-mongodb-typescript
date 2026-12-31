import type { Types } from "mongoose";

import type { SellerStatus, UserRole } from "../../constants/roles.js";

export interface IUser {
  name: string;
  email: string;
  profileImage: string;
  phone: string;
  address: string;
  role: UserRole;
  sellerStatus?: SellerStatus;
  businessName?: string;
  businessDescription?: string;
  isBanned: boolean;
  wishlist: Types.ObjectId[];
  createdAt: Date;
  updatedAt: Date;
}

/**
 * User creation input.
 * Better Auth manages authentication credentials separately.
 */
export type ICreateUser = Pick<IUser, "name" | "email" | "role"> &
  Partial<
    Pick<
      IUser,
      | "profileImage"
      | "phone"
      | "address"
      | "sellerStatus"
      | "businessName"
      | "businessDescription"
      | "isBanned"
      | "wishlist"
    >
  >;

/**
 * User profile update input.
 */
export type IUpdateUser = Partial<
  Pick<
    IUser,
    | "name"
    | "profileImage"
    | "phone"
    | "address"
    | "businessName"
    | "businessDescription"
  >
>;

/**
 * Seller application input.
 */
export interface ISellerApplication {
  businessName: string;
  businessDescription?: string;
}
