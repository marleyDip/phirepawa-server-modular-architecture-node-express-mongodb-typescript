import type { Response } from "express";
import { z } from "zod";

/**
 * Pagination query validation.
 */
export const paginationShape = {
  page: z.coerce
    .number()
    .int("Page must be an integer")
    .min(1, "Page must be at least 1")
    .max(100_000, "Page cannot exceed 100000")
    .default(1),

  limit: z.coerce
    .number()
    .int("Limit must be an integer")
    .min(1, "Limit must be at least 1")
    .max(100, "Limit cannot exceed 100")
    .default(10),
};

/**
 * Basic pagination input.
 */
export interface PageQuery {
  page: number;
  limit: number;
}

/**
 * Pagination metadata returned to the client.
 */
export interface Pagination extends PageQuery {
  total: number;
  totalPages: number;
  hasNextPage: boolean;
  hasPrevPage: boolean;
}

/**
 * Standard paginated response structure.
 */
export interface PaginatedResponse<T, S = unknown> {
  success: boolean;
  message: string;
  data: T[];
  pagination: Pagination;
  summary?: S;
}

/**
 * Calculate MongoDB skip value.
 */
export const skipFor = ({ page, limit }: PageQuery): number =>
  (page - 1) * limit;

/**
 * Build pagination metadata.
 */
export const buildPagination = (
  { page, limit }: PageQuery,
  total: number,
): Pagination => {
  const totalPages = Math.ceil(total / limit);

  return {
    page,
    limit,
    total,
    totalPages,
    hasNextPage: page < totalPages,
    hasPrevPage: page > 1 && total > 0,
  };
};

/**
 * Escape special regex characters.
 *
 * User input is treated as literal text, not a regex pattern.
 */
export const searchRegex = (value: string): RegExp => {
  const escapedValue = value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

  return new RegExp(escapedValue, "i");
};

/**
 * Send a standardized paginated response.
 */
export const sendPaginated = <T, S = unknown>(
  res: Response<PaginatedResponse<T, S>>,
  message: string,
  result: {
    data: T[];
    pagination: Pagination;
    summary?: S;
  },
): void => {
  res.status(200).json({
    success: true,
    message,
    ...result,
  });
};
