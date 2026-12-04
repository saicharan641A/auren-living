import { apiRequest } from "./api";

export interface CartItemVariantDTO {
  variantId: string;
  sku: string;
  name: string;
  hex: string;
  image?: string;
}

export interface CartItemDTO {
  cartItemId: string;
  productId: string;
  slug: string;
  name: string;
  category: string;
  variant: CartItemVariantDTO;
  quantity: number;
  stockQuantity: number;
  inStock: boolean;
  isAvailable: boolean;
  isPriceApproved: boolean;
  pricePaise: number | null;
  originalPricePaise: number | null;
  lineTotalPaise: number | null;
}

export interface CartDTO {
  items: CartItemDTO[];
  itemCount: number;
  totalQuantity: number;
  currency: "INR";
  hasUnapprovedPrices: boolean;
  subtotalPaise: number | null;
  isInformationalSubtotal: true;
}

export interface MergeSkippedItem {
  productId: string;
  variantId: string;
  reason: "UNAVAILABLE" | "OUT_OF_STOCK";
}

export interface CartMergeResult {
  merged: boolean;
  addedCount: number;
  updatedCount: number;
  skippedItems: MergeSkippedItem[];
  cart: CartDTO;
}

export interface AddCartItemPayload {
  productId: string;
  variantId: string;
  quantity?: number;
}

export async function fetchCart(signal?: AbortSignal): Promise<CartDTO> {
  return apiRequest<CartDTO>("/cart", {
    method: "GET",
    signal,
  });
}

export async function addBackendCartItem(
  payload: AddCartItemPayload
): Promise<CartDTO> {
  return apiRequest<CartDTO>("/cart/items", {
    method: "POST",
    body: payload,
  });
}

export async function updateBackendCartItem(
  itemId: string,
  quantity: number
): Promise<CartDTO> {
  return apiRequest<CartDTO>(`/cart/items/${encodeURIComponent(itemId)}`, {
    method: "PATCH",
    body: { quantity },
  });
}

export async function removeBackendCartItem(itemId: string): Promise<CartDTO> {
  return apiRequest<CartDTO>(`/cart/items/${encodeURIComponent(itemId)}`, {
    method: "DELETE",
  });
}

export async function clearBackendCart(): Promise<CartDTO> {
  return apiRequest<CartDTO>("/cart", {
    method: "DELETE",
  });
}

export async function mergeBackendGuestCart(): Promise<CartMergeResult> {
  return apiRequest<CartMergeResult>("/cart/merge", {
    method: "POST",
  });
}
