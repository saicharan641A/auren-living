import { Types } from "mongoose";
import { z } from "zod";

const objectIdString = z
  .string()
  .trim()
  .refine((val) => Types.ObjectId.isValid(val), { message: "Invalid ID format" });

const slugString = z
  .string()
  .trim()
  .toLowerCase()
  .min(2, "Slug must be at least 2 characters")
  .max(120, "Slug must be 120 characters or fewer")
  .regex(
    /^[a-z0-9]+(?:-[a-z0-9]+)*$/,
    "Slug must contain only lowercase letters, numbers, and hyphens"
  );

const httpUrlString = z
  .string()
  .trim()
  .url("Must be a valid URL")
  .refine((val) => val.startsWith("http://") || val.startsWith("https://"), {
    message: "URL must use http:// or https://",
  });

const optionalBooleanQuery = z
  .enum(["true", "false"])
  .transform((val) => val === "true")
  .optional();

// ---------------------------------------------------------------------------
// Category Schemas
// ---------------------------------------------------------------------------

export const categoryIdParamsSchema = z.object({
  categoryId: objectIdString,
});

export const adminListCategoriesQuerySchema = z.object({
  q: z.string().trim().max(100).optional(),
  isActive: optionalBooleanQuery,
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
});

const categoryChildSchema = z.object({
  name: z.string().trim().min(1).max(80),
  slug: slugString,
  description: z.string().trim().max(500).optional(),
});

export const adminCreateCategorySchema = z.object({
  name: z.string().trim().min(2).max(100),
  slug: slugString,
  description: z.string().trim().max(1000).optional().default(""),
  image: httpUrlString,
  displayOrder: z.number().int().min(0).max(10_000).optional().default(0),
  isFeatured: z.boolean().optional().default(false),
  isActive: z.boolean().optional().default(true),
  children: z.array(categoryChildSchema).max(30).optional().default([]),
});

export const adminUpdateCategorySchema = z
  .object({
    name: z.string().trim().min(2).max(100).optional(),
    slug: slugString.optional(),
    description: z.string().trim().max(1000).optional(),
    image: httpUrlString.optional(),
    displayOrder: z.number().int().min(0).max(10_000).optional(),
    isFeatured: z.boolean().optional(),
    isActive: z.boolean().optional(),
    children: z.array(categoryChildSchema).max(30).optional(),
  })
  .refine((data) => Object.keys(data).length > 0, {
    message: "At least one field must be provided for update",
  });

export const adminCategoryStatusSchema = z.object({
  isActive: z.boolean(),
});

// ---------------------------------------------------------------------------
// Product & Variant Schemas
// ---------------------------------------------------------------------------

export const productIdParamsSchema = z.object({
  productId: objectIdString,
});

export const adminListProductsQuerySchema = z.object({
  q: z.string().trim().max(100).optional(),
  category: objectIdString.optional(),
  isPublished: optionalBooleanQuery,
  isActive: optionalBooleanQuery,
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
});

const adminVariantSchema = z
  .object({
    variantId: z.string().trim().min(1).max(80),
    sku: z
      .string()
      .trim()
      .toUpperCase()
      .min(2)
      .max(60)
      .regex(/^[A-Z0-9_-]+$/, "SKU must contain only A-Z, 0-9, _ or -"),
    name: z.string().trim().min(1).max(100),
    colorName: z.string().trim().max(80).optional(),
    hex: z.string().trim().regex(/^#[0-9A-Fa-f]{6}$/, "Hex must be #RRGGBB"),
    image: httpUrlString.optional(),
    pricePaise: z.number().int().positive().nullable().optional().default(null),
    originalPricePaise: z
      .number()
      .int()
      .positive()
      .nullable()
      .optional()
      .default(null),
    isPriceApproved: z.boolean().optional().default(false),
    stockQuantity: z.number().int().min(0).max(100_000).optional().default(0),
    isActive: z.boolean().optional().default(true),
  })
  .superRefine((variant, ctx) => {
    if (
      variant.isPriceApproved &&
      (variant.pricePaise === null ||
        variant.pricePaise === undefined ||
        variant.pricePaise <= 0)
    ) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["pricePaise"],
        message: "An approved variant must have a positive integer pricePaise",
      });
    }

    if (
      variant.originalPricePaise !== null &&
      variant.originalPricePaise !== undefined
    ) {
      if (variant.pricePaise === null || variant.pricePaise === undefined) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ["originalPricePaise"],
          message: "originalPricePaise cannot be set when pricePaise is null",
        });
      } else if (variant.originalPricePaise <= variant.pricePaise) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ["originalPricePaise"],
          message: "originalPricePaise must be greater than pricePaise",
        });
      }
    }
  });

const productSeoSchema = z
  .object({
    metaTitle: z.string().trim().max(160).optional().default(""),
    metaDescription: z.string().trim().max(320).optional().default(""),
    ogImage: z
      .union([httpUrlString, z.literal("")])
      .optional()
      .default(""),
  })
  .optional();

export const adminCreateProductSchema = z.object({
  name: z.string().trim().min(2).max(160),
  slug: slugString,
  subtitle: z.string().trim().max(240).optional().default(""),
  description: z.string().trim().max(5000).optional().default(""),
  category: objectIdString,
  subCategorySlug: slugString.optional(),
  images: z.array(httpUrlString).min(1).max(20),
  materials: z.array(z.string().trim().min(1).max(80)).max(20).optional().default([]),
  dimensions: z.string().trim().max(200).optional().default(""),
  weight: z.string().trim().max(120).optional().default(""),
  specs: z.record(z.string().trim().min(1), z.string().trim()).optional().default({}),
  careInstructions: z.string().trim().max(2000).optional().default(""),
  origin: z.string().trim().max(120).optional().default(""),
  leadTime: z.string().trim().max(120).optional().default(""),
  seo: productSeoSchema,
  isNewArrival: z.boolean().optional().default(false),
  isBestseller: z.boolean().optional().default(false),
  isPublished: z.boolean().optional().default(false),
  isActive: z.boolean().optional().default(true),
  variants: z.array(adminVariantSchema).min(1).max(30),
});

export const adminUpdateProductSchema = z
  .object({
    name: z.string().trim().min(2).max(160).optional(),
    slug: slugString.optional(),
    subtitle: z.string().trim().max(240).optional(),
    description: z.string().trim().max(5000).optional(),
    category: objectIdString.optional(),
    subCategorySlug: slugString.optional(),
    images: z.array(httpUrlString).min(1).max(20).optional(),
    materials: z.array(z.string().trim().min(1).max(80)).max(20).optional(),
    dimensions: z.string().trim().max(200).optional(),
    weight: z.string().trim().max(120).optional(),
    specs: z.record(z.string().trim().min(1), z.string().trim()).optional(),
    careInstructions: z.string().trim().max(2000).optional(),
    origin: z.string().trim().max(120).optional(),
    leadTime: z.string().trim().max(120).optional(),
    seo: productSeoSchema,
    isNewArrival: z.boolean().optional(),
    isBestseller: z.boolean().optional(),
    isPublished: z.boolean().optional(),
    isActive: z.boolean().optional(),
    variants: z.array(adminVariantSchema).min(1).max(30).optional(),
  })
  .refine((data) => Object.keys(data).length > 0, {
    message: "At least one field must be provided for update",
  });

export const adminProductStatusSchema = z
  .object({
    isPublished: z.boolean().optional(),
    isActive: z.boolean().optional(),
  })
  .refine(
    (data) => data.isPublished !== undefined || data.isActive !== undefined,
    { message: "isPublished or isActive must be provided" }
  );

export type AdminListCategoriesQuery = z.infer<typeof adminListCategoriesQuerySchema>;
export type AdminCreateCategoryInput = z.infer<typeof adminCreateCategorySchema>;
export type AdminUpdateCategoryInput = z.infer<typeof adminUpdateCategorySchema>;
export type AdminCategoryStatusInput = z.infer<typeof adminCategoryStatusSchema>;
export type AdminListProductsQuery = z.infer<typeof adminListProductsQuerySchema>;
export type AdminCreateProductInput = z.infer<typeof adminCreateProductSchema>;
export type AdminUpdateProductInput = z.infer<typeof adminUpdateProductSchema>;
export type AdminProductStatusInput = z.infer<typeof adminProductStatusSchema>;
