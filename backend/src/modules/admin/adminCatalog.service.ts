import crypto from "node:crypto";
import { Types } from "mongoose";
import { ApiError } from "../../utils/apiError.js";
import { CategoryModel, type CategoryDocument } from "../categories/category.model.js";
import { ProductModel } from "../products/product.model.js";
import {
  serializeAdminCategory,
  serializeAdminProduct,
  type AdminCategoryDTO,
  type AdminProductDTO,
} from "./adminCatalog.serializer.js";
import type {
  AdminCreateCategoryInput,
  AdminCreateProductInput,
  AdminListCategoriesQuery,
  AdminListProductsQuery,
  AdminProductStatusInput,
  AdminUpdateCategoryInput,
  AdminUpdateProductInput,
} from "./adminCatalog.validator.js";

function escapeRegex(raw: string): string {
  return raw.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function handleMongoWriteError(error: unknown): never {
  if (error instanceof ApiError) {
    throw error;
  }

  if (typeof error === "object" && error !== null) {
    const err = error as {
      code?: number;
      name?: string;
      message?: string;
      keyPattern?: Record<string, unknown>;
    };

    if (err.code === 11000) {
      if (err.keyPattern && "variants.sku" in err.keyPattern) {
        throw ApiError.conflict(
          "A product variant with this SKU already exists",
          "DUPLICATE_SKU"
        );
      }
      throw ApiError.conflict(
        "A record with this slug already exists",
        "DUPLICATE_SLUG"
      );
    }

    if (err.name === "ValidationError") {
      throw ApiError.badRequest(
        err.message || "Catalog validation failed",
        "VALIDATION_ERROR"
      );
    }
  }

  throw error;
}

// ---------------------------------------------------------------------------
// Categories
// ---------------------------------------------------------------------------

export async function listAdminCategories(query: AdminListCategoriesQuery): Promise<{
  items: AdminCategoryDTO[];
  pagination: { page: number; limit: number; total: number; totalPages: number };
}> {
  const filter: Record<string, unknown> = {};
  if (query.isActive !== undefined) {
    filter.isActive = query.isActive;
  }
  if (query.q) {
    const regex = new RegExp(escapeRegex(query.q), "i");
    filter.$or = [{ name: regex }, { slug: regex }];
  }

  const skip = (query.page - 1) * query.limit;
  const [docs, total] = await Promise.all([
    CategoryModel.find(filter)
      .sort({ displayOrder: 1, name: 1 })
      .skip(skip)
      .limit(query.limit),
    CategoryModel.countDocuments(filter),
  ]);

  const categoryIds = docs.map((d) => d._id);
  const counts =
    categoryIds.length > 0
      ? await ProductModel.aggregate<{ _id: Types.ObjectId; count: number }>([
          { $match: { category: { $in: categoryIds } } },
          { $group: { _id: "$category", count: { $sum: 1 } } },
        ])
      : [];

  const countMap = new Map<string, number>();
  for (const row of counts) {
    countMap.set(row._id.toString(), row.count);
  }

  return {
    items: docs.map((doc) =>
      serializeAdminCategory(doc, countMap.get(doc._id.toString()) ?? 0)
    ),
    pagination: {
      page: query.page,
      limit: query.limit,
      total,
      totalPages: Math.max(1, Math.ceil(total / query.limit)),
    },
  };
}

export async function createAdminCategory(
  input: AdminCreateCategoryInput
): Promise<AdminCategoryDTO> {
  try {
    const doc = await CategoryModel.create(input);
    return serializeAdminCategory(doc, 0);
  } catch (error) {
    handleMongoWriteError(error);
  }
}

export async function updateAdminCategory(
  categoryId: string,
  input: AdminUpdateCategoryInput
): Promise<AdminCategoryDTO> {
  const doc = await CategoryModel.findById(categoryId);
  if (!doc) {
    throw ApiError.notFound("Category not found", "CATEGORY_NOT_FOUND");
  }

  doc.set(input);
  try {
    await doc.save();
  } catch (error) {
    handleMongoWriteError(error);
  }

  const itemCount = await ProductModel.countDocuments({ category: doc._id });
  return serializeAdminCategory(doc, itemCount);
}

export async function updateAdminCategoryStatus(
  categoryId: string,
  isActive: boolean
): Promise<AdminCategoryDTO> {
  const doc = await CategoryModel.findById(categoryId);
  if (!doc) {
    throw ApiError.notFound("Category not found", "CATEGORY_NOT_FOUND");
  }

  doc.isActive = isActive;
  await doc.save();

  const itemCount = await ProductModel.countDocuments({ category: doc._id });
  return serializeAdminCategory(doc, itemCount);
}

export async function deleteAdminCategory(categoryId: string): Promise<void> {
  const doc = await CategoryModel.findById(categoryId);
  if (!doc) {
    throw ApiError.notFound("Category not found", "CATEGORY_NOT_FOUND");
  }

  const hasProducts = await ProductModel.exists({ category: doc._id });
  if (hasProducts) {
    throw ApiError.conflict(
      "Cannot delete category while products reference it",
      "CATEGORY_IN_USE"
    );
  }

  await doc.deleteOne();
}

// ---------------------------------------------------------------------------
// Products
// ---------------------------------------------------------------------------

export async function listAdminProducts(query: AdminListProductsQuery): Promise<{
  items: AdminProductDTO[];
  pagination: { page: number; limit: number; total: number; totalPages: number };
}> {
  const filter: Record<string, unknown> = {};
  if (query.category) {
    filter.category = new Types.ObjectId(query.category);
  }
  if (query.isPublished !== undefined) {
    filter.isPublished = query.isPublished;
  }
  if (query.isActive !== undefined) {
    filter.isActive = query.isActive;
  }
  if (query.q) {
    const regex = new RegExp(escapeRegex(query.q), "i");
    filter.$or = [
      { name: regex },
      { slug: regex },
      { subtitle: regex },
      { "variants.sku": regex },
    ];
  }

  const skip = (query.page - 1) * query.limit;
  const [docs, total] = await Promise.all([
    ProductModel.find(filter).sort({ createdAt: -1 }).skip(skip).limit(query.limit),
    ProductModel.countDocuments(filter),
  ]);

  const catIds = Array.from(new Set(docs.map((d) => d.category.toString())));
  const categories =
    catIds.length > 0
      ? await CategoryModel.find({ _id: { $in: catIds } }).select("_id name slug")
      : [];
  const catMap = new Map<string, Pick<CategoryDocument, "_id" | "name" | "slug">>();
  for (const c of categories) {
    catMap.set(c._id.toString(), c);
  }

  return {
    items: docs.map((doc) =>
      serializeAdminProduct(doc, catMap.get(doc.category.toString()) ?? null)
    ),
    pagination: {
      page: query.page,
      limit: query.limit,
      total,
      totalPages: Math.max(1, Math.ceil(total / query.limit)),
    },
  };
}

export async function getAdminProductById(productId: string): Promise<AdminProductDTO> {
  const doc = await ProductModel.findById(productId);
  if (!doc) {
    throw ApiError.notFound("Product not found", "PRODUCT_NOT_FOUND");
  }

  const category = await CategoryModel.findById(doc.category).select("_id name slug");
  return serializeAdminProduct(doc, category);
}

export async function createAdminProduct(
  input: AdminCreateProductInput
): Promise<AdminProductDTO> {
  const category = await CategoryModel.findById(input.category).select("_id name slug");
  if (!category) {
    throw ApiError.notFound("Referenced category not found", "CATEGORY_NOT_FOUND");
  }

  try {
    const doc = await ProductModel.create({
      ...input,
      category: category._id,
    });
    return serializeAdminProduct(doc, category);
  } catch (error) {
    handleMongoWriteError(error);
  }
}

export async function updateAdminProduct(
  productId: string,
  input: AdminUpdateProductInput
): Promise<AdminProductDTO> {
  const doc = await ProductModel.findById(productId);
  if (!doc) {
    throw ApiError.notFound("Product not found", "PRODUCT_NOT_FOUND");
  }

  let categoryDoc: Pick<CategoryDocument, "_id" | "name" | "slug"> | null = null;
  if (input.category) {
    categoryDoc = await CategoryModel.findById(input.category).select("_id name slug");
    if (!categoryDoc) {
      throw ApiError.notFound("Referenced category not found", "CATEGORY_NOT_FOUND");
    }
    doc.category = categoryDoc._id as Types.ObjectId;
  } else {
    categoryDoc = await CategoryModel.findById(doc.category).select("_id name slug");
  }

  const { category: _ignoredCat, ...rest } = input;
  doc.set(rest);

  try {
    await doc.save();
  } catch (error) {
    handleMongoWriteError(error);
  }

  return serializeAdminProduct(doc, categoryDoc);
}

export async function updateAdminProductStatus(
  productId: string,
  input: AdminProductStatusInput
): Promise<AdminProductDTO> {
  const doc = await ProductModel.findById(productId);
  if (!doc) {
    throw ApiError.notFound("Product not found", "PRODUCT_NOT_FOUND");
  }

  if (input.isPublished !== undefined) {
    doc.isPublished = input.isPublished;
  }
  if (input.isActive !== undefined) {
    doc.isActive = input.isActive;
  }

  await doc.save();

  const category = await CategoryModel.findById(doc.category).select("_id name slug");
  return serializeAdminProduct(doc, category);
}

export async function duplicateAdminProduct(
  productId: string
): Promise<AdminProductDTO> {
  const source = await ProductModel.findById(productId);
  if (!source) {
    throw ApiError.notFound("Product not found", "PRODUCT_NOT_FOUND");
  }

  const category = await CategoryModel.findById(source.category).select("_id name slug");
  if (!category) {
    throw ApiError.notFound("Referenced category not found", "CATEGORY_NOT_FOUND");
  }

  const suffix = crypto.randomBytes(3).toString("hex");
  const slugBase = source.slug.slice(0, 100);
  const newSlug = `${slugBase}-copy-${suffix}`;

  const specsObj: Record<string, string> = {};
  if (source.specs instanceof Map) {
    for (const [k, v] of source.specs.entries()) {
      specsObj[k] = v;
    }
  }

  const clonedVariants = source.variants.map((v, idx) => ({
    variantId: `${v.variantId.slice(0, 50)}_copy_${suffix}_${idx + 1}`,
    sku: `${v.sku.slice(0, 42)}-COPY-${suffix.toUpperCase()}-${idx + 1}`,
    name: v.name,
    ...(v.colorName ? { colorName: v.colorName } : {}),
    hex: v.hex,
    ...(v.image ? { image: v.image } : {}),
    pricePaise: null,
    originalPricePaise: null,
    isPriceApproved: false,
    stockQuantity: 0,
    isActive: v.isActive,
  }));

  try {
    const doc = await ProductModel.create({
      name: `${source.name.slice(0, 148)} (Copy)`,
      slug: newSlug,
      subtitle: source.subtitle,
      description: source.description,
      category: source.category,
      ...(source.subCategorySlug ? { subCategorySlug: source.subCategorySlug } : {}),
      images: [...source.images],
      materials: [...source.materials],
      dimensions: source.dimensions,
      ...(source.weight ? { weight: source.weight } : {}),
      specs: specsObj,
      careInstructions: source.careInstructions,
      origin: source.origin,
      leadTime: source.leadTime,
      ...(source.seo ? { seo: { ...source.seo } } : {}),
      rating: 0,
      reviewCount: 0,
      isNewArrival: false,
      isBestseller: false,
      isPublished: false,
      isActive: true,
      variants: clonedVariants,
    });

    return serializeAdminProduct(doc, category);
  } catch (error) {
    handleMongoWriteError(error);
  }
}
