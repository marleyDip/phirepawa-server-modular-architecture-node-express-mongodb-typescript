import mongoose, { Schema } from "mongoose";

const categorySchema = new Schema(
  {
    name: {
      type: String,
      required: [true, "Category name is required"],
      unique: true,
      trim: true,
      minlength: [2, "Category name must be at least 2 characters"],
      maxlength: [100, "Category name cannot exceed 100 characters"],
    },

    slug: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true,
      index: true,
    },

    description: {
      type: String,
      default: "",
      trim: true,
      maxlength: [500, "Description cannot exceed 500 characters"],
    },

    image: {
      type: String,
      default: "",
      trim: true,
    },

    minPrice: {
      type: Number,
      default: 0,
      min: [0, "Minimum price cannot be negative"],
    },

    maxPrice: {
      type: Number,
      default: null,
      min: [0, "Maximum price cannot be negative"],
    },

    isActive: {
      type: Boolean,
      default: true,
      index: true,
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
  },
);

// Validate price range
categorySchema.pre("validate", function (_next) {
  if (
    typeof this.minPrice === "number" &&
    typeof this.maxPrice === "number" &&
    this.maxPrice !== null &&
    this.maxPrice < this.minPrice
  ) {
    this.invalidate(
      "maxPrice",
      "Maximum price must be greater than or equal to minimum price",
    );
  }
});

export const Category = mongoose.model("Category", categorySchema);

/* 
{
  "name": "Electronics",
  "slug": "electronics",
  "description": "Buy and sell pre-owned electronic products.",
  "image": "https://example.com/electronics.jpg",
  "minPrice": 500,
  "maxPrice": 100000,
  "isActive": true,
  "displayOrder": 1
} 
*/
