import mongoose, { Schema } from "mongoose";

import { SELLER_STATUSES, USER_ROLES } from "../../constants/roles.js";
import type { IUser } from "./user.interface.js";

const userSchema = new Schema<IUser>(
  {
    name: {
      type: String,
      required: [true, "User name is required"],
      trim: true,
      minlength: 2,
      maxlength: 100,
    },

    email: {
      type: String,
      required: [true, "Email is required"],
      lowercase: true,
      trim: true,
      maxlength: 254,
    },

    profileImage: {
      type: String,
      default: "",
      trim: true,
    },

    phone: {
      type: String,
      default: "",
      trim: true,
    },

    address: {
      type: String,
      default: "",
      trim: true,
      maxlength: 300,
    },

    role: {
      type: String,
      enum: Object.values(USER_ROLES),
      default: USER_ROLES.USER,
      required: true,
    },

    sellerStatus: {
      type: String,
      enum: Object.values(SELLER_STATUSES),
      required: function (this: IUser) {
        return this.role === USER_ROLES.SELLER;
      },
      default: function (this: IUser) {
        return this.role === USER_ROLES.SELLER
          ? SELLER_STATUSES.PENDING
          : undefined;
      },
    },

    businessName: {
      type: String,
      trim: true,
      maxlength: 150,
      default: undefined,
    },

    businessDescription: {
      type: String,
      trim: true,
      maxlength: 2000,
      default: undefined,
    },

    isBanned: {
      type: Boolean,
      default: false,
      required: true,
    },

    wishlist: [
      {
        type: Schema.Types.ObjectId,
        ref: "Listing",
      },
    ],
  },
  {
    timestamps: true,
    versionKey: false,
    collection: "users",
  },
);

userSchema.index({ email: 1 }, { unique: true, name: "unique_user_email" });

userSchema.index(
  { role: 1, sellerStatus: 1 },
  { name: "user_role_seller_status" },
);

export const User = mongoose.model<IUser>("User", userSchema);

/* Final user schema mapping
Requirement	Implementation
_id	Mongoose-generated
name	String
email	String, unique
password	Better Auth account collection
profileImage	String
phone	String
address	String
role	admin, user, seller
sellerStatus	pending, approved, rejected
businessName	String
businessDescription	String
isBanned	Boolean
wishlist	Array of Listing ObjectIds
createdAt	Mongoose timestamps
updatedAt	Mongoose timestamps

*/
