import { apiRequest, paiseToRupees } from "./api";
import type { Category, Product, ProductVariant } from "@/types/product.types";

// ---------------------------------------------------------------------------
// Public Catalog API Contracts (Matches Backend Phase 2)
// ---------------------------------------------------------------------------

export interface PublicCategoriesResponse {
  categories: Category[];
}

export type PublicProductSortOption =
  | "featured"
  | "newest"
  | "price-asc"
  | "price-desc"
  | "rating";

export interface ListPublicProductsQuery {
  category?: string;
  subCategory?: string;
  minPricePaise?: number;
  maxPricePaise?: number;
  material?: string;
  onlyNew?: boolean;
  onlySale?: boolean;
  inStock?: boolean;
  q?: string;
  sort?: PublicProductSortOption;
  page?: number;
  limit?: number;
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
  variants: ProductVariant[];
}

export interface ProductDetailDTO extends ProductSummaryDTO {
  description: string;
  specs: Record<string, string>;
  careInstructions: string;
  origin: string;
  leadTime: string;
}

export interface CatalogFacetsDTO {
  categories: Array<{ name: string; slug: string; count: number }>;
  materials: string[];
}

export interface PublicProductsResponse {
  products: ProductSummaryDTO[];
  facets: CatalogFacetsDTO;
  pagination: {
    total: number;
    page: number;
    limit: number;
    totalPages: number;
  };
}

export interface PublicProductDetailResponse {
  product: ProductDetailDTO;
  relatedProducts: ProductSummaryDTO[];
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

export interface PublicSearchResponse {
  query: string;
  results: ProductSearchResultDTO[];
  popularSearches: string[];
}

// ---------------------------------------------------------------------------
// Mapping & Safety Helpers
// ---------------------------------------------------------------------------

export function mapProductSummaryToProduct(dto: ProductSummaryDTO): Product {
  const approved =
    dto.isPriceApproved === true && typeof dto.pricePaise === "number" && dto.pricePaise > 0;
  const approvedOriginal =
    approved &&
    typeof dto.originalPricePaise === "number" &&
    dto.originalPricePaise > (dto.pricePaise as number)
      ? paiseToRupees(dto.originalPricePaise)
      : undefined;

  return {
    id: dto.id,
    slug: dto.slug,
    name: dto.name,
    subtitle: dto.subtitle,
    category: dto.category,
    categorySlug: dto.categorySlug,
    subCategorySlug: dto.subCategorySlug,
    isPriceApproved: approved,
    pricePaise: approved ? dto.pricePaise : null,
    originalPricePaise: approved && approvedOriginal ? dto.originalPricePaise : null,
    price: approved ? paiseToRupees(dto.pricePaise as number) : 0,
    originalPrice: approvedOriginal,
    rating: dto.rating,
    reviewCount: dto.reviewCount,
    inStock: dto.inStock,
    isNewArrival: dto.isNewArrival,
    isBestseller: dto.isBestseller,
    images: dto.images,
    materials: dto.materials,
    dimensions: dto.dimensions,
    variants: dto.variants,
    colors: dto.variants.map((v) => ({
      name: v.name,
      hex: v.hex,
      ...(v.image ? { image: v.image } : {}),
    })),
  };
}

export function mapProductDetailToProduct(dto: ProductDetailDTO): Product {
  return {
    ...mapProductSummaryToProduct(dto),
    description: dto.description,
    specs: dto.specs,
    careInstructions: dto.careInstructions,
    origin: dto.origin,
    leadTime: dto.leadTime,
  };
}

export function isVariantPurchasable(variant: ProductVariant): boolean {
  return (
    variant.isActive &&
    variant.inStock &&
    variant.stockQuantity > 0 &&
    variant.isPriceApproved === true &&
    typeof variant.pricePaise === "number" &&
    variant.pricePaise > 0
  );
}

export function getPurchasableVariant(
  product: Product,
  preferredVariantId?: string
): ProductVariant | null {
  const variants = product.variants ?? [];
  if (preferredVariantId) {
    const match = variants.find((v) => v.variantId === preferredVariantId);
    if (match && isVariantPurchasable(match)) return match;
    return null;
  }
  return variants.find(isVariantPurchasable) ?? null;
}

export function isProductPurchasable(product: Product): boolean {
  if (product.variants && product.variants.length > 0) {
    return product.variants.some(isVariantPurchasable);
  }
  return (
    product.isPriceApproved === true &&
    typeof product.pricePaise === "number" &&
    product.pricePaise > 0 &&
    product.inStock !== false
  );
}

// ---------------------------------------------------------------------------
// API Functions
// ---------------------------------------------------------------------------

function buildQueryString(
  params?: Record<string, string | number | boolean | undefined>
): string {
  if (!params) return "";
  const searchParams = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (value !== undefined && value !== "") {
      searchParams.set(key, String(value));
    }
  }
  const qs = searchParams.toString();
  return qs ? `?${qs}` : "";
}

export async function getPublicCategories(
  options?: { includeChildren?: boolean },
  signal?: AbortSignal
): Promise<PublicCategoriesResponse> {
  const qs = buildQueryString({
    includeChildren:
      options?.includeChildren !== undefined
        ? String(options.includeChildren)
        : undefined,
  });
  return apiRequest<PublicCategoriesResponse>(`/categories${qs}`, {
    method: "GET",
    signal,
  });
}

export async function getPublicProducts(
  query?: ListPublicProductsQuery,
  signal?: AbortSignal
): Promise<PublicProductsResponse> {
  const qs = buildQueryString({
    category: query?.category,
    subCategory: query?.subCategory,
    minPricePaise: query?.minPricePaise,
    maxPricePaise: query?.maxPricePaise,
    material: query?.material,
    onlyNew: query?.onlyNew !== undefined ? String(query.onlyNew) : undefined,
    onlySale: query?.onlySale !== undefined ? String(query.onlySale) : undefined,
    inStock: query?.inStock !== undefined ? String(query.inStock) : undefined,
    q: query?.q,
    sort: query?.sort,
    page: query?.page,
    limit: query?.limit,
  });
  return apiRequest<PublicProductsResponse>(`/products${qs}`, {
    method: "GET",
    signal,
  });
}

export async function getPublicProductDetail(
  idOrSlug: string,
  relatedLimit = 4,
  signal?: AbortSignal
): Promise<PublicProductDetailResponse> {
  const qs = buildQueryString({ relatedLimit });
  return apiRequest<PublicProductDetailResponse>(
    `/products/${encodeURIComponent(idOrSlug)}${qs}`,
    {
      method: "GET",
      signal,
    }
  );
}

export async function searchPublicCatalog(
  q: string,
  limit = 6,
  signal?: AbortSignal
): Promise<PublicSearchResponse> {
  const qs = buildQueryString({ q, limit });
  return apiRequest<PublicSearchResponse>(`/search${qs}`, {
    method: "GET",
    signal,
  });
}
