"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import {
  Header,
  Footer,
  Container,
  Breadcrumb,
  Button,
  ProductCard,
  QuickViewModal,
} from "@/components";
import { getPurchasableVariant, isProductPurchasable } from "@/lib/catalog-api";
import {
  useAuthStore,
  useCartStore,
  useWishlistStore,
} from "@/store";
import type { Product } from "@/types/product.types";
import {
  Heart,
  Trash2,
  ArrowRight,
  Lock,
  Sparkles,
} from "lucide-react";

export const WishlistClient: React.FC = () => {
  const authStatus = useAuthStore((state) => state.status);
  const bootstrapSession = useAuthStore((state) => state.bootstrapSession);

  const products = useWishlistStore((state) => state.products);
  const isLoading = useWishlistStore((state) => state.isLoading);
  const isMutating = useWishlistStore((state) => state.isMutating);
  const error = useWishlistStore((state) => state.error);
  const clearWishlist = useWishlistStore((state) => state.clearWishlist);

  const addItem = useCartStore((state) => state.addItem);

  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const [quickViewProduct, setQuickViewProduct] = useState<Product | null>(
    null
  );
  const [isQuickViewOpen, setIsQuickViewOpen] = useState(false);

  useEffect(() => {
    if (authStatus === "idle") {
      void bootstrapSession();
    }
  }, [authStatus, bootstrapSession]);

  const showToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => {
      setToastMessage((prev) => (prev === msg ? null : prev));
    }, 3200);
  };

  const handleAddToCart = async (
    product: Product,
    quantity = 1,
    selectedColor?: string,
    variantId?: string
  ) => {
    if (!isProductPurchasable(product)) {
      showToast(`"${product.name}" is currently unavailable for purchase.`);
      return;
    }
    const preferred = variantId
      ? product.variants?.find((v) => v.variantId === variantId)
      : product.variants?.find((v) => v.name === selectedColor);
    const purchasableVariant = getPurchasableVariant(
      product,
      preferred?.variantId
    );
    if (product.variants && product.variants.length > 0 && !purchasableVariant) {
      showToast(`Selected finish for "${product.name}" is currently unavailable.`);
      return;
    }

    const res = await addItem(
      product,
      quantity,
      purchasableVariant?.name || selectedColor,
      purchasableVariant?.variantId
    );
    if (!res.ok) {
      showToast(res.error || "Unable to add this piece to your Sanctuary Bag.");
      return;
    }
    showToast(`Added ${quantity}× "${product.name}" to Sanctuary Bag`);
  };

  const handleClearWishlist = async () => {
    const res = await clearWishlist();
    if (res.ok) {
      showToast("Cleared your Private Wishlist");
    } else if (res.error) {
      showToast(res.error);
    }
  };

  return (
    <div className="min-h-screen flex flex-col bg-background text-text-main selection:bg-accent selection:text-white">
      <Header />

      {toastMessage && (
        <aside
          aria-live="polite"
          className="fixed bottom-6 right-6 z-50 px-5 py-3 rounded-card bg-primary text-primary-foreground text-xs font-medium shadow-elevated border border-border/20 flex items-center gap-2.5 animate-fadeIn"
        >
          <Sparkles className="w-4 h-4 text-accent shrink-0" />
          <span>{toastMessage}</span>
        </aside>
      )}

      <main className="flex-1 py-8 sm:py-12">
        <Container size="2xl">
          <div className="mb-8">
            <Breadcrumb
              items={[{ label: "Private Wishlist", isCurrent: true }]}
            />
          </div>

          {authStatus === "idle" || authStatus === "loading" || isLoading ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6 animate-pulse">
              {[1, 2, 3, 4].map((i) => (
                <div
                  key={i}
                  className="aspect-[4/5] bg-surface border border-border rounded-card"
                />
              ))}
            </div>
          ) : authStatus === "unauthenticated" ? (
            <section className="max-w-xl mx-auto py-14 sm:py-20 px-6 sm:px-10 bg-surface border border-border rounded-card shadow-card text-center space-y-6">
              <div className="w-16 h-16 mx-auto rounded-full bg-surface-subtle border border-border flex items-center justify-center text-accent">
                <Lock className="w-7 h-7 stroke-[1.5]" />
              </div>
              <div className="space-y-2.5">
                <span className="text-[10px] uppercase tracking-[0.25em] font-semibold text-accent block">
                  Private Client Curation
                </span>
                <h1 className="text-3xl font-normal font-heading text-primary tracking-tight">
                  Sign In to View Your Wishlist
                </h1>
                <p className="text-xs sm:text-sm text-text-muted font-light leading-relaxed">
                  Your Private Wishlist is saved securely to your client profile so you can revisit curated pieces across devices.
                </p>
              </div>
              <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
                <Link href="/account/login?redirect=/wishlist">
                  <Button
                    variant="primary"
                    size="lg"
                    rightIcon={<ArrowRight className="w-4 h-4" />}
                  >
                    Sign In
                  </Button>
                </Link>
                <Link href="/account/register?redirect=/wishlist">
                  <Button variant="outline" size="lg">
                    Create Account
                  </Button>
                </Link>
              </div>
            </section>
          ) : products.length === 0 ? (
            <section className="max-w-xl mx-auto py-14 sm:py-20 px-6 sm:px-10 bg-surface border border-border rounded-card shadow-card text-center space-y-6">
              <div className="w-16 h-16 mx-auto rounded-full bg-surface-subtle border border-border flex items-center justify-center text-accent">
                <Heart className="w-7 h-7 stroke-[1.5]" />
              </div>
              <div className="space-y-2.5">
                <span className="text-[10px] uppercase tracking-[0.25em] font-semibold text-accent block">
                  Private Client Curation
                </span>
                <h1 className="text-3xl font-normal font-heading text-primary tracking-tight">
                  Your Wishlist is Empty
                </h1>
                <p className="text-xs sm:text-sm text-text-muted font-light leading-relaxed">
                  Save architectural furniture, lighting, and tactile objects while browsing to build your personal curation.
                </p>
              </div>
              <div className="pt-2">
                <Link href="/products">
                  <Button
                    variant="primary"
                    size="lg"
                    rightIcon={<ArrowRight className="w-4 h-4" />}
                  >
                    Explore Collection
                  </Button>
                </Link>
              </div>
            </section>
          ) : (
            <div className="space-y-8">
              <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-6 border-b border-border">
                <div className="space-y-1.5">
                  <span className="text-[10px] uppercase tracking-[0.25em] font-semibold text-accent block">
                    Saved Pieces
                  </span>
                  <h1 className="text-3xl sm:text-4xl font-normal font-heading text-primary tracking-tight">
                    Private Wishlist ({products.length})
                  </h1>
                </div>

                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => void handleClearWishlist()}
                  isLoading={isMutating}
                  leftIcon={<Trash2 className="w-4 h-4" />}
                >
                  Clear Wishlist
                </Button>
              </div>

              {error && (
                <div
                  role="alert"
                  className="p-4 rounded-card bg-red-500/10 border border-red-500/30 text-xs text-red-700 dark:text-red-300"
                >
                  {error}
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
                {products.map((product) => (
                  <ProductCard
                    key={product.id}
                    product={product}
                    onAddToCart={(p) => void handleAddToCart(p, 1)}
                    onQuickView={(p) => {
                      setQuickViewProduct(p);
                      setIsQuickViewOpen(true);
                    }}
                  />
                ))}
              </div>
            </div>
          )}
        </Container>
      </main>

      <Footer />

      <QuickViewModal
        product={quickViewProduct}
        isOpen={isQuickViewOpen}
        onClose={() => setIsQuickViewOpen(false)}
        onAddToCart={(p, q, c, vId) => void handleAddToCart(p, q, c, vId)}
      />
    </div>
  );
};
