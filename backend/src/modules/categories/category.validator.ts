import { z } from "zod";

const optionalBooleanQuery = z
  .enum(["true", "false"])
  .transform((val) => val === "true")
  .optional();

export const listCategoriesQuerySchema = z.object({
  featured: optionalBooleanQuery,
  includeChildren: optionalBooleanQuery,
});

export type ListCategoriesQuery = z.infer<typeof listCategoriesQuerySchema>;
