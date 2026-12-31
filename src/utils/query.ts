import { z } from "zod";

import { paginationShape } from "./pagination.js";

/**
 * Valid HTTP/HTTPS URL.
 */
export const httpUrl = z.url({
  protocol: /^https?$/,
  error: "Enter a valid HTTP or HTTPS URL",
});

/**
 * Reusable pagination query schema.
 */
export const pageQuery = z.strictObject(paginationShape);
