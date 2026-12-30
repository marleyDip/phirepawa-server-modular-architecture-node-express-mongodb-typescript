import mongoose, { Schema } from "mongoose";
import type { ICategory } from "./category.interface.js";

const categorySchema = new Schema<ICategory>(
  {
    name: {
      type: String,
      required: [true, "Category name is required"],
      unique: true,
      trim: true,
      minlength: 2,
      maxlength: 100,
    },

    slug: {
      type: String,
      required: [true, "Category slug is required"],
      unique: true,
      lowercase: true,
      trim: true,
    },

    description: {
      type: String,
      default: "",
      trim: true,
      maxlength: 500,
    },

    image: {
      type: String,
      default: "",
      trim: true,
    },

    isActive: {
      type: Boolean,
      default: true,
      // index: true,
    },

    displayOrder: {
      type: Number,
      default: 0,
      min: 0,
    },
  },
  {
    timestamps: true,
    versionKey: false,
    collection: "categories",
  },
);

// Indexes
categorySchema.index(
  { name: 1 },
  { unique: true, name: "unique_category_name" },
);

categorySchema.index(
  { slug: 1 },
  { unique: true, name: "unique_category_slug" },
);

categorySchema.index(
  { displayOrder: 1 },
  { unique: true, name: "unique_category_display_order" },
);

categorySchema.index(
  { isActive: 1, displayOrder: 1 },
  { name: "active_categories_display_order" },
);

export const Category = mongoose.model<ICategory>("Category", categorySchema);
