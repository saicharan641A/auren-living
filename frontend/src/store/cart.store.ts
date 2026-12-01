"use client";

import { useSyncExternalStore } from "react";
import { create } from "zustand";
import { persist, createJSONStorage } from "zustand/middleware";
import { Product } from "@/types/product.types";
import { ACTIVE_BRAND_ID } from "@/theme/registry";

export const FREE_WHITE_GLOVE_THRESHOLD = 2500;
export const STANDARD_WHITE_GLOVE_FEE = 185;

export interface CartSelectedColor {
  name: string;
  hex: string;
}

export interface CartItem {
  cartItemId: string;
  productId: string;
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
  amount: number;
  isFree: boolean;
  remainingForFree: number;
  threshold: number;
  label: string;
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

export function calculateShippingEstimate(subtotal: number): ShippingEstimate {
  if (subtotal <= 0) {
    return {
      amount: 0,
      isFree: false,
      remainingForFree: FREE_WHITE_GLOVE_THRESHOLD,
      threshold: FREE_WHITE_GLOVE_THRESHOLD,
      label: "White-Glove Courier",
    };
  }

  if (subtotal >= FREE_WHITE_GLOVE_THRESHOLD) {
    return {
      amount: 0,
      isFree: true,
      remainingForFree: 0,
      threshold: FREE_WHITE_GLOVE_THRESHOLD,
      label: "Complimentary White-Glove Installation",
    };
  }

  return {
    amount: STANDARD_WHITE_GLOVE_FEE,
    isFree: false,
    remainingForFree: FREE_WHITE_GLOVE_THRESHOLD - subtotal,
    threshold: FREE_WHITE_GLOVE_THRESHOLD,
    label: "Insured White-Glove Courier",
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
