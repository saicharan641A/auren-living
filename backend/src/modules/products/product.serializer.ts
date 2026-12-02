import { isValidPaise } from "../../utils/money.js";
import type { ProductVariant } from "./product.model.js";

export interface PopulatedCategoryRef {
  _id: unknown;
  name: string;
  slug: string;
}

export interface ProductVariantDTO {
  variantId: string;
  sku: string;
  name: string;
  hex: string;
  image?: string;
  isPriceApproved: boolean;
  pricePaise: number | null;
  originalPricePaise: number | null;
  stockQuantity: number;
  inStock: boolean;
  isActive: boolean;
}

export interface ProductSummaryDTO {
  id: string;
  slug: string;
  name: string;
  subtitle: string;
  category: string;
  categorySlug: string;
  subCategorySlug?: string;
  isPriceApproved: boolean;
  pricePaise: number | null;
  originalPricePaise: number | null;
  rating: number;
  reviewCount: number;
  inStock: boolean;
  isNewArrival: boolean;
  isBestseller: boolean;
  images: string[];
  materials: string[];
  dimensions: string;
  variants: ProductVariantDTO[];
}

export interface ProductDetailDTO extends ProductSummaryDTO {
  description: string;
  specs: Record<string, string>;
  careInstructions: string;
  origin: string;
  leadTime: string;
}

export interface ProductSearchResultDTO {
  id: string;
  slug: string;
  name: string;
  category: string;
  isPriceApproved: boolean;
  pricePaise: number | null;
  image: string | null;
}

export interface SerializableProductInput {
  _id: unknown;
  slug: string;
  name: string;
  subtitle?: string;
  description?: string;
  categoryDoc?: PopulatedCategoryRef | null;
  category?: PopulatedCategoryRef | unknown;
  subCategorySlug?: string;
  rating?: number;
  reviewCount?: number;
  isNewArrival?: boolean;
  isBestseller?: boolean;
  images?: string[];
  materials?: string[];
  dimensions?: string;
  specs?: Map<string, string> | Record<string, string>;
  careInstructions?: string;
  origin?: string;
  leadTime?: string;
  variants?: ProductVariant[];
}

function serializeVariant(variant: ProductVariant): ProductVariantDTO {
  const approved =
    variant.isPriceApproved === true &&
    isValidPaise(variant.pricePaise, { allowZero: false });

  const validOriginal =
    approved &&
    isValidPaise(variant.originalPricePaise, { allowZero: false }) &&
    variant.originalPricePaise > (variant.pricePaise as number)
      ? variant.originalPricePaise
      : null;

  return {
    variantId: variant.variantId,
    sku: variant.sku,
    name: variant.name,
    hex: variant.hex,
    ...(variant.image ? { image: variant.image } : {}),
    isPriceApproved: approved,
    pricePaise: approved ? variant.pricePaise : null,
    originalPricePaise: validOriginal,
    stockQuantity: variant.stockQuantity,
    inStock: variant.isActive === true && variant.stockQuantity > 0,
    isActive: variant.isActive === true,
  };
}

/**
 * Derives top-level product pricing strictly from active variants.
 * If variants have mixed approval states or any active variant is unapproved,
 * top-level pricePaise and originalPricePaise remain null and isPriceApproved is false.
 */
function deriveTopLevelPricing(serializedVariants: ProductVariantDTO[]): {
  isPriceApproved: boolean;
  pricePaise: number | null;
  originalPricePaise: number | null;
  inStock: boolean;
} {
  const activeVariants = serializedVariants.filter((v) => v.isActive);
  const inStock = activeVariants.some((v) => v.stockQuantity > 0);

  if (activeVariants.length === 0) {
    return {
      isPriceApproved: false,
      pricePaise: null,
      originalPricePaise: null,
      inStock: false,
    };
  }

  const allActiveApproved = activeVariants.every(
    (v) => v.isPriceApproved && v.pricePaise !== null
  );

  if (!allActiveApproved) {
    return {
      isPriceApproved: false,
      pricePaise: null,
      originalPricePaise: null,
      inStock,
    };
  }

  let minVariant = activeVariants[0];
  for (const variant of activeVariants) {
    if ((variant.pricePaise as number) < (minVariant.pricePaise as number)) {
      minVariant = variant;
    }
  }

  return {
    isPriceApproved: true,
    pricePaise: minVariant.pricePaise,
    originalPricePaise: minVariant.originalPricePaise,
    inStock,
  };
}

function resolveCategoryInfo(doc: SerializableProductInput): {
  name: string;
  slug: string;
} {
  const cat = doc.categoryDoc || (doc.category as PopulatedCategoryRef | undefined);
  if (cat && typeof cat === "object" && "name" in cat && "slug" in cat) {
    return { name: cat.name, slug: cat.slug };
  }
  return { name: "", slug: "" };
}

function serializeSpecs(
  specs?: Map<string, string> | Record<string, string>
): Record<string, string> {
  if (!specs) return {};
  if (specs instanceof Map) {
    return Object.fromEntries(specs.entries());
  }
  return { ...specs };
}

export function serializeProductSummary(doc: SerializableProductInput): ProductSummaryDTO {
  const variants = (doc.variants || []).map(serializeVariant);
  const pricing = deriveTopLevelPricing(variants);
  const categoryInfo = resolveCategoryInfo(doc);

  return {
    id: String(doc._id),
    slug: doc.slug,
    name: doc.name,
    subtitle: doc.subtitle || "",
    category: categoryInfo.name,
    categorySlug: categoryInfo.slug,
    ...(doc.subCategorySlug ? { subCategorySlug: doc.subCategorySlug } : {}),
    isPriceApproved: pricing.isPriceApproved,
    pricePaise: pricing.pricePaise,
    originalPricePaise: pricing.originalPricePaise,
    rating: doc.rating ?? 0,
    reviewCount: doc.reviewCount ?? 0,
    inStock: pricing.inStock,
    isNewArrival: Boolean(doc.isNewArrival),
    isBestseller: Boolean(doc.isBestseller),
    images: doc.images || [],
    materials: doc.materials || [],
    dimensions: doc.dimensions || "",
    variants,
  };
}

export function serializeProductDetail(doc: SerializableProductInput): ProductDetailDTO {
  const summary = serializeProductSummary(doc);
  return {
    ...summary,
    description: doc.description || "",
    specs: serializeSpecs(doc.specs),
    careInstructions: doc.careInstructions || "",
    origin: doc.origin || "",
    leadTime: doc.leadTime || "",
  };
}

export function serializeProductSearchResult(
  doc: SerializableProductInput
): ProductSearchResultDTO {
  const summary = serializeProductSummary(doc);
  return {
    id: summary.id,
    slug: summary.slug,
    name: summary.name,
    category: summary.category,
    isPriceApproved: summary.isPriceApproved,
    pricePaise: summary.pricePaise,
    image: summary.images[0] || null,
  };
}
