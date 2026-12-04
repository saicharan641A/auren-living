"use client";

import { useSyncExternalStore } from "react";
import { create } from "zustand";
import { isBackendObjectId, paiseToRupees } from "@/lib/api";
import {
  addBackendCartItem,
  clearBackendCart,
  fetchCart,
  removeBackendCartItem,
  updateBackendCartItem,
  type CartDTO,
  type CartItemDTO,
} from "@/lib/cart-api";
import { getPurchasableVariant } from "@/lib/catalog-api";
import { Product } from "@/types/product.types";
import { activeTheme } from "@/theme/registry";
import type { CommerceConfig } from "@/theme/types";

export interface CartSelectedColor {
  name: string;
  hex: string;
}

export interface CartItem {
  cartItemId: string;
  productId: string;
  variantId?: string;
  slug?: string;
  name: string;
  subtitle?: string;
  category: string;
  price: number;
  originalPrice?: number;
  image: string;
  quantity: number;
  selectedColor?: CartSelectedColor;
  materials?: string[];
  dimensions?: string;
  leadTime?: string;
  stockQuantity?: number;
  inStock?: boolean;
  isAvailable?: boolean;
  isPriceApproved?: boolean;
  pricePaise?: number | null;
}

export interface ShippingEstimate {
  isConfigured: boolean;
  amount: number | null;
  isFree: boolean;
  remainingForFree: number | null;
  threshold: number | null;
  label: string;
  pendingLabel: string;
  pendingNote: string;
}

export interface TaxEstimate {
  isConfigured: boolean;
  amount: number | null;
  rate: number | null;
  label: string;
  pendingLabel: string;
  pendingNote: string;
}

export interface CartActionResult {
  ok: boolean;
  error?: string;
}

interface CartState {
  items: CartItem[];
  hasUnapprovedPrices: boolean;
  subtotalPaise: number | null;
  isLoading: boolean;
  isMutating: boolean;
  hasLoaded: boolean;
  error: string | null;
  applyBackendCart: (dto: CartDTO) => void;
  syncFromBackend: () => Promise<void>;
  addItem: (
    product: Product,
    quantity?: number,
    selectedColorName?: string,
    variantId?: string
  ) => Promise<CartActionResult>;
  removeItem: (cartItemId: string) => Promise<CartActionResult>;
  updateQuantity: (
    cartItemId: string,
    quantity: number
  ) => Promise<CartActionResult>;
  clearCart: () => Promise<CartActionResult>;
  clearError: () => void;
}

const emptySubscribe = () => () => {};

/**
 * SSR-safe hydration check using React 19 useSyncExternalStore.
 */
export function useHasHydrated(): boolean {
  return useSyncExternalStore(
    emptySubscribe,
    () => true,
    () => false
  );
}

export function buildCartItemId(
  productId: string,
  colorName?: string
): string {
  return `${productId}::${colorName || "default"}`;
}

export function getCartSubtotal(items: CartItem[]): number {
  return items.reduce((sum, item) => sum + item.price * item.quantity, 0);
}

export function getCartSavings(items: CartItem[]): number {
  return items.reduce((sum, item) => {
    if (item.originalPrice && item.originalPrice > item.price) {
      return sum + (item.originalPrice - item.price) * item.quantity;
    }
    return sum;
  }, 0);
}

export function getCartItemCount(items: CartItem[]): number {
  return items.reduce((sum, item) => sum + item.quantity, 0);
}

export function calculateShippingEstimate(
  subtotal: number,
  commerce: CommerceConfig = activeTheme.commerce
): ShippingEstimate {
  const { shipping } = commerce;

  if (!shipping.isConfigured || shipping.standardFee === null) {
    return {
      isConfigured: false,
      amount: null,
      isFree: false,
      remainingForFree: null,
      threshold: shipping.freeShippingThreshold,
      label: shipping.label,
      pendingLabel: shipping.pendingLabel,
      pendingNote: shipping.pendingNote,
    };
  }

  const threshold = shipping.freeShippingThreshold;

  if (subtotal <= 0) {
    return {
      isConfigured: true,
      amount: 0,
      isFree: false,
      remainingForFree: threshold,
      threshold,
      label: shipping.label,
      pendingLabel: shipping.pendingLabel,
      pendingNote: shipping.pendingNote,
    };
  }

  if (threshold !== null && subtotal >= threshold) {
    return {
      isConfigured: true,
      amount: 0,
      isFree: true,
      remainingForFree: 0,
      threshold,
      label: "Complimentary White-Glove Installation",
      pendingLabel: "Complimentary",
      pendingNote: shipping.pendingNote,
    };
  }

  return {
    isConfigured: true,
    amount: shipping.standardFee,
    isFree: false,
    remainingForFree: threshold !== null ? threshold - subtotal : null,
    threshold,
    label: shipping.label,
    pendingLabel: shipping.pendingLabel,
    pendingNote: shipping.pendingNote,
  };
}

export function calculateTaxEstimate(
  subtotal: number,
  commerce: CommerceConfig = activeTheme.commerce
): TaxEstimate {
  const { tax } = commerce;

  if (!tax.isConfigured || tax.rate === null) {
    return {
      isConfigured: false,
      amount: null,
      rate: null,
      label: tax.label,
      pendingLabel: tax.pendingLabel,
      pendingNote: tax.pendingNote,
    };
  }

  return {
    isConfigured: true,
    amount: Math.round(subtotal * tax.rate),
    rate: tax.rate,
    label: tax.label,
    pendingLabel: tax.pendingLabel,
    pendingNote: tax.pendingNote,
  };
}

function mapCartItemDto(dto: CartItemDTO): CartItem {
  const price =
    dto.isPriceApproved && typeof dto.pricePaise === "number"
      ? paiseToRupees(dto.pricePaise)
      : 0;
  const originalPrice =
    dto.isPriceApproved &&
    typeof dto.originalPricePaise === "number" &&
    typeof dto.pricePaise === "number" &&
    dto.originalPricePaise > dto.pricePaise
      ? paiseToRupees(dto.originalPricePaise)
      : undefined;

  return {
    cartItemId: dto.cartItemId,
    productId: dto.productId,
    variantId: dto.variant.variantId,
    slug: dto.slug,
    name: dto.name,
    category: dto.category,
    price,
    originalPrice,
    image:
      dto.variant.image || "/brands/auren-living/logos/logo-mark.svg",
    quantity: dto.quantity,
    selectedColor: {
      name: dto.variant.name,
      hex: dto.variant.hex,
    },
    stockQuantity: dto.stockQuantity,
    inStock: dto.inStock,
    isAvailable: dto.isAvailable,
    isPriceApproved: dto.isPriceApproved,
    pricePaise: dto.pricePaise,
  };
}

let inflightSync: Promise<void> | null = null;

export const useCartStore = create<CartState>()((set, get) => ({
  items: [],
  hasUnapprovedPrices: false,
  subtotalPaise: 0,
  isLoading: false,
  isMutating: false,
  hasLoaded: false,
  error: null,

  applyBackendCart: (dto) => {
    set({
      items: dto.items.map(mapCartItemDto),
      hasUnapprovedPrices: dto.hasUnapprovedPrices,
      subtotalPaise: dto.subtotalPaise,
      hasLoaded: true,
      error: null,
    });
  },

  syncFromBackend: async () => {
    if (inflightSync) {
      return inflightSync;
    }

    set({ isLoading: true });
    inflightSync = (async () => {
      try {
        const dto = await fetchCart();
        get().applyBackendCart(dto);
      } catch (err) {
        set({
          hasLoaded: true,
          error:
            err instanceof Error
              ? err.message
              : "Unable to load your Sanctuary Bag.",
        });
      } finally {
        set({ isLoading: false });
        inflightSync = null;
      }
    })();

    return inflightSync;
  },

  addItem: async (product, quantity = 1, selectedColorName, variantId) => {
    const safeQty = Math.max(1, Math.floor(quantity));
    const resolvedVariant = variantId
      ? product.variants?.find((v) => v.variantId === variantId)
      : selectedColorName
      ? product.variants?.find((v) => v.name === selectedColorName)
      : getPurchasableVariant(product) ?? product.variants?.[0];

    if (!isBackendObjectId(product.id) || !resolvedVariant?.variantId) {
      const message =
        "This piece is missing a valid catalog configuration and cannot be added to your bag.";
      set({ error: message });
      return { ok: false, error: message };
    }

    set({ isMutating: true, error: null });
    try {
      const dto = await addBackendCartItem({
        productId: product.id,
        variantId: resolvedVariant.variantId,
        quantity: safeQty,
      });
      get().applyBackendCart(dto);
      return { ok: true };
    } catch (err) {
      const message =
        err instanceof Error
          ? err.message
          : "Unable to add this piece to your Sanctuary Bag.";
      set({ error: message });
      return { ok: false, error: message };
    } finally {
      set({ isMutating: false });
    }
  },

  updateQuantity: async (cartItemId, quantity) => {
    const nextQty = Math.floor(quantity);
    if (nextQty <= 0) {
      return get().removeItem(cartItemId);
    }

    set({ isMutating: true, error: null });
    try {
      const dto = await updateBackendCartItem(cartItemId, nextQty);
      get().applyBackendCart(dto);
      return { ok: true };
    } catch (err) {
      const message =
        err instanceof Error
          ? err.message
          : "Unable to update item quantity.";
      set({ error: message });
      return { ok: false, error: message };
    } finally {
      set({ isMutating: false });
    }
  },

  removeItem: async (cartItemId) => {
    set({ isMutating: true, error: null });
    try {
      const dto = await removeBackendCartItem(cartItemId);
      get().applyBackendCart(dto);
      return { ok: true };
    } catch (err) {
      const message =
        err instanceof Error
          ? err.message
          : "Unable to remove item from your Sanctuary Bag.";
      set({ error: message });
      return { ok: false, error: message };
    } finally {
      set({ isMutating: false });
    }
  },

  clearCart: async () => {
    set({ isMutating: true, error: null });
    try {
      const dto = await clearBackendCart();
      get().applyBackendCart(dto);
      return { ok: true };
    } catch (err) {
      const message =
        err instanceof Error
          ? err.message
          : "Unable to clear your Sanctuary Bag.";
      set({ error: message });
      return { ok: false, error: message };
    } finally {
      set({ isMutating: false });
    }
  },

  clearError: () => set({ error: null }),
}));
