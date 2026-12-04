"use client";

import { create } from "zustand";
import { ApiClientError } from "@/lib/api";
import { mapProductSummaryToProduct } from "@/lib/catalog-api";
import {
  addToBackendWishlist,
  clearBackendWishlist,
  fetchWishlist,
  removeFromBackendWishlist,
  type WishlistDTO,
} from "@/lib/wishlist-api";
import type { Product } from "@/types/product.types";

interface WishlistActionResult {
  ok: boolean;
  requiresAuth?: boolean;
  isWishlisted?: boolean;
  error?: string;
}

interface WishlistState {
  productIds: string[];
  products: Product[];
  isLoading: boolean;
  isMutating: boolean;
  hasLoaded: boolean;
  error: string | null;
  applyWishlist: (dto: WishlistDTO) => void;
  loadWishlist: () => Promise<void>;
  toggleWishlist: (productId: string) => Promise<WishlistActionResult>;
  clearWishlist: () => Promise<WishlistActionResult>;
  reset: () => void;
}

export const useWishlistStore = create<WishlistState>()((set, get) => ({
  productIds: [],
  products: [],
  isLoading: false,
  isMutating: false,
  hasLoaded: false,
  error: null,

  applyWishlist: (dto) => {
    set({
      productIds: dto.productIds,
      products: dto.products.map(mapProductSummaryToProduct),
      hasLoaded: true,
      error: null,
    });
  },

  loadWishlist: async () => {
    set({ isLoading: true, error: null });
    try {
      const dto = await fetchWishlist();
      get().applyWishlist(dto);
    } catch (err) {
      if (err instanceof ApiClientError && err.statusCode === 401) {
        set({
          productIds: [],
          products: [],
          hasLoaded: true,
          error: null,
        });
      } else {
        set({
          error:
            err instanceof Error
              ? err.message
              : "Unable to load your wishlist right now.",
        });
      }
    } finally {
      set({ isLoading: false });
    }
  },

  toggleWishlist: async (productId) => {
    const currentlyWishlisted = get().productIds.includes(productId);
    set({ isMutating: true, error: null });

    try {
      const dto = currentlyWishlisted
        ? await removeFromBackendWishlist(productId)
        : await addToBackendWishlist(productId);
      get().applyWishlist(dto);
      return {
        ok: true,
        isWishlisted: dto.productIds.includes(productId),
      };
    } catch (err) {
      if (err instanceof ApiClientError && err.statusCode === 401) {
        return {
          ok: false,
          requiresAuth: true,
          error: "Please sign in to save pieces to your Private Wishlist.",
        };
      }
      const message =
        err instanceof Error ? err.message : "Unable to update wishlist.";
      set({ error: message });
      return { ok: false, error: message };
    } finally {
      set({ isMutating: false });
    }
  },

  clearWishlist: async () => {
    set({ isMutating: true, error: null });
    try {
      const dto = await clearBackendWishlist();
      get().applyWishlist(dto);
      return { ok: true };
    } catch (err) {
      if (err instanceof ApiClientError && err.statusCode === 401) {
        return {
          ok: false,
          requiresAuth: true,
          error: "Please sign in to manage your Private Wishlist.",
        };
      }
      const message =
        err instanceof Error ? err.message : "Unable to clear wishlist.";
      set({ error: message });
      return { ok: false, error: message };
    } finally {
      set({ isMutating: false });
    }
  },

  reset: () => {
    set({
      productIds: [],
      products: [],
      isLoading: false,
      isMutating: false,
      hasLoaded: false,
      error: null,
    });
  },
}));
