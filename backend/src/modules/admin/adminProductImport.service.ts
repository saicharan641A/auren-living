import mongoose, { Types, type ClientSession } from "mongoose";
import { ApiError } from "../../utils/apiError.js";
import { CategoryModel, type CategoryDocument } from "../categories/category.model.js";
import { ProductModel, type ProductVariant } from "../products/product.model.js";
import {
  autoDetectColumnMapping,
  generateImportErrorsCsv,
  parseCsvSafely,
  type ColumnMapping,
} from "./adminProductImport.utils.js";
import type {
  ConfirmImportInput,
  ImportOptionsInput,
  PreviewImportInput,
} from "./adminProductImport.validator.js";
import { InventoryAdjustmentModel } from "./inventoryAdjustment.model.js";
import {
  ProductImportJobModel,
  type ProductImportErrorEntry,
  type ProductImportSummary,
} from "./productImportJob.model.js";

const MAX_STORED_ERRORS = 1000;

function slugify(value: string): string {
  return value
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 140);
}

function isValidImageUrl(url: string): boolean {
  if (url.startsWith("/uploads/")) return true;
  try {
    const parsed = new URL(url);
    return parsed.protocol === "http:" || parsed.protocol === "https:";
  } catch {
    return false;
  }
}

function parseBooleanFlag(raw: string): boolean | null {
  const norm = raw.trim().toLowerCase();
  if (!norm) return null;
  if (["true", "1", "yes", "y"].includes(norm)) return true;
  if (["false", "0", "no", "n"].includes(norm)) return false;
  return null;
}

function parseKeyValuePairs(raw: string): Record<string, string> {
  const result: Record<string, string> = {};
  if (!raw.trim()) return result;

  if (raw.trim().startsWith("{")) {
    try {
      const parsed = JSON.parse(raw) as Record<string, unknown>;
      for (const [k, v] of Object.entries(parsed)) {
        if (k.trim() && v !== undefined && v !== null) {
          result[k.trim()] = String(v).trim();
        }
      }
      return result;
    } catch {
      // Fall back to delimited Key:Value parsing
    }
  }

  const segments = raw.split(/[;|]/);
  for (const seg of segments) {
    const idx = seg.indexOf(":");
    const eqIdx = seg.indexOf("=");
    const sep = idx > 0 ? idx : eqIdx;
    if (sep > 0) {
      const k = seg.slice(0, sep).trim();
      const v = seg.slice(sep + 1).trim();
      if (k && v) {
        result[k] = v;
      }
    }
  }
  return result;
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

interface PreparedVariant {
  rowNumber: number;
  variant: ProductVariant;
}

interface PreparedProduct {
  action: "create" | "update" | "skip";
  existingProductId?: string;
  firstRowNumber: number;
  name: string;
  slug: string;
  description: string;
  categoryId: Types.ObjectId;
  categoryName: string;
  images: string[];
  materials: string[];
  dimensions: string;
  weight: string;
  origin: string;
  specs: Record<string, string>;
  seo?: {
    metaTitle?: string;
    metaDescription?: string;
  };
  isPublished: boolean;
  isActive: boolean;
  variants: PreparedVariant[];
}

export interface PreviewImportResult {
  summary: ProductImportSummary & {
    duplicateSkusInCsv: number;
    duplicateSkusInDb: number;
    missingRequiredFieldsCount: number;
    invalidPricesOrStockCount: number;
    invalidCategoriesCount: number;
    invalidImageUrlsCount: number;
  };
  errors: ProductImportErrorEntry[];
  previewProducts: Array<{
    name: string;
    slug: string;
    categoryName: string;
    action: "create" | "update" | "skip" | "error";
    variantCount: number;
    skus: string[];
    isPublished: boolean;
    firstRowNumber: number;
  }>;
  canConfirm: boolean;
}

function getCell(
  rowValues: Record<string, string>,
  mapping: ColumnMapping,
  field: keyof ColumnMapping
): string {
  const colName = mapping[field];
  if (!colName) return "";
  return (rowValues[colName] ?? "").trim();
}

async function analyzeAndPrepareImport(
  csvText: string,
  rawMapping: ColumnMapping,
  options: ImportOptionsInput
): Promise<{
  preview: PreviewImportResult;
  preparedProducts: PreparedProduct[];
}> {
  const parsed = parseCsvSafely(csvText);
  const autoMap = autoDetectColumnMapping(parsed.headers);
  const mapping: ColumnMapping = { ...autoMap, ...rawMapping };

  const errors: ProductImportErrorEntry[] = [];
  const pushError = (entry: ProductImportErrorEntry) => {
    errors.push(entry);
  };

  let duplicateSkusInCsv = 0;
  let duplicateSkusInDb = 0;
  let missingRequiredFieldsCount = 0;
  let invalidPricesOrStockCount = 0;
  let invalidCategoriesCount = 0;
  let invalidImageUrlsCount = 0;

  const categories = await CategoryModel.find({}).select("_id name slug");
  const categoryLookup = new Map<string, Pick<CategoryDocument, "_id" | "name" | "slug">>();
  for (const c of categories) {
    categoryLookup.set(c._id.toString().toLowerCase(), c);
    categoryLookup.set(c.slug.toLowerCase(), c);
    categoryLookup.set(c.name.trim().toLowerCase(), c);
  }

  // Group rows by slug (or slugified product name)
  const grouped = new Map<string, Array<{ rowNumber: number; values: Record<string, string> }>>();
  const rowErrorsByRow = new Set<number>();
  const seenSkusInCsv = new Set<string>();

  for (const row of parsed.rows) {
    const productName = getCell(row.values, mapping, "productName");
    const rawSlug = getCell(row.values, mapping, "slug");
    const slug = slugify(rawSlug || productName);
    const groupKey = slug || `__row_${row.rowNumber}`;
    const list = grouped.get(groupKey) ?? [];
    list.push(row);
    grouped.set(groupKey, list);
  }

  // Fetch existing products matching candidate slugs or SKUs
  const allCandidateSlugs = Array.from(grouped.keys()).filter((k) => !k.startsWith("__row_"));
  const allCandidateSkus: string[] = [];
  for (const row of parsed.rows) {
    const sku = getCell(row.values, mapping, "sku").toUpperCase();
    if (sku) allCandidateSkus.push(sku);
  }

  const existingDocs = await ProductModel.find({
    $or: [
      ...(allCandidateSlugs.length > 0 ? [{ slug: { $in: allCandidateSlugs } }] : []),
      ...(allCandidateSkus.length > 0 ? [{ "variants.sku": { $in: allCandidateSkus } }] : []),
    ],
  });

  const existingBySlug = new Map<string, (typeof existingDocs)[number]>();
  const existingBySku = new Map<string, (typeof existingDocs)[number]>();
  for (const doc of existingDocs) {
    existingBySlug.set(doc.slug.toLowerCase(), doc);
    for (const v of doc.variants) {
      existingBySku.set(v.sku.toUpperCase(), doc);
    }
  }

  const preparedProducts: PreparedProduct[] = [];
  const previewProducts: PreviewImportResult["previewProducts"] = [];

  for (const [groupKey, rows] of grouped.entries()) {
    const firstRow = rows[0];
    const name = getCell(firstRow.values, mapping, "productName");
    const rawSlug = getCell(firstRow.values, mapping, "slug");
    const slug = slugify(rawSlug || name);
    const description = getCell(firstRow.values, mapping, "description");
    const categoryRaw = getCell(firstRow.values, mapping, "category");
    const brand = getCell(firstRow.values, mapping, "brand");
    const statusRaw = getCell(firstRow.values, mapping, "productStatus").toLowerCase();
    const primaryImageRaw = getCell(firstRow.values, mapping, "primaryImage");
    const productImagesRaw = getCell(firstRow.values, mapping, "productImages");
    const specsRaw = getCell(firstRow.values, mapping, "productSpecifications");
    const seoTitle = getCell(firstRow.values, mapping, "seoTitle");
    const seoDescription = getCell(firstRow.values, mapping, "seoDescription");

    let productHasError = false;

    if (!name || name.length < 2) {
      productHasError = true;
      missingRequiredFieldsCount += 1;
      rowErrorsByRow.add(firstRow.rowNumber);
      pushError({
        rowNumber: firstRow.rowNumber,
        slug,
        field: "product_name",
        message: "Product name is required (at least 2 characters).",
      });
    }

    if (!slug || !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug)) {
      productHasError = true;
      missingRequiredFieldsCount += 1;
      rowErrorsByRow.add(firstRow.rowNumber);
      pushError({
        rowNumber: firstRow.rowNumber,
        slug,
        field: "slug",
        message: "Valid URL slug could not be derived from slug/product_name.",
      });
    }

    if (!description || description.length < 10) {
      productHasError = true;
      missingRequiredFieldsCount += 1;
      rowErrorsByRow.add(firstRow.rowNumber);
      pushError({
        rowNumber: firstRow.rowNumber,
        slug,
        field: "description",
        message: "Description is required (at least 10 characters).",
      });
    }

    const matchedCategory = categoryRaw
      ? categoryLookup.get(categoryRaw.trim().toLowerCase())
      : undefined;
    if (!matchedCategory) {
      productHasError = true;
      invalidCategoriesCount += 1;
      rowErrorsByRow.add(firstRow.rowNumber);
      pushError({
        rowNumber: firstRow.rowNumber,
        slug,
        field: "category",
        message: categoryRaw
          ? `Category "${categoryRaw}" does not match any existing category.`
          : "Category is required.",
      });
    }

    // Parse & validate images
    const rawImages: string[] = [];
    if (primaryImageRaw) rawImages.push(primaryImageRaw);
    if (productImagesRaw) {
      for (const part of productImagesRaw.split(/[|,]/)) {
        const trimmed = part.trim();
        if (trimmed && !rawImages.includes(trimmed)) {
          rawImages.push(trimmed);
        }
      }
    }

    const validImages: string[] = [];
    for (const imgUrl of rawImages) {
      if (isValidImageUrl(imgUrl)) {
        validImages.push(imgUrl);
      } else {
        invalidImageUrlsCount += 1;
        if (options.imageHandling === "require_valid") {
          productHasError = true;
          rowErrorsByRow.add(firstRow.rowNumber);
          pushError({
            rowNumber: firstRow.rowNumber,
            slug,
            field: "product_images",
            message: `Invalid image URL "${imgUrl}". Use http://, https://, or /uploads/...`,
          });
        }
      }
    }

    if (validImages.length === 0) {
      productHasError = true;
      if (rawImages.length === 0) {
        missingRequiredFieldsCount += 1;
      }
      rowErrorsByRow.add(firstRow.rowNumber);
      pushError({
        rowNumber: firstRow.rowNumber,
        slug,
        field: "product_images",
        message: "At least one valid product image URL is required.",
      });
    }

    // Parse specs + brand + dimensions + weight + origin
    const specsMap = parseKeyValuePairs(specsRaw);
    if (brand) {
      specsMap.Brand = brand;
    }
    const dimensions = specsMap.Dimensions || specsMap.dimensions || "";
    const weight = specsMap.Weight || specsMap.weight || "";
    const origin = specsMap.Origin || specsMap.origin || "";

    // Status resolution
    let isPublished = options.publishMode === "published";
    let isActive = true;
    if (statusRaw === "published") {
      isPublished = true;
      isActive = true;
    } else if (statusRaw === "draft") {
      isPublished = false;
      isActive = true;
    } else if (statusRaw === "archived" || statusRaw === "inactive") {
      isPublished = false;
      isActive = false;
    } else if (statusRaw) {
      productHasError = true;
      rowErrorsByRow.add(firstRow.rowNumber);
      pushError({
        rowNumber: firstRow.rowNumber,
        slug,
        field: "product_status",
        message: `Invalid product_status "${statusRaw}". Use draft, published, or archived.`,
      });
    }

    const preparedVariants: PreparedVariant[] = [];
    const materialsSet = new Set<string>();
    const existingSlugDoc = existingBySlug.get(slug);
    let matchedExistingDoc = existingSlugDoc;
    let action: "create" | "update" | "skip" = existingSlugDoc
      ? options.existingProductPolicy === "update"
        ? "update"
        : "skip"
      : "create";

    for (const row of rows) {
      const vName = getCell(row.values, mapping, "variantName");
      const sku = getCell(row.values, mapping, "sku").toUpperCase();
      const attrsRaw = getCell(row.values, mapping, "variantAttributes");
      const sellingPriceRaw = getCell(row.values, mapping, "sellingPrice");
      const originalPriceRaw = getCell(row.values, mapping, "originalPrice");
      const priceApprovedRaw = getCell(row.values, mapping, "priceApproved");
      const stockRaw = getCell(row.values, mapping, "stockQuantity");

      let rowHasError = false;

      if (!vName) {
        rowHasError = true;
        missingRequiredFieldsCount += 1;
        rowErrorsByRow.add(row.rowNumber);
        pushError({
          rowNumber: row.rowNumber,
          sku,
          slug,
          field: "variant_name",
          message: "Variant name is required.",
        });
      }

      if (!sku || !/^[A-Za-z0-9-]+$/.test(sku)) {
        rowHasError = true;
        missingRequiredFieldsCount += 1;
        rowErrorsByRow.add(row.rowNumber);
        pushError({
          rowNumber: row.rowNumber,
          sku,
          slug,
          field: "sku",
          message: sku
            ? `Invalid SKU "${sku}". Use letters, numbers, and hyphens only.`
            : "SKU is required.",
        });
      } else if (seenSkusInCsv.has(sku)) {
        rowHasError = true;
        duplicateSkusInCsv += 1;
        rowErrorsByRow.add(row.rowNumber);
        pushError({
          rowNumber: row.rowNumber,
          sku,
          slug,
          field: "sku",
          message: `Duplicate SKU "${sku}" appears multiple times in the CSV.`,
        });
      } else {
        seenSkusInCsv.add(sku);
      }

      // Check DB SKU conflict
      const existingSkuDoc = sku ? existingBySku.get(sku) : undefined;
      if (existingSkuDoc) {
        if (existingSlugDoc && existingSkuDoc._id.toString() !== existingSlugDoc._id.toString()) {
          rowHasError = true;
          duplicateSkusInDb += 1;
          rowErrorsByRow.add(row.rowNumber);
          pushError({
            rowNumber: row.rowNumber,
            sku,
            slug,
            field: "sku",
            message: `SKU "${sku}" already belongs to another product ("${existingSkuDoc.slug}").`,
          });
        } else if (options.duplicateSkuPolicy === "stop") {
          rowHasError = true;
          duplicateSkusInDb += 1;
          rowErrorsByRow.add(row.rowNumber);
          pushError({
            rowNumber: row.rowNumber,
            sku,
            slug,
            field: "sku",
            message: `SKU "${sku}" already exists in catalog (Duplicate SKU policy: Stop).`,
          });
        } else if (options.duplicateSkuPolicy === "skip") {
          action = "skip";
        } else if (options.duplicateSkuPolicy === "update") {
          matchedExistingDoc = existingSkuDoc;
          action = options.existingProductPolicy === "update" ? "update" : "skip";
        }
      }

      // Parse prices (INR -> integer paise)
      let pricePaise: number | null = null;
      if (sellingPriceRaw) {
        const cleaned = sellingPriceRaw.replace(/,/g, "");
        const num = Number(cleaned);
        if (!Number.isFinite(num) || num <= 0) {
          rowHasError = true;
          invalidPricesOrStockCount += 1;
          rowErrorsByRow.add(row.rowNumber);
          pushError({
            rowNumber: row.rowNumber,
            sku,
            slug,
            field: "selling_price",
            message: `Invalid selling price "${sellingPriceRaw}". Must be a positive INR number.`,
          });
        } else {
          pricePaise = Math.round(num * 100);
        }
      }

      let originalPricePaise: number | null = null;
      if (originalPriceRaw) {
        const cleaned = originalPriceRaw.replace(/,/g, "");
        const num = Number(cleaned);
        if (!Number.isFinite(num) || num <= 0) {
          rowHasError = true;
          invalidPricesOrStockCount += 1;
          rowErrorsByRow.add(row.rowNumber);
          pushError({
            rowNumber: row.rowNumber,
            sku,
            slug,
            field: "original_price",
            message: `Invalid original price "${originalPriceRaw}". Must be a positive INR number.`,
          });
        } else {
          originalPricePaise = Math.round(num * 100);
          if (pricePaise === null || originalPricePaise <= pricePaise) {
            rowHasError = true;
            invalidPricesOrStockCount += 1;
            rowErrorsByRow.add(row.rowNumber);
            pushError({
              rowNumber: row.rowNumber,
              sku,
              slug,
              field: "original_price",
              message: "Original price must be greater than selling price.",
            });
          }
        }
      }

      // Price approval enforcement
      const csvApproved = priceApprovedRaw ? parseBooleanFlag(priceApprovedRaw) : null;
      const isPriceApproved =
        csvApproved !== null ? csvApproved : options.priceApproval;
      if (isPriceApproved && (pricePaise === null || pricePaise <= 0)) {
        rowHasError = true;
        invalidPricesOrStockCount += 1;
        rowErrorsByRow.add(row.rowNumber);
        pushError({
          rowNumber: row.rowNumber,
          sku,
          slug,
          field: "selling_price",
          message: "Approved pricing requires a valid positive selling price.",
        });
      }

      // Stock quantity validation
      let stockQuantity = 0;
      if (!stockRaw) {
        rowHasError = true;
        missingRequiredFieldsCount += 1;
        rowErrorsByRow.add(row.rowNumber);
        pushError({
          rowNumber: row.rowNumber,
          sku,
          slug,
          field: "stock_quantity",
          message: "Stock quantity is required (integer >= 0).",
        });
      } else if (!/^\d+$/.test(stockRaw)) {
        rowHasError = true;
        invalidPricesOrStockCount += 1;
        rowErrorsByRow.add(row.rowNumber);
        pushError({
          rowNumber: row.rowNumber,
          sku,
          slug,
          field: "stock_quantity",
          message: `Invalid stock quantity "${stockRaw}". Must be a non-negative whole number.`,
        });
      } else {
        stockQuantity = Number.parseInt(stockRaw, 10);
      }

      // Attributes parsing
      const attrs = parseKeyValuePairs(attrsRaw);
      const colorName = attrs.color || attrs.Color || vName;
      const hexCandidate = attrs.hex || attrs.Hex || "#8B6F4E";
      const hex = /^#[0-9A-Fa-f]{6}$/.test(hexCandidate)
        ? hexCandidate
        : "#8B6F4E";
      if (attrs.material || attrs.Material) {
        materialsSet.add(attrs.material || attrs.Material);
      }

      if (rowHasError) {
        productHasError = true;
      } else {
        const variantId = slugify(vName || sku) || `variant-${row.rowNumber}`;
        preparedVariants.push({
          rowNumber: row.rowNumber,
          variant: {
            variantId,
            sku,
            name: vName,
            colorName,
            hex,
            pricePaise,
            originalPricePaise,
            isPriceApproved,
            stockQuantity,
            isActive: true,
          },
        });
      }
    }

    if (productHasError || !matchedCategory || preparedVariants.length === 0) {
      for (const row of rows) {
        rowErrorsByRow.add(row.rowNumber);
      }
      if (previewProducts.length < 50) {
        previewProducts.push({
          name: name || groupKey,
          slug,
          categoryName: matchedCategory?.name ?? (categoryRaw || "—"),
          action: "error",
          variantCount: rows.length,
          skus: rows
            .map((r) => getCell(r.values, mapping, "sku").toUpperCase())
            .filter(Boolean),
          isPublished,
          firstRowNumber: firstRow.rowNumber,
        });
      }
      continue;
    }

    preparedProducts.push({
      action,
      ...(matchedExistingDoc
        ? { existingProductId: matchedExistingDoc._id.toString() }
        : {}),
      firstRowNumber: firstRow.rowNumber,
      name,
      slug,
      description,
      categoryId: matchedCategory._id as Types.ObjectId,
      categoryName: matchedCategory.name,
      images: validImages,
      materials: Array.from(materialsSet),
      dimensions,
      weight,
      origin,
      specs: specsMap,
      ...(seoTitle || seoDescription
        ? {
            seo: {
              ...(seoTitle ? { metaTitle: seoTitle.slice(0, 160) } : {}),
              ...(seoDescription
                ? { metaDescription: seoDescription.slice(0, 320) }
                : {}),
            },
          }
        : {}),
      isPublished,
      isActive,
      variants: preparedVariants,
    });

    if (previewProducts.length < 50) {
      previewProducts.push({
        name,
        slug,
        categoryName: matchedCategory.name,
        action,
        variantCount: preparedVariants.length,
        skus: preparedVariants.map((v) => v.variant.sku),
        isPublished,
        firstRowNumber: firstRow.rowNumber,
      });
    }
  }

  const totalRows = parsed.rows.length;
  const invalidRows = rowErrorsByRow.size;
  const validRows = totalRows - invalidRows;

  const canConfirm =
    validRows > 0 &&
    (options.continueOnError || invalidRows === 0) &&
    !(options.duplicateSkuPolicy === "stop" && duplicateSkusInDb > 0);

  return {
    preview: {
      summary: {
        totalRows,
        productsDetected: grouped.size,
        variantsDetected: parsed.rows.length,
        validRows,
        invalidRows,
        createdCount: preparedProducts.filter((p) => p.action === "create").length,
        updatedCount: preparedProducts.filter((p) => p.action === "update").length,
        skippedCount: preparedProducts.filter((p) => p.action === "skip").length,
        errorCount: errors.length,
        duplicateSkusInCsv,
        duplicateSkusInDb,
        missingRequiredFieldsCount,
        invalidPricesOrStockCount,
        invalidCategoriesCount,
        invalidImageUrlsCount,
      },
      errors,
      previewProducts,
      canConfirm,
    },
    preparedProducts,
  };
}

export async function previewProductCsvImport(
  input: PreviewImportInput
): Promise<PreviewImportResult> {
  const { preview } = await analyzeAndPrepareImport(
    input.csvText,
    input.mapping as ColumnMapping,
    input.options
  );
  return preview;
}

export async function confirmProductCsvImport(
  input: ConfirmImportInput,
  adminUser: { id: string; email: string }
) {
  const existingJob = await ProductImportJobModel.findOne({
    idempotencyKey: input.idempotencyKey,
  });
  if (existingJob) {
    return {
      job: serializeImportJob(existingJob),
      idempotentReplay: true,
    };
  }

  const { preview, preparedProducts } = await analyzeAndPrepareImport(
    input.csvText,
    input.mapping as ColumnMapping,
    input.options
  );

  if (
    (!input.options.continueOnError && preview.summary.invalidRows > 0) ||
    (input.options.duplicateSkuPolicy === "stop" &&
      preview.summary.duplicateSkusInDb > 0)
  ) {
    const failedJob = await ProductImportJobModel.create({
      adminUserId: new Types.ObjectId(adminUser.id),
      adminEmail: adminUser.email,
      filename: input.filename,
      idempotencyKey: input.idempotencyKey,
      status: "failed",
      options: input.options,
      summary: {
        ...preview.summary,
        createdCount: 0,
        updatedCount: 0,
        skippedCount: preview.summary.totalRows,
        errorCount: preview.errors.length,
      },
      importErrors: preview.errors.slice(0, MAX_STORED_ERRORS),
    });

    throw ApiError.badRequest(
      "Import aborted due to validation errors or duplicate SKU policy.",
      "IMPORT_VALIDATION_FAILED",
      {
        jobId: failedJob._id.toString(),
        errors: preview.errors.slice(0, 50),
      }
    );
  }

  let createdCount = 0;
  let updatedCount = 0;
  let skippedCount = 0;
  const runtimeErrors: ProductImportErrorEntry[] = [...preview.errors];

  const executeWrites = async (session: ClientSession | null) => {
    for (const item of preparedProducts) {
      if (item.action === "skip") {
        skippedCount += 1;
        continue;
      }

      if (item.action === "create") {
        await new ProductModel({
          name: item.name,
          slug: item.slug,
          subtitle: "",
          description: item.description,
          category: item.categoryId,
          images: item.images,
          materials: item.materials,
          dimensions: item.dimensions,
          weight: item.weight,
          origin: item.origin,
          specs: item.specs,
          seo: item.seo,
          isPublished: item.isPublished,
          isActive: item.isActive,
          variants: item.variants.map((v) => v.variant),
        }).save(session ? { session } : undefined);
        createdCount += 1;
      } else if (item.action === "update" && item.existingProductId) {
        const doc = await ProductModel.findById(item.existingProductId).session(
          session
        );
        if (!doc) {
          skippedCount += 1;
          continue;
        }

        doc.name = item.name;
        doc.description = item.description;
        doc.category = item.categoryId;
        doc.images = item.images;
        if (item.materials.length > 0) doc.materials = item.materials;
        if (item.dimensions) doc.dimensions = item.dimensions;
        if (item.weight) doc.weight = item.weight;
        if (item.origin) doc.origin = item.origin;
        if (Object.keys(item.specs).length > 0) {
          doc.specs = new Map(Object.entries(item.specs));
        }
        if (item.seo) doc.seo = item.seo;
        doc.isPublished = item.isPublished;
        doc.isActive = item.isActive;

        const adjustmentsToLog: Array<{
          variantId: string;
          sku: string;
          before: number;
          after: number;
        }> = [];

        for (const incoming of item.variants) {
          const idx = doc.variants.findIndex(
            (existing) => existing.sku.toUpperCase() === incoming.variant.sku
          );
          if (idx >= 0) {
            const before = doc.variants[idx].stockQuantity;
            const after = incoming.variant.stockQuantity;
            const preservedVariantId =
              doc.variants[idx].variantId || incoming.variant.variantId;
            doc.variants[idx] = {
              ...incoming.variant,
              variantId: preservedVariantId,
            };
            if (before !== after) {
              adjustmentsToLog.push({
                variantId: doc.variants[idx].variantId,
                sku: doc.variants[idx].sku,
                before,
                after,
              });
            }
          } else {
            doc.variants.push(incoming.variant);
          }
        }

        await doc.save(session ? { session } : undefined);

        for (const adj of adjustmentsToLog) {
          await new InventoryAdjustmentModel({
            product: doc._id,
            variantId: adj.variantId,
            sku: adj.sku,
            adjustmentType: "set",
            quantityBefore: adj.before,
            adjustmentQuantity: Math.abs(adj.after - adj.before),
            quantityAfter: adj.after,
            reason: "Bulk CSV product import update",
            reference: input.idempotencyKey,
            adminUser: new Types.ObjectId(adminUser.id),
          }).save(session ? { session } : undefined);
        }

        updatedCount += 1;
      }
    }
  };

  const session = await mongoose.startSession();
  try {
    try {
      await session.withTransaction(async () => {
        await executeWrites(session);
      });
    } catch (txErr) {
      if (isTransactionUnsupportedError(txErr)) {
        createdCount = 0;
        updatedCount = 0;
        skippedCount = 0;
        await executeWrites(null);
      } else {
        throw txErr;
      }
    }
  } finally {
    await session.endSession();
  }

  const status =
    runtimeErrors.length > 0
      ? createdCount + updatedCount > 0
        ? "completed_with_errors"
        : "failed"
      : "completed";

  const job = await ProductImportJobModel.create({
    adminUserId: new Types.ObjectId(adminUser.id),
    adminEmail: adminUser.email,
    filename: input.filename,
    idempotencyKey: input.idempotencyKey,
    status,
    options: input.options,
    summary: {
      totalRows: preview.summary.totalRows,
      productsDetected: preview.summary.productsDetected,
      variantsDetected: preview.summary.variantsDetected,
      validRows: preview.summary.validRows,
      invalidRows: preview.summary.invalidRows,
      createdCount,
      updatedCount,
      skippedCount,
      errorCount: runtimeErrors.length,
    },
    importErrors: runtimeErrors.slice(0, MAX_STORED_ERRORS),
  });

  return {
    job: serializeImportJob(job),
    idempotentReplay: false,
  };
}

export function serializeImportJob(doc: InstanceType<typeof ProductImportJobModel>) {
  return {
    id: doc._id.toString(),
    filename: doc.filename,
    adminEmail: doc.adminEmail,
    status: doc.status,
    options: doc.options,
    summary: doc.summary,
    errors: doc.importErrors,
    createdAt: doc.createdAt.toISOString(),
  };
}

export async function listProductImportHistory(page: number, limit: number) {
  const skip = (page - 1) * limit;
  const [docs, total] = await Promise.all([
    ProductImportJobModel.find({})
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit),
    ProductImportJobModel.countDocuments({}),
  ]);

  return {
    items: docs.map(serializeImportJob),
    pagination: {
      page,
      limit,
      total,
      totalPages: Math.max(1, Math.ceil(total / limit)),
    },
  };
}

export async function getProductImportErrorCsv(jobId: string): Promise<{
  filename: string;
  csv: string;
}> {
  const job = await ProductImportJobModel.findById(jobId);
  if (!job) {
    throw ApiError.notFound("Import job not found", "IMPORT_JOB_NOT_FOUND");
  }
  const safeName = job.filename.replace(/[^a-zA-Z0-9._-]/g, "_").replace(/\.csv$/i, "");
  return {
    filename: `${safeName}-errors.csv`,
    csv: generateImportErrorsCsv(job.importErrors),
  };
}
