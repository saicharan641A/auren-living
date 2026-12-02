import mongoose, { Types } from "mongoose";
import { ApiError } from "../../utils/apiError.js";
import { CategoryModel } from "../categories/category.model.js";
import { ProductModel } from "../products/product.model.js";
import {
  MAX_INVENTORY_QUANTITY,
  type AdminInventoryAdjustmentInput,
  type AdminInventoryListQuery,
  type AdminLowStockQuery,
} from "./adminInventory.validator.js";
import {
  InventoryAdjustmentModel,
  type AdjustmentType,
} from "./inventoryAdjustment.model.js";

export interface InventoryVariantItemDTO {
  productId: string;
  productName: string;
  productSlug: string;
  categoryName: string;
  isPublished: boolean;
  isProductActive: boolean;
  variantId: string;
  sku: string;
  variantName: string;
  hex: string;
  stockQuantity: number;
  isVariantActive: boolean;
  stockStatus: "in_stock" | "low_stock" | "out_of_stock";
}

export interface InventoryAdjustmentDTO {
  id: string;
  productId: string;
  variantId: string;
  sku: string;
  adjustmentType: AdjustmentType;
  quantityBefore: number;
  adjustmentQuantity: number;
  quantityAfter: number;
  reason: string;
  reference?: string;
  note?: string;
  adminUserId: string;
  createdAt: string;
}

function escapeRegex(raw: string): string {
  return raw.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function isTransactionUnsupportedError(error: unknown): boolean {
  if (!error || typeof error !== "object") return false;
  const err = error as { code?: number; message?: string };
  return (
    err.code === 20 ||
    (typeof err.message === "string" &&
      err.message.includes("Transaction numbers are only allowed"))
  );
}

function computeStockStatus(
  stockQuantity: number,
  lowStockThreshold: number
): "in_stock" | "low_stock" | "out_of_stock" {
  if (stockQuantity <= 0) return "out_of_stock";
  if (stockQuantity < lowStockThreshold) return "low_stock";
  return "in_stock";
}

export async function listAdminInventory(query: AdminInventoryListQuery): Promise<{
  items: InventoryVariantItemDTO[];
  pagination: { page: number; limit: number; total: number; totalPages: number };
}> {
  const matchStage: Record<string, unknown> = {};
  if (query.category) {
    matchStage.category = new Types.ObjectId(query.category);
  }

  const pipeline: mongoose.PipelineStage[] = [];
  if (Object.keys(matchStage).length > 0) {
    pipeline.push({ $match: matchStage });
  }

  pipeline.push({ $unwind: "$variants" });

  const variantFilters: Record<string, unknown>[] = [];
  if (query.q) {
    const regex = new RegExp(escapeRegex(query.q), "i");
    variantFilters.push({
      $or: [{ name: regex }, { slug: regex }, { "variants.sku": regex }],
    });
  }

  if (query.stockStatus === "out_of_stock") {
    variantFilters.push({ "variants.stockQuantity": { $lte: 0 } });
  } else if (query.stockStatus === "low_stock") {
    variantFilters.push({
      "variants.stockQuantity": { $gt: 0, $lt: query.lowStockThreshold },
    });
  } else if (query.stockStatus === "in_stock") {
    variantFilters.push({
      "variants.stockQuantity": { $gte: query.lowStockThreshold },
    });
  }

  if (variantFilters.length > 0) {
    pipeline.push({ $match: { $and: variantFilters } });
  }

  const skip = (query.page - 1) * query.limit;

  const [facetResult] = await ProductModel.aggregate<{
    items: Array<{
      _id: Types.ObjectId;
      name: string;
      slug: string;
      category: Types.ObjectId;
      isPublished: boolean;
      isActive: boolean;
      variants: {
        variantId: string;
        sku: string;
        name: string;
        hex: string;
        stockQuantity: number;
        isActive: boolean;
      };
    }>;
    totalCount: Array<{ count: number }>;
  }>([
    ...pipeline,
    { $sort: { "variants.stockQuantity": 1, name: 1, "variants.sku": 1 } },
    {
      $facet: {
        items: [{ $skip: skip }, { $limit: query.limit }],
        totalCount: [{ $count: "count" }],
      },
    },
  ]);

  const rawItems = facetResult?.items ?? [];
  const total = facetResult?.totalCount?.[0]?.count ?? 0;

  const catIds = Array.from(new Set(rawItems.map((r) => r.category.toString())));
  const categories =
    catIds.length > 0
      ? await CategoryModel.find({ _id: { $in: catIds } }).select("_id name").lean()
      : [];
  const catMap = new Map(categories.map((c) => [c._id.toString(), c.name]));

  return {
    items: rawItems.map((row) => ({
      productId: row._id.toString(),
      productName: row.name,
      productSlug: row.slug,
      categoryName: catMap.get(row.category.toString()) ?? "Uncategorized",
      isPublished: row.isPublished,
      isProductActive: row.isActive,
      variantId: row.variants.variantId,
      sku: row.variants.sku,
      variantName: row.variants.name,
      hex: row.variants.hex,
      stockQuantity: row.variants.stockQuantity,
      isVariantActive: row.variants.isActive,
      stockStatus: computeStockStatus(
        row.variants.stockQuantity,
        query.lowStockThreshold
      ),
    })),
    pagination: {
      page: query.page,
      limit: query.limit,
      total,
      totalPages: Math.max(1, Math.ceil(total / query.limit)),
    },
  };
}

export async function listLowStockVariants(query: AdminLowStockQuery): Promise<{
  threshold: number;
  items: InventoryVariantItemDTO[];
  pagination: { page: number; limit: number; total: number; totalPages: number };
}> {
  const skip = (query.page - 1) * query.limit;

  const [facetResult] = await ProductModel.aggregate<{
    items: Array<{
      _id: Types.ObjectId;
      name: string;
      slug: string;
      category: Types.ObjectId;
      isPublished: boolean;
      isActive: boolean;
      variants: {
        variantId: string;
        sku: string;
        name: string;
        hex: string;
        stockQuantity: number;
        isActive: boolean;
      };
    }>;
    totalCount: Array<{ count: number }>;
  }>([
    { $unwind: "$variants" },
    {
      $match: {
        "variants.isActive": true,
        "variants.stockQuantity": { $lt: query.threshold },
      },
    },
    { $sort: { "variants.stockQuantity": 1, name: 1 } },
    {
      $facet: {
        items: [{ $skip: skip }, { $limit: query.limit }],
        totalCount: [{ $count: "count" }],
      },
    },
  ]);

  const rawItems = facetResult?.items ?? [];
  const total = facetResult?.totalCount?.[0]?.count ?? 0;

  const catIds = Array.from(new Set(rawItems.map((r) => r.category.toString())));
  const categories =
    catIds.length > 0
      ? await CategoryModel.find({ _id: { $in: catIds } }).select("_id name").lean()
      : [];
  const catMap = new Map(categories.map((c) => [c._id.toString(), c.name]));

  return {
    threshold: query.threshold,
    items: rawItems.map((row) => ({
      productId: row._id.toString(),
      productName: row.name,
      productSlug: row.slug,
      categoryName: catMap.get(row.category.toString()) ?? "Uncategorized",
      isPublished: row.isPublished,
      isProductActive: row.isActive,
      variantId: row.variants.variantId,
      sku: row.variants.sku,
      variantName: row.variants.name,
      hex: row.variants.hex,
      stockQuantity: row.variants.stockQuantity,
      isVariantActive: row.variants.isActive,
      stockStatus: computeStockStatus(row.variants.stockQuantity, query.threshold),
    })),
    pagination: {
      page: query.page,
      limit: query.limit,
      total,
      totalPages: Math.max(1, Math.ceil(total / query.limit)),
    },
  };
}

export async function getProductInventoryDetail(productId: string): Promise<{
  product: {
    id: string;
    name: string;
    slug: string;
    isPublished: boolean;
    isActive: boolean;
    variants: Array<{
      variantId: string;
      sku: string;
      name: string;
      hex: string;
      stockQuantity: number;
      isActive: boolean;
    }>;
  };
  adjustments: InventoryAdjustmentDTO[];
}> {
  const product = await ProductModel.findById(productId).lean();
  if (!product) {
    throw ApiError.notFound("Product not found", "PRODUCT_NOT_FOUND");
  }

  const adjustments = await InventoryAdjustmentModel.find({ product: product._id })
    .sort({ createdAt: -1 })
    .limit(50)
    .lean();

  return {
    product: {
      id: product._id.toString(),
      name: product.name,
      slug: product.slug,
      isPublished: product.isPublished,
      isActive: product.isActive,
      variants: product.variants.map((v) => ({
        variantId: v.variantId,
        sku: v.sku,
        name: v.name,
        hex: v.hex,
        stockQuantity: v.stockQuantity,
        isActive: v.isActive,
      })),
    },
    adjustments: adjustments.map((adj) => ({
      id: adj._id.toString(),
      productId: adj.product.toString(),
      variantId: adj.variantId,
      sku: adj.sku,
      adjustmentType: adj.adjustmentType,
      quantityBefore: adj.quantityBefore,
      adjustmentQuantity: adj.adjustmentQuantity,
      quantityAfter: adj.quantityAfter,
      reason: adj.reason,
      ...(adj.reference ? { reference: adj.reference } : {}),
      ...(adj.note ? { note: adj.note } : {}),
      adminUserId: adj.adminUser.toString(),
      createdAt: adj.createdAt.toISOString(),
    })),
  };
}

export async function adjustVariantInventory(
  input: AdminInventoryAdjustmentInput,
  adminUserId: string
): Promise<{
  variant: {
    productId: string;
    variantId: string;
    sku: string;
    stockQuantity: number;
  };
  adjustment: InventoryAdjustmentDTO;
}> {
  const session = await mongoose.startSession();
  let result: {
    variant: {
      productId: string;
      variantId: string;
      sku: string;
      stockQuantity: number;
    };
    adjustment: InventoryAdjustmentDTO;
  } | null = null;

  try {
    await session.withTransaction(async () => {
      const product = await ProductModel.findById(input.productId).session(session);
      if (!product) {
        throw ApiError.notFound("Product not found", "PRODUCT_NOT_FOUND");
      }

      const currentVariant = product.variants.find(
        (v) => v.variantId === input.variantId
      );
      if (!currentVariant) {
        throw ApiError.notFound("Product variant not found", "VARIANT_NOT_FOUND");
      }
      if (!currentVariant.isActive) {
        throw ApiError.conflict(
          "Cannot adjust stock for an inactive variant",
          "VARIANT_INACTIVE"
        );
      }

      let updatedProduct = null;
      let quantityBefore = currentVariant.stockQuantity;
      let quantityAfter = currentVariant.stockQuantity;

      if (input.adjustmentType === "add") {
        if (currentVariant.stockQuantity + input.quantity > MAX_INVENTORY_QUANTITY) {
          throw ApiError.badRequest(
            `Resulting stock cannot exceed ${MAX_INVENTORY_QUANTITY}`,
            "MAX_INVENTORY_EXCEEDED"
          );
        }

        updatedProduct = await ProductModel.findOneAndUpdate(
          {
            _id: product._id,
            variants: {
              $elemMatch: {
                variantId: currentVariant.variantId,
                isActive: true,
                stockQuantity: { $lte: MAX_INVENTORY_QUANTITY - input.quantity },
              },
            },
          },
          { $inc: { "variants.$.stockQuantity": input.quantity } },
          { session, returnDocument: "after" }
        );

        if (!updatedProduct) {
          throw ApiError.conflict(
            "Unable to add stock due to concurrent update or limit",
            "INVENTORY_CONFLICT"
          );
        }

        const updatedVar = updatedProduct.variants.find(
          (v) => v.variantId === currentVariant.variantId
        )!;
        quantityAfter = updatedVar.stockQuantity;
        quantityBefore = quantityAfter - input.quantity;
      } else if (input.adjustmentType === "remove") {
        updatedProduct = await ProductModel.findOneAndUpdate(
          {
            _id: product._id,
            variants: {
              $elemMatch: {
                variantId: currentVariant.variantId,
                isActive: true,
                stockQuantity: { $gte: input.quantity },
              },
            },
          },
          { $inc: { "variants.$.stockQuantity": -input.quantity } },
          { session, returnDocument: "after" }
        );

        if (!updatedProduct) {
          throw ApiError.conflict(
            "Insufficient stock available for removal",
            "INSUFFICIENT_STOCK",
            { availableStock: currentVariant.stockQuantity }
          );
        }

        const updatedVar = updatedProduct.variants.find(
          (v) => v.variantId === currentVariant.variantId
        )!;
        quantityAfter = updatedVar.stockQuantity;
        quantityBefore = quantityAfter + input.quantity;
      } else {
        // "set": conditional compare-and-swap on expected stockQuantity
        const expectedBefore =
          input.expectedQuantityBefore ?? currentVariant.stockQuantity;

        updatedProduct = await ProductModel.findOneAndUpdate(
          {
            _id: product._id,
            variants: {
              $elemMatch: {
                variantId: currentVariant.variantId,
                isActive: true,
                stockQuantity: expectedBefore,
              },
            },
          },
          { $set: { "variants.$.stockQuantity": input.quantity } },
          { session, returnDocument: "after" }
        );

        if (!updatedProduct) {
          throw ApiError.conflict(
            "Stock quantity changed concurrently; please refresh and retry",
            "INVENTORY_CONFLICT"
          );
        }

        quantityBefore = expectedBefore;
        quantityAfter = input.quantity;
      }

      const [adjustmentDoc] = await InventoryAdjustmentModel.create(
        [
          {
            product: product._id,
            variantId: currentVariant.variantId,
            sku: currentVariant.sku,
            adjustmentType: input.adjustmentType,
            quantityBefore,
            adjustmentQuantity: input.quantity,
            quantityAfter,
            reason: input.reason,
            ...(input.reference ? { reference: input.reference } : {}),
            ...(input.note ? { note: input.note } : {}),
            adminUser: new Types.ObjectId(adminUserId),
          },
        ],
        { session }
      );

      result = {
        variant: {
          productId: product._id.toString(),
          variantId: currentVariant.variantId,
          sku: currentVariant.sku,
          stockQuantity: quantityAfter,
        },
        adjustment: {
          id: adjustmentDoc._id.toString(),
          productId: adjustmentDoc.product.toString(),
          variantId: adjustmentDoc.variantId,
          sku: adjustmentDoc.sku,
          adjustmentType: adjustmentDoc.adjustmentType,
          quantityBefore: adjustmentDoc.quantityBefore,
          adjustmentQuantity: adjustmentDoc.adjustmentQuantity,
          quantityAfter: adjustmentDoc.quantityAfter,
          reason: adjustmentDoc.reason,
          ...(adjustmentDoc.reference ? { reference: adjustmentDoc.reference } : {}),
          ...(adjustmentDoc.note ? { note: adjustmentDoc.note } : {}),
          adminUserId: adjustmentDoc.adminUser.toString(),
          createdAt: adjustmentDoc.createdAt.toISOString(),
        },
      };
    });
  } catch (error) {
    if (isTransactionUnsupportedError(error)) {
      throw ApiError.internal(
        "Transactional inventory adjustment is unavailable",
        "TRANSACTION_UNAVAILABLE"
      );
    }
    throw error;
  } finally {
    await session.endSession();
  }

  return result!;
}
