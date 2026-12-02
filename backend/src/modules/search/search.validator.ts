import { z } from "zod";

export const searchQuerySchema = z.object({
  q: z
    .string()
    .trim()
    .min(2, "Search query must be at least 2 characters")
    .max(100, "Search query must be 100 characters or fewer"),
  limit: z.coerce.number().int().min(1).max(12).default(6),
});

export type SearchQuery = z.infer<typeof searchQuerySchema>;
