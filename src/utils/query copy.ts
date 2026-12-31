import type { Model, PopulateOptions, QueryFilter, SortOrder } from "mongoose";
import { z } from "zod";

export const objectId = z.string().regex(/^[a-f\d]{24}$/i, "Invalid id");
export const idParams = z.object({ id: objectId });
export const httpUrl = z.url({
  protocol: /^https?$/,
  error: "Enter a valid image or file URL",
});

export const pageQuery = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(50).default(12),
  search: z.string().trim().max(100).optional(),
});
export type PageQuery = z.infer<typeof pageQuery>;

/** Escapes user input before it is used inside a RegExp. */
export const contains = (text: string) =>
  new RegExp(text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "i");

export async function paginate(
  model: Model<any>,
  filter: QueryFilter<any>,
  { page, limit }: { page: number; limit: number },
  options: {
    sort?: Record<string, SortOrder>;
    populate?: PopulateOptions[];
  } = {},
) {
  const [data, total] = await Promise.all([
    model
      .find(filter)
      .sort(options.sort ?? { createdAt: -1 })
      .skip((page - 1) * limit)
      .limit(limit)
      .populate(options.populate ?? [])
      .lean(),
    model.countDocuments(filter),
  ]);

  return {
    data,
    meta: { page, limit, total, totalPages: Math.ceil(total / limit) },
  };
}
