import { z } from "zod";

const optionalBooleanQuery = z
  .enum(["true", "false"])
  .transform((val) => val === "true")
  .optional();

export const listProductsQuerySchema = z
  .object({
    category: z.string().trim().max(100).optional(),
    subCategory: z.string().trim().max(100).optional(),
    minPricePaise: z.coerce.number().int().min(0).optional(),
    maxPricePaise: z.coerce.number().int().min(0).optional(),
    material: z.string().trim().max(100).optional(),
    onlyNew: optionalBooleanQuery,
    onlySale: optionalBooleanQuery,
    inStock: optionalBooleanQuery,
    q: z.string().trim().max(100).optional(),
    sort: z
      .enum(["featured", "newest", "price-asc", "price-desc", "rating"])
      .default("featured"),
    page: z.coerce.number().int().min(1).default(1),
    limit: z.coerce.number().int().min(1).max(48).default(12),
  })
  .refine(
    (data) =>
      data.minPricePaise === undefined ||
      data.maxPricePaise === undefined ||
      data.minPricePaise <= data.maxPricePaise,
    {
      message: "minPricePaise cannot exceed maxPricePaise",
      path: ["minPricePaise"],
    }
  );

export const productDetailParamsSchema = z.object({
  idOrSlug: z.string().trim().min(1).max(160),
});

export const productDetailQuerySchema = z.object({
  relatedLimit: z.coerce.number().int().min(0).max(12).default(4),
});

export type ListProductsQuery = z.infer<typeof listProductsQuerySchema>;
export type ProductDetailParams = z.infer<typeof productDetailParamsSchema>;
export type ProductDetailQuery = z.infer<typeof productDetailQuerySchema>;
