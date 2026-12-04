export interface ProductVariant {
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

export interface Product {
  id: string;
  slug?: string;
  name: string;
  subtitle?: string;
  description?: string;
  category: string;
  categorySlug?: string;
  subCategorySlug?: string;
  price: number;
  originalPrice?: number;
  isPriceApproved?: boolean;
  pricePaise?: number | null;
  originalPricePaise?: number | null;
  rating?: number;
  reviewCount?: number;
  images: string[];
  materials?: string[];
  inStock?: boolean;
  isNewArrival?: boolean;
  isBestseller?: boolean;
  colors?: {
    name: string;
    hex: string;
    image?: string;
  }[];
  variants?: ProductVariant[];
  dimensions?: string;
  specs?: Record<string, string>;
  careInstructions?: string;
  origin?: string;
  leadTime?: string;
}

export interface CategoryChild {
  name: string;
  slug: string;
  description?: string;
}

export interface Category {
  id: string;
  name: string;
  slug: string;
  description: string;
  image: string;
  itemCount: number;
  children?: CategoryChild[];
}
