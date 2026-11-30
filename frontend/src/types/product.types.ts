export interface Product {
  id: string;
  name: string;
  subtitle?: string;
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
  }[];
  dimensions?: string;
}

export interface Category {
  id: string;
  name: string;
  slug: string;
  description: string;
  image: string;
  itemCount: number;
}
