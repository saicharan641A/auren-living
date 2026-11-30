export interface Product {
  id: string;
  slug?: string;
  name: string;
  subtitle?: string;
  description?: string;
  category: string;
  price: number;
  originalPrice?: number;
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
  dimensions?: string;
  specs?: Record<string, string>;
  careInstructions?: string;
  origin?: string;
  leadTime?: string;
}

export interface Category {
  id: string;
  name: string;
  slug: string;
  description: string;
  image: string;
  itemCount: number;
}
