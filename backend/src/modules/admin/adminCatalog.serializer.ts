import type { CategoryChild, CategoryDocument } from "../categories/category.model.js";
import type { ProductDocument, ProductVariant } from "../products/product.model.js";

export interface AdminCategoryDTO {
  id: string;
  name: string;
  slug: string;
  description: string;
  image: string;
  displayOrder: number;
  isFeatured: boolean;
  isActive: boolean;
  children: CategoryChild[];
  itemCount: number;
  createdAt: string;
  updatedAt: string;
}

export interface AdminProductDTO {
  id: string;
  name: string;
  slug: string;
  subtitle: string;
  description: string;
  category: {
    id: string;
    name: string;
    slug: string;
  } | null;
  subCategorySlug?: string;
  images: string[];
  materials: string[];
  dimensions: string;
  weight?: string;
  specs: Record<string, string>;
  careInstructions: string;
  origin: string;
  leadTime: string;
  seo?: {
    metaTitle?: string;
    metaDescription?: string;
    ogImage?: string;
  };
  rating: number;
  reviewCount: number;
  isNewArrival: boolean;
  isBestseller: boolean;
  isPublished: boolean;
  isActive: boolean;
  variants: ProductVariant[];
  createdAt: string;
  updatedAt: string;
}

export function serializeAdminCategory(
  doc: CategoryDocument,
  itemCount: number
): AdminCategoryDTO {
  return {
    id: doc._id.toString(),
    name: doc.name,
    slug: doc.slug,
    description: doc.description,
    image: doc.image,
    displayOrder: doc.displayOrder,
    isFeatured: doc.isFeatured,
    isActive: doc.isActive,
    children: (doc.children || []).map((c) => ({
      name: c.name,
      slug: c.slug,
      ...(c.description ? { description: c.description } : {}),
    })),
    itemCount,
    createdAt: doc.createdAt.toISOString(),
    updatedAt: doc.updatedAt.toISOString(),
  };
}

export function serializeAdminProduct(
  doc: ProductDocument,
  categoryDoc: Pick<CategoryDocument, "_id" | "name" | "slug"> | null
): AdminProductDTO {
  const specsObj: Record<string, string> = {};
  if (doc.specs instanceof Map) {
    for (const [k, v] of doc.specs.entries()) {
      specsObj[k] = v;
    }
  } else if (doc.specs && typeof doc.specs === "object") {
    for (const [k, v] of Object.entries(doc.specs as Record<string, string>)) {
      specsObj[k] = v;
    }
  }

  return {
    id: doc._id.toString(),
    name: doc.name,
    slug: doc.slug,
    subtitle: doc.subtitle,
    description: doc.description,
    category: categoryDoc
      ? {
          id: categoryDoc._id.toString(),
          name: categoryDoc.name,
          slug: categoryDoc.slug,
        }
      : null,
    ...(doc.subCategorySlug ? { subCategorySlug: doc.subCategorySlug } : {}),
    images: doc.images,
    materials: doc.materials,
    dimensions: doc.dimensions,
    ...(doc.weight ? { weight: doc.weight } : {}),
    specs: specsObj,
    careInstructions: doc.careInstructions,
    origin: doc.origin,
    leadTime: doc.leadTime,
    ...(doc.seo
      ? {
          seo: {
            ...(doc.seo.metaTitle ? { metaTitle: doc.seo.metaTitle } : {}),
            ...(doc.seo.metaDescription
              ? { metaDescription: doc.seo.metaDescription }
              : {}),
            ...(doc.seo.ogImage ? { ogImage: doc.seo.ogImage } : {}),
          },
        }
      : {}),
    rating: doc.rating,
    reviewCount: doc.reviewCount,
    isNewArrival: doc.isNewArrival,
    isBestseller: doc.isBestseller,
    isPublished: doc.isPublished,
    isActive: doc.isActive,
    variants: doc.variants.map((v) => ({
      variantId: v.variantId,
      sku: v.sku,
      name: v.name,
      ...(v.colorName ? { colorName: v.colorName } : {}),
      hex: v.hex,
      ...(v.image ? { image: v.image } : {}),
      pricePaise: v.pricePaise,
      originalPricePaise: v.originalPricePaise,
      isPriceApproved: v.isPriceApproved,
      stockQuantity: v.stockQuantity,
      isActive: v.isActive,
    })),
    createdAt: doc.createdAt.toISOString(),
    updatedAt: doc.updatedAt.toISOString(),
  };
}
