"use client";

import { create } from "zustand";
import { ApiClientError } from "@/lib/api";
import { mergeBackendGuestCart } from "@/lib/cart-api";
import {
  fetchCurrentCustomer,
  loginCustomer,
  logoutCustomer,
  refreshCustomerSession,
  registerCustomer,
  type AuthCartMergeSummary,
  type LoginCustomerPayload,
  type PublicUserDTO,
  type RegisterCustomerPayload,
} from "@/lib/customer-auth-api";
import { useCartStore } from "./cart.store";
import { useWishlistStore } from "./wishlist.store";

export type AuthStatus =
  | "idle"
  | "loading"
  | "authenticated"
  | "unauthenticated";

interface AuthState {
  user: PublicUserDTO | null;
  status: AuthStatus;
  lastCartMerge: AuthCartMergeSummary | null;
  bootstrapSession: () => Promise<PublicUserDTO | null>;
  login: (payload: LoginCustomerPayload) => Promise<PublicUserDTO>;
  register: (payload: RegisterCustomerPayload) => Promise<PublicUserDTO>;
  logout: (allDevices?: boolean) => Promise<void>;
  clearCartMergeNotice: () => void;
}

let inflightBootstrap: Promise<PublicUserDTO | null> | null = null;

async function syncPostAuthState(cartMerge?: AuthCartMergeSummary): Promise<AuthCartMergeSummary | null> {
  let resolvedMerge: AuthCartMergeSummary | null = cartMerge ?? null;

  if (cartMerge?.retryRequired) {
    try {
      const retried = await mergeBackendGuestCart();
      resolvedMerge = {
        merged: retried.merged,
        addedCount: retried.addedCount,
        updatedCount: retried.updatedCount,
        skippedItems: retried.skippedItems,
        cart: retried.cart,
      };
    } catch {
      // Fallback to fetching authoritative user cart below
    }
  }

  if (resolvedMerge?.cart) {
    useCartStore.getState().applyBackendCart(resolvedMerge.cart);
  } else {
    await useCartStore.getState().syncFromBackend();
  }

  await useWishlistStore.getState().loadWishlist();
  return resolvedMerge;
}

export const useAuthStore = create<AuthState>()((set, get) => ({
  user: null,
  status: "idle",
  lastCartMerge: null,

  bootstrapSession: async () => {
    if (get().status === "authenticated" && get().user) {
      return get().user;
    }

    if (inflightBootstrap) {
      return inflightBootstrap;
    }

    set({ status: "loading" });

    inflightBootstrap = (async () => {
      try {
        const res = await fetchCurrentCustomer();
        set({ user: res.user, status: "authenticated" });
        await Promise.all([
          useCartStore.getState().syncFromBackend(),
          useWishlistStore.getState().loadWishlist(),
        ]);
        return res.user;
      } catch (err) {
        if (err instanceof ApiClientError && err.statusCode === 401) {
          try {
            await refreshCustomerSession();
            const retryRes = await fetchCurrentCustomer();
            set({ user: retryRes.user, status: "authenticated" });
            await Promise.all([
              useCartStore.getState().syncFromBackend(),
              useWishlistStore.getState().loadWishlist(),
            ]);
            return retryRes.user;
          } catch {
            // Unauthenticated guest visitor
          }
        }

        set({ user: null, status: "unauthenticated" });
        useWishlistStore.getState().reset();
        await useCartStore.getState().syncFromBackend();
        return null;
      } finally {
        inflightBootstrap = null;
      }
    })();

    return inflightBootstrap;
  },

  login: async (payload) => {
    const res = await loginCustomer(payload);
    set({ user: res.user, status: "authenticated" });
    const resolvedMerge = await syncPostAuthState(res.cartMerge);
    set({ lastCartMerge: resolvedMerge });
    return res.user;
  },

  register: async (payload) => {
    const res = await registerCustomer(payload);
    set({ user: res.user, status: "authenticated" });
    const resolvedMerge = await syncPostAuthState(res.cartMerge);
    set({ lastCartMerge: resolvedMerge });
    return res.user;
  },

  logout: async (allDevices = false) => {
    try {
      await logoutCustomer(allDevices);
    } finally {
      set({
        user: null,
        status: "unauthenticated",
        lastCartMerge: null,
      });
      useWishlistStore.getState().reset();
      await useCartStore.getState().syncFromBackend();
    }
  },

  clearCartMergeNotice: () => set({ lastCartMerge: null }),
}));
