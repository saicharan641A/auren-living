import { apiRequest } from "./api";
import type { ProductSummaryDTO } from "./catalog-api";

export interface WishlistDTO {
  productIds: string[];
  products: ProductSummaryDTO[];
}

export async function fetchWishlist(signal?: AbortSignal): Promise<WishlistDTO> {
  return apiRequest<WishlistDTO>("/wishlist", {
    method: "GET",
    signal,
  });
}

export async function addToBackendWishlist(
  productId: string
): Promise<WishlistDTO> {
  return apiRequest<WishlistDTO>(`/wishlist/${encodeURIComponent(productId)}`, {
    method: "POST",
  });
}

export async function removeFromBackendWishlist(
  productId: string
): Promise<WishlistDTO> {
  return apiRequest<WishlistDTO>(`/wishlist/${encodeURIComponent(productId)}`, {
    method: "DELETE",
  });
}

export async function clearBackendWishlist(): Promise<WishlistDTO> {
  return apiRequest<WishlistDTO>("/wishlist", {
    method: "DELETE",
  });
}
