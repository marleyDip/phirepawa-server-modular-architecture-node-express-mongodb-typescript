import type { Types } from "mongoose";

import type { SellerStatus } from "../../constants/roles.js";

export interface ISellerApplication {
  userId: Types.ObjectId;
  businessName: string;
  businessDescription: string;
  verificationDocument: string;
  status: SellerStatus;
  reviewedBy?: Types.ObjectId;
  reviewedAt?: Date;
  rejectionReason?: string;
  createdAt: Date;
  updatedAt: Date;
}

/**
 * Data submitted by a user applying to become a seller.
 */
export interface ICreateSellerApplication {
  businessName: string;
  businessDescription: string;
  verificationDocument: string;
}

/**
 * Data supplied by an admin reviewing an application.
 */
export interface IReviewSellerApplication {
  status: "approved" | "rejected";
  rejectionReason?: string;
}
