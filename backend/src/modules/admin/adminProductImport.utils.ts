import { ApiError } from "../../utils/apiError.js";
import { formatCsvRow } from "./adminExport.utils.js";
import type { ProductImportErrorEntry } from "./productImportJob.model.js";

export const MAX_CSV_BYTES = 5 * 1024 * 1024; // 5 MB
export const MAX_CSV_ROWS = 5000;
export const MAX_CSV_COLUMNS = 80;
export const MAX_CSV_CELL_CHARS = 32768;

export const IMPORT_TARGET_FIELDS = [
  "productName",
  "slug",
  "description",
  "category",
  "brand",
  "productStatus",
  "productImages",
  "primaryImage",
  "variantName",
  "sku",
  "variantAttributes",
  "sellingPrice",
  "originalPrice",
  "stockQuantity",
  "productSpecifications",
  "seoTitle",
  "seoDescription",
  "priceApproved",
] as const;

export type ImportTargetField = (typeof IMPORT_TARGET_FIELDS)[number];

export type ColumnMapping = Partial<Record<ImportTargetField, string>>;

export const TEMPLATE_COLUMNS: Array<{
  header: string;
  field: ImportTargetField;
  required: boolean;
  description: string;
}> = [
  { header: "product_name", field: "productName", required: true, description: "Product display name (repeat per variant row)" },
  { header: "slug", field: "slug", required: false, description: "URL slug (auto-generated from product_name if omitted)" },
  { header: "description", field: "description", required: true, description: "Full product description" },
  { header: "category", field: "category", required: true, description: "Category name, slug, or ID" },
  { header: "brand", field: "brand", required: false, description: "Brand or studio line (saved to specifications)" },
  { header: "product_status", field: "productStatus", required: false, description: "draft | published | archived" },
  { header: "primary_image", field: "primaryImage", required: false, description: "Primary image URL (placed first)" },
  { header: "product_images", field: "productImages", required: true, description: "Pipe-separated (|) image URLs" },
  { header: "variant_name", field: "variantName", required: true, description: "Variant finish/size name" },
  { header: "sku", field: "sku", required: true, description: "Unique SKU per variant" },
  { header: "variant_attributes", field: "variantAttributes", required: false, description: "Key:Value pairs (e.g. color:Natural Teak; hex:#B08D57; material:Teak; size:140x40cm)" },
  { header: "selling_price", field: "sellingPrice", required: false, description: "INR price in rupees (e.g. 24990)" },
  { header: "original_price", field: "originalPrice", required: false, description: "Compare-at INR price (> selling_price)" },
  { header: "price_approved", field: "priceApproved", required: false, description: "true | false (true requires selling_price > 0)" },
  { header: "stock_quantity", field: "stockQuantity", required: true, description: "Non-negative integer stock" },
  { header: "product_specifications", field: "productSpecifications", required: false, description: "Semicolon-separated Key:Value pairs (e.g. Dimensions:140x40x45cm; Weight:18.5kg; Origin:Jodhpur)" },
  { header: "seo_title", field: "seoTitle", required: false, description: "SEO meta title (max 160 chars)" },
  { header: "seo_description", field: "seoDescription", required: false, description: "SEO meta description (max 320 chars)" },
];

const HEADER_ALIASES: Record<ImportTargetField, string[]> = {
  productName: ["product_name", "productname", "name", "title", "product"],
  slug: ["slug", "url_slug", "handle"],
  description: ["description", "desc", "product_description", "details"],
  category: ["category", "category_name", "category_slug", "collection"],
  brand: ["brand", "maker", "studio"],
  productStatus: ["product_status", "status", "publish_status", "visibility"],
  primaryImage: ["primary_image", "main_image", "featured_image", "hero_image"],
  productImages: ["product_images", "images", "gallery_images", "image_urls"],
  variantName: ["variant_name", "variant", "finish", "option_name"],
  sku: ["sku", "variant_sku", "item_sku"],
  variantAttributes: ["variant_attributes", "attributes", "variant_attrs", "color"],
  sellingPrice: ["selling_price", "price", "price_inr", "sale_price"],
  originalPrice: ["original_price", "mrp", "compare_at_price", "list_price"],
  priceApproved: ["price_approved", "is_price_approved", "approved"],
  stockQuantity: ["stock_quantity", "stock", "qty", "quantity", "inventory"],
  productSpecifications: ["product_specifications", "specifications", "specs"],
  seoTitle: ["seo_title", "meta_title"],
  seoDescription: ["seo_description", "meta_description"],
};

export function normalizeHeaderName(raw: string): string {
  return raw
    .trim()
    .toLowerCase()
    .replace(/[\s-]+/g, "_")
    .replace(/[^a-z0-9_]/g, "");
}

export function autoDetectColumnMapping(headers: string[]): ColumnMapping {
  const mapping: ColumnMapping = {};
  const normalizedToOriginal = new Map<string, string>();
  for (const h of headers) {
    const norm = normalizeHeaderName(h);
    if (norm && !normalizedToOriginal.has(norm)) {
      normalizedToOriginal.set(norm, h);
    }
  }

  for (const field of IMPORT_TARGET_FIELDS) {
    const aliases = HEADER_ALIASES[field];
    for (const alias of aliases) {
      const matched = normalizedToOriginal.get(alias);
      if (matched) {
        mapping[field] = matched;
        break;
      }
    }
  }
  return mapping;
}

export interface ParsedCsvResult {
  headers: string[];
  rows: Array<{ rowNumber: number; values: Record<string, string> }>;
}

/**
 * Bounded RFC-4180 CSV parser that handles quoted fields, escaped quotes (""),
 * CRLF/LF newlines, BOM stripping, and protects against malformed/unclosed quotes
 * or oversized files.
 */
export function parseCsvSafely(rawText: string): ParsedCsvResult {
  if (typeof rawText !== "string" || rawText.trim().length === 0) {
    throw ApiError.badRequest("CSV file is empty.", "EMPTY_CSV");
  }
  if (Buffer.byteLength(rawText, "utf8") > MAX_CSV_BYTES) {
    throw ApiError.badRequest(
      "CSV file exceeds maximum allowed size of 5 MB.",
      "CSV_TOO_LARGE"
    );
  }

  const text = rawText.charCodeAt(0) === 0xfeff ? rawText.slice(1) : rawText;

  const records: string[][] = [];
  let currentRow: string[] = [];
  let currentCell = "";
  let inQuotes = false;

  for (let i = 0; i < text.length; i++) {
    const ch = text[i];

    if (inQuotes) {
      if (ch === '"') {
        if (i + 1 < text.length && text[i + 1] === '"') {
          currentCell += '"';
          i += 1;
        } else {
          inQuotes = false;
        }
      } else {
        currentCell += ch;
      }
    } else {
      if (ch === '"') {
        if (currentCell.length > 0) {
          throw ApiError.badRequest(
            "Malformed CSV: unexpected quote inside unquoted field.",
            "MALFORMED_CSV"
          );
        }
        inQuotes = true;
      } else if (ch === ",") {
        currentRow.push(currentCell);
        currentCell = "";
        if (currentRow.length > MAX_CSV_COLUMNS) {
          throw ApiError.badRequest(
            `CSV exceeds maximum column limit of ${MAX_CSV_COLUMNS}.`,
            "CSV_TOO_MANY_COLUMNS"
          );
        }
      } else if (ch === "\r" || ch === "\n") {
        if (ch === "\r" && i + 1 < text.length && text[i + 1] === "\n") {
          i += 1;
        }
        currentRow.push(currentCell);
        currentCell = "";
        if (currentRow.some((cell) => cell.trim().length > 0)) {
          records.push(currentRow);
          if (records.length > MAX_CSV_ROWS + 1) {
            throw ApiError.badRequest(
              `CSV exceeds maximum row limit of ${MAX_CSV_ROWS} data rows.`,
              "CSV_TOO_MANY_ROWS"
            );
          }
        }
        currentRow = [];
      } else {
        currentCell += ch;
      }
    }

    if (currentCell.length > MAX_CSV_CELL_CHARS) {
      throw ApiError.badRequest(
        "CSV cell exceeds maximum character length.",
        "CSV_CELL_TOO_LARGE"
      );
    }
  }

  if (inQuotes) {
    throw ApiError.badRequest(
      "Malformed CSV: unclosed quoted field at end of file.",
      "MALFORMED_CSV"
    );
  }

  if (currentCell.length > 0 || currentRow.length > 0) {
    currentRow.push(currentCell);
    if (currentRow.some((cell) => cell.trim().length > 0)) {
      records.push(currentRow);
    }
  }

  if (records.length < 2) {
    throw ApiError.badRequest(
      "CSV must include a header row and at least one data row.",
      "CSV_NO_DATA_ROWS"
    );
  }

  const rawHeaders = records[0].map((h) => h.trim());
  if (rawHeaders.some((h) => h.length === 0)) {
    throw ApiError.badRequest(
      "CSV header row contains empty column names.",
      "MALFORMED_CSV_HEADER"
    );
  }

  const headerSet = new Set<string>();
  for (const h of rawHeaders) {
    if (headerSet.has(h)) {
      throw ApiError.badRequest(
        `Duplicate CSV header column "${h}".`,
        "DUPLICATE_CSV_HEADER"
      );
    }
    headerSet.add(h);
  }

  const rows: ParsedCsvResult["rows"] = [];
  for (let r = 1; r < records.length; r++) {
    const rec = records[r];
    const values: Record<string, string> = {};
    for (let c = 0; c < rawHeaders.length; c++) {
      values[rawHeaders[c]] = (rec[c] ?? "").trim();
    }
    rows.push({ rowNumber: r + 1, values });
  }

  return { headers: rawHeaders, rows };
}

export function generateProductImportTemplateCsv(): string {
  const headers = TEMPLATE_COLUMNS.map((c) => c.header);
  const sampleRow1 = [
    "Vana Solid Teak Dining Chair",
    "vana-solid-teak-dining-chair",
    "Handcrafted solid Burma teak dining chair with sculpted backrest and woven cane seat.",
    "Dining Chairs",
    "AUREN Studio",
    "draft",
    "https://images.unsplash.com/photo-1567538096630-e0c55bd6374c?w=1200",
    "https://images.unsplash.com/photo-1567538096630-e0c55bd6374c?w=1200|https://images.unsplash.com/photo-1503602642458-232111445657?w=1200",
    "Natural Honey Teak",
    "AUR-DCH-101-NAT",
    "color:Natural Honey Teak; hex:#B08D57; material:Burma Teak; size:52x54x81cm",
    "18500",
    "22000",
    "true",
    "12",
    "Dimensions:52 x 54 x 81 cm; Weight:8.5 kg; Origin:Jodhpur, Rajasthan",
    "Vana Solid Teak Dining Chair | AUREN LIVING",
    "Handcrafted solid Burma teak dining chair with natural cane webbing.",
  ];
  const sampleRow2 = [
    "Vana Solid Teak Dining Chair",
    "vana-solid-teak-dining-chair",
    "Handcrafted solid Burma teak dining chair with sculpted backrest and woven cane seat.",
    "Dining Chairs",
    "AUREN Studio",
    "draft",
    "https://images.unsplash.com/photo-1567538096630-e0c55bd6374c?w=1200",
    "https://images.unsplash.com/photo-1567538096630-e0c55bd6374c?w=1200|https://images.unsplash.com/photo-1503602642458-232111445657?w=1200",
    "Smoked Walnut Stain",
    "AUR-DCH-101-WAL",
    "color:Smoked Walnut; hex:#4A3728; material:Burma Teak; size:52x54x81cm",
    "19500",
    "23000",
    "true",
    "8",
    "Dimensions:52 x 54 x 81 cm; Weight:8.5 kg; Origin:Jodhpur, Rajasthan",
    "Vana Solid Teak Dining Chair | AUREN LIVING",
    "Handcrafted solid Burma teak dining chair with natural cane webbing.",
  ];
  const sampleRow3 = [
    "Aranya Travertine Coffee Table",
    "aranya-travertine-coffee-table",
    "Low-profile coffee table crafted with honed natural travertine slab and solid ash legs.",
    "Coffee Tables",
    "AUREN Atelier",
    "draft",
    "https://images.unsplash.com/photo-1533090481720-856c6e3c1fdc?w=1200",
    "https://images.unsplash.com/photo-1533090481720-856c6e3c1fdc?w=1200",
    "Honed Beige Travertine",
    "AUR-CTB-202-TRV",
    "color:Beige Travertine; hex:#D8CFC2; material:Travertine & Ash; size:120x65x36cm",
    "42000",
    "48000",
    "true",
    "5",
    "Dimensions:120 x 65 x 36 cm; Weight:34 kg; Origin:Kishangarh & Jodhpur",
    "Aranya Travertine Coffee Table | AUREN LIVING",
    "Natural honed travertine coffee table with solid ash wood base.",
  ];

  return (
    formatCsvRow(headers) +
    formatCsvRow(sampleRow1) +
    formatCsvRow(sampleRow2) +
    formatCsvRow(sampleRow3)
  );
}

export function generateImportErrorsCsv(errors: ProductImportErrorEntry[]): string {
  const header = formatCsvRow(["Row Number", "SKU", "Slug", "Field", "Error Reason"]);
  const lines = errors.map((e) =>
    formatCsvRow([
      e.rowNumber,
      e.sku ?? "",
      e.slug ?? "",
      e.field ?? "",
      e.message,
    ])
  );
  return header + lines.join("");
}
