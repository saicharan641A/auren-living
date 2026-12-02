"use client";

import { useSyncExternalStore } from "react";
import { create } from "zustand";
import { persist, createJSONStorage } from "zustand/middleware";
import { Product } from "@/types/product.types";
import { ACTIVE_BRAND_ID, activeTheme } from "@/theme/registry";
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

interface CartState {
  items: CartItem[];
  addItem: (
    product: Product,
    quantity?: number,
    selectedColorName?: string
  ) => void;
  removeItem: (cartItemId: string) => void;
  updateQuantity: (cartItemId: string, quantity: number) => void;
  clearCart: () => void;
}

const emptySubscribe = () => () => {};

/**
 * SSR-safe hydration check using React 19 useSyncExternalStore
 * to prevent hydration mismatches with persisted localStorage state.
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

export const useCartStore = create<CartState>()(
  persist(
    (set) => ({
      items: [],

      addItem: (product, quantity = 1, selectedColorName) => {
        const safeQty = Math.max(1, Math.floor(quantity));
        const resolvedColorObj = selectedColorName
          ? product.colors?.find((c) => c.name === selectedColorName) || {
              name: selectedColorName,
              hex: "#8C7E72",
            }
          : product.colors?.[0];

        const cartItemId = buildCartItemId(product.id, resolvedColorObj?.name);
        const resolvedImage = resolvedColorObj?.image || product.images[0];

        set((state) => {
          const existingIndex = state.items.findIndex(
            (item) => item.cartItemId === cartItemId
          );

          if (existingIndex > -1) {
            const updatedItems = [...state.items];
            const existing = updatedItems[existingIndex];
            updatedItems[existingIndex] = {
              ...existing,
              quantity: Math.min(99, existing.quantity + safeQty),
            };
            return { items: updatedItems };
          }

          const newItem: CartItem = {
            cartItemId,
            productId: product.id,
            slug: product.slug,
            name: product.name,
            subtitle: product.subtitle,
            category: product.category,
            price: product.price,
            originalPrice: product.originalPrice,
            image: resolvedImage,
            quantity: Math.min(99, safeQty),
            selectedColor: resolvedColorObj
              ? { name: resolvedColorObj.name, hex: resolvedColorObj.hex }
              : undefined,
            materials: product.materials,
            dimensions: product.dimensions,
            leadTime: product.leadTime,
          };

          return { items: [...state.items, newItem] };
        });
      },

      removeItem: (cartItemId) =>
        set((state) => ({
          items: state.items.filter((item) => item.cartItemId !== cartItemId),
        })),

      updateQuantity: (cartItemId, quantity) =>
        set((state) => {
          const nextQty = Math.floor(quantity);
          if (nextQty <= 0) {
            return {
              items: state.items.filter(
                (item) => item.cartItemId !== cartItemId
              ),
            };
          }

          return {
            items: state.items.map((item) =>
              item.cartItemId === cartItemId
                ? { ...item, quantity: Math.min(99, nextQty) }
                : item
            ),
          };
        }),

      clearCart: () => set({ items: [] }),
    }),
    {
      name: `${ACTIVE_BRAND_ID}-cart-v1`,
      storage: createJSONStorage(() => localStorage),
    }
  )
);
