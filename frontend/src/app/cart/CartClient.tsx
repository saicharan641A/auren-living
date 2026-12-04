"use client";

import React, { useEffect, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import {
  Header,
  Footer,
  Container,
  Breadcrumb,
  Button,
  Price,
  ProductCard,
  QuickViewModal,
} from "@/components";
import {
  useCartStore,
  useHasHydrated,
  getCartSubtotal,
  getCartSavings,
  getCartItemCount,
  calculateShippingEstimate,
  calculateTaxEstimate,
} from "@/store/cart.store";
import {
  fetchPublicStoreConfig,
  paiseToRupees,
  type PublicStoreConfigDTO,
} from "@/lib/api";
import {
  getPublicProducts,
  getPurchasableVariant,
  isProductPurchasable,
  mapProductSummaryToProduct,
} from "@/lib/catalog-api";
import { Product } from "@/types/product.types";
import { formatCurrency } from "@/lib/utils";
import { useTheme } from "@/theme";
import {
  ShoppingBag,
  Trash2,
  Minus,
  Plus,
  ArrowRight,
  ArrowLeft,
  Truck,
  ShieldCheck,
  RefreshCw,
  Sparkles,
  CheckCircle2,
  Lock,
  Ruler,
  Clock,
} from "lucide-react";

function CartPageSkeleton() {
  return (
    <div className="animate-pulse space-y-8">
      <div className="space-y-3 pb-8 border-b border-border">
        <div className="h-3 w-36 bg-surface-subtle rounded" />
        <div className="h-10 w-72 bg-surface-subtle rounded" />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12">
        <div className="lg:col-span-8 space-y-4">
          {[1, 2].map((i) => (
            <div
              key={i}
              className="flex gap-5 p-5 bg-surface border border-border rounded-card"
            >
              <div className="w-24 sm:w-28 aspect-[4/5] bg-surface-subtle rounded-card shrink-0" />
              <div className="flex-1 space-y-3 py-1">
                <div className="h-3 w-20 bg-surface-subtle rounded" />
                <div className="h-5 w-2/3 bg-surface-subtle rounded" />
                <div className="h-4 w-1/3 bg-surface-subtle rounded" />
                <div className="h-8 w-28 bg-surface-subtle rounded pt-2" />
              </div>
            </div>
          ))}
        </div>

        <div className="lg:col-span-4">
          <div className="p-6 bg-surface border border-border rounded-card space-y-4">
            <div className="h-6 w-40 bg-surface-subtle rounded" />
            <div className="h-4 w-full bg-surface-subtle rounded" />
            <div className="h-4 w-full bg-surface-subtle rounded" />
            <div className="h-8 w-full bg-surface-subtle rounded" />
            <div className="h-12 w-full bg-surface-subtle rounded" />
          </div>
        </div>
      </div>
    </div>
  );
}

export const CartClient: React.FC = () => {
  const { brand, commerce } = useTheme();
  const hasHydrated = useHasHydrated();

  const items = useCartStore((state) => state.items);
  const hasUnapprovedPrices = useCartStore((state) => state.hasUnapprovedPrices);
  const hasLoaded = useCartStore((state) => state.hasLoaded);
  const isMutating = useCartStore((state) => state.isMutating);
  const cartError = useCartStore((state) => state.error);
  const clearError = useCartStore((state) => state.clearError);
  const addItem = useCartStore((state) => state.addItem);
  const removeItem = useCartStore((state) => state.removeItem);
  const updateQuantity = useCartStore((state) => state.updateQuantity);
  const clearCart = useCartStore((state) => state.clearCart);

  const [recommendedProducts, setRecommendedProducts] = useState<Product[]>([]);
  const [storeConfig, setStoreConfig] = useState<PublicStoreConfigDTO | null>(null);
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const [quickViewProduct, setQuickViewProduct] = useState<Product | null>(null);
  const [isQuickViewOpen, setIsQuickViewOpen] = useState(false);

  useEffect(() => {
    const controller = new AbortController();
    getPublicProducts({ limit: 4, sort: "newest" }, controller.signal)
      .then((res) =>
        setRecommendedProducts(res.products.map(mapProductSummaryToProduct))
      )
      .catch(() => {
        // Non-fatal: empty-cart recommendations can remain empty if catalog is unreachable
      });
    fetchPublicStoreConfig(controller.signal)
      .then((cfg) => setStoreConfig(cfg))
      .catch(() => {
        // Non-fatal: fall back to theme pending labels
      });
    return () => controller.abort();
  }, []);

  const effectiveCommerce = React.useMemo(() => {
    if (!storeConfig) return commerce;
    const wg = storeConfig.shipping.tiers["white-glove"];
    return {
      ...commerce,
      shipping:
        storeConfig.shipping.isApproved && wg?.isEnabled && wg.feePaise !== null
          ? {
              ...commerce.shipping,
              isConfigured: true,
              standardFee: paiseToRupees(wg.feePaise),
              freeShippingThreshold:
                wg.freeThresholdPaise !== null
                  ? paiseToRupees(wg.freeThresholdPaise)
                  : null,
              label: wg.label || commerce.shipping.label,
            }
          : commerce.shipping,
      tax:
        storeConfig.tax.isApproved && storeConfig.tax.gstRateBps !== null
          ? {
              ...commerce.tax,
              isConfigured: true,
              rate: storeConfig.tax.gstRateBps / 10000,
              label: `Illustrative Demo GST (${(storeConfig.tax.gstRateBps / 100).toFixed(0)}%)`,
            }
          : commerce.tax,
    };
  }, [commerce, storeConfig]);

  const formatPrice = (amount: number) =>
    formatCurrency(amount, effectiveCommerce.currency.code, effectiveCommerce.currency.locale);

  const itemCount = getCartItemCount(items);
  const subtotal = getCartSubtotal(items);
  const savings = getCartSavings(items);
  const shipping = calculateShippingEstimate(subtotal, effectiveCommerce);
  const tax = calculateTaxEstimate(subtotal, effectiveCommerce);

  const hasUnavailableItems = items.some(
    (item) =>
      item.isAvailable === false ||
      item.inStock === false ||
      item.isPriceApproved === false
  );
  const isCheckoutBlocked = hasUnapprovedPrices || hasUnavailableItems;

  const hasPendingCharges = !shipping.isConfigured || !tax.isConfigured;
  const orderTotal =
    subtotal +
    (shipping.isConfigured && shipping.amount !== null ? shipping.amount : 0) +
    (tax.isConfigured && tax.amount !== null ? tax.amount : 0);

  const freeShippingProgress =
    shipping.isConfigured && shipping.threshold
      ? Math.min(100, Math.round((subtotal / shipping.threshold) * 100))
      : 0;

  const showToast = (message: string) => {
    setToastMessage(message);
    setTimeout(() => {
      setToastMessage((prev) => (prev === message ? null : prev));
    }, 3200);
  };

  const handleRemoveItem = async (cartItemId: string, productName: string) => {
    const res = await removeItem(cartItemId);
    if (!res.ok) {
      showToast(res.error || "Unable to remove item from your Sanctuary Bag.");
      return;
    }
    showToast(`Removed "${productName}" from your Sanctuary Bag`);
  };

  const handleUpdateQuantity = async (cartItemId: string, nextQty: number) => {
    const res = await updateQuantity(cartItemId, nextQty);
    if (!res.ok) {
      showToast(res.error || "Unable to update item quantity.");
    }
  };

  const handleClearBag = async () => {
    const res = await clearCart();
    if (!res.ok) {
      showToast(res.error || "Unable to clear your Sanctuary Bag.");
      return;
    }
    showToast("Cleared all pieces from your Sanctuary Bag");
  };

  const handleAddRecommended = async (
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
    const colorNotice =
      purchasableVariant?.name || selectedColor
        ? ` (${purchasableVariant?.name || selectedColor})`
        : "";
    showToast(
      `Added ${quantity}× "${product.name}${colorNotice}" to Sanctuary Bag`
    );
  };

  return (
    <div className="min-h-screen flex flex-col bg-background text-text-main selection:bg-accent selection:text-white">
      <Header />

      {/* Floating Toast Notification */}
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
          {/* Breadcrumb */}
          <div className="mb-8">
            <Breadcrumb
              items={[
                { label: "Furnishings", href: "/products" },
                { label: "Shopping Bag", isCurrent: true },
              ]}
            />
          </div>

          {!hasHydrated || !hasLoaded ? (
            <CartPageSkeleton />
          ) : items.length === 0 ? (
            /* ============================================================= */
            /* EMPTY CART STATE                                              */
            /* ============================================================= */
            <div className="space-y-20">
              <section
                aria-label="Empty Shopping Bag"
                className="max-w-2xl mx-auto py-14 sm:py-20 px-6 sm:px-10 bg-surface border border-border rounded-card shadow-card text-center space-y-6"
              >
                <div className="w-16 h-16 mx-auto rounded-full bg-surface-subtle border border-border flex items-center justify-center text-accent">
                  <ShoppingBag className="w-7 h-7 stroke-[1.5]" />
                </div>

                <div className="space-y-2.5">
                  <span className="text-[10px] sm:text-[11px] font-semibold uppercase tracking-[0.25em] text-accent block">
                    Private Client Curation
                  </span>
                  <h1 className="text-3xl sm:text-4xl font-normal font-heading text-primary tracking-tight">
                    Your Sanctuary Bag is Empty
                  </h1>
                  <p className="text-xs sm:text-sm text-text-muted font-light leading-relaxed max-w-md mx-auto">
                    Discover architectural furnishings sculpted from honed Italian travertine, solid French white oak, and textured Belgian bouclé.
                  </p>
                </div>

                <div className="pt-2 flex flex-col sm:flex-row items-center justify-center gap-3">
                  <Link href="/products">
                    <Button
                      variant="primary"
                      size="lg"
                      rightIcon={<ArrowRight className="w-3.5 h-3.5" />}
                    >
                      Continue Shopping
                    </Button>
                  </Link>
                  <Link href="/">
                    <Button variant="outline" size="lg">
                      Return Home
                    </Button>
                  </Link>
                </div>

                <div className="pt-6 border-t border-border/70">
                  <p className="text-[10px] uppercase tracking-[0.2em] text-text-muted font-medium mb-3">
                    Explore By Space
                  </p>
                  <div className="flex flex-wrap items-center justify-center gap-2">
                    {["Living", "Dining", "Bedroom", "Lighting", "Objects"].map(
                      (cat) => (
                        <Link
                          key={cat}
                          href={`/collections/${cat.toLowerCase()}`}
                          className="px-3.5 py-1.5 text-xs text-text-main hover:text-primary bg-surface-subtle hover:bg-border/40 rounded-badge border border-border/60 transition-colors"
                        >
                          {cat}
                        </Link>
                      )
                    )}
                  </div>
                </div>
              </section>

              {/* Curated Suggestions below empty state */}
              <section aria-label="Curated Recommendations">
                <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-8 pb-4 border-b border-border">
                  <div>
                    <span className="text-[10px] sm:text-[11px] font-semibold uppercase tracking-[0.25em] text-accent block mb-1.5">
                      Curated Selections
                    </span>
                    <h2 className="text-2xl sm:text-3xl font-normal font-heading text-primary tracking-tight">
                      Foundational Pieces for Your Space
                    </h2>
                  </div>
                  <Link href="/products">
                    <Button variant="outline" size="sm">
                      View Full Collection
                    </Button>
                  </Link>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6 sm:gap-8">
                  {recommendedProducts.map((product) => (
                    <ProductCard
                      key={product.id}
                      product={product}
                      onAddToCart={(p) => handleAddRecommended(p, 1)}
                      onQuickView={(p) => {
                        setQuickViewProduct(p);
                        setIsQuickViewOpen(true);
                      }}
                    />
                  ))}
                </div>
              </section>
            </div>
          ) : (
            /* ============================================================= */
            /* ACTIVE CART STATE                                             */
            /* ============================================================= */
            <div className="space-y-8">
              {/* Page Title Bar */}
              <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-6 border-b border-border">
                <div>
                  <span className="text-[10px] sm:text-[11px] font-semibold uppercase tracking-[0.25em] text-accent block mb-2">
                    Private Client Curation • {brand.name}
                  </span>
                  <h1 className="text-3xl sm:text-4xl font-normal font-heading text-primary tracking-tight">
                    Your Sanctuary Bag
                  </h1>
                </div>

                <div className="flex items-center gap-4">
                  <span className="text-xs uppercase tracking-widest text-text-muted font-medium bg-surface px-3.5 py-1.5 rounded-badge border border-border">
                    {itemCount} {itemCount === 1 ? "Piece" : "Pieces"}
                  </span>
                  <button
                    type="button"
                    onClick={handleClearBag}
                    className="text-xs text-text-muted hover:text-error underline underline-offset-4 transition-colors cursor-pointer"
                  >
                    Clear Bag
                  </button>
                </div>
              </div>

              {cartError && (
                <div
                  role="alert"
                  className="p-3.5 rounded-card bg-red-500/10 border border-red-500/30 text-red-700 dark:text-red-300 text-xs flex items-center justify-between gap-3"
                >
                  <span>{cartError}</span>
                  <button
                    type="button"
                    onClick={clearError}
                    className="underline underline-offset-2 shrink-0"
                  >
                    Dismiss
                  </button>
                </div>
              )}

              {/* Main 12-Col Grid: Cart Items (8) + Summary (4) */}
              <div className="w-full grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-start">
                {/* --------------------------------------------------------- */}
                {/* LEFT COLUMN: SHIPPING PROGRESS + LINE ITEMS               */}
                {/* --------------------------------------------------------- */}
                <div className="w-full min-w-0 lg:col-span-8 space-y-5">
                  {/* White-Glove Shipping Status / Progress Card */}
                  <div className="p-4 sm:p-5 bg-surface border border-border rounded-card shadow-subtle space-y-3">
                    {!shipping.isConfigured ? (
                      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs">
                        <div className="flex items-start sm:items-center gap-2.5 text-primary">
                          <Truck className="w-4 h-4 text-accent shrink-0 mt-0.5 sm:mt-0" />
                          <div>
                            <span className="font-medium block">
                              Delivery &amp; Installation Estimate
                            </span>
                            <span className="text-[11px] text-text-muted font-light">
                              {shipping.pendingNote}
                            </span>
                          </div>
                        </div>
                        <span className="text-[10px] uppercase tracking-wider font-semibold px-2.5 py-1 rounded-badge bg-surface-subtle border border-border text-text-muted shrink-0 self-start sm:self-center">
                          {shipping.pendingLabel}
                        </span>
                      </div>
                    ) : (
                      <>
                        <div className="flex items-center justify-between gap-3 text-xs">
                          <div className="flex items-center gap-2 text-primary font-medium">
                            {shipping.isFree ? (
                              <CheckCircle2 className="w-4 h-4 text-success shrink-0" />
                            ) : (
                              <Truck className="w-4 h-4 text-accent shrink-0" />
                            )}
                            {shipping.isFree ? (
                              <span>
                                You have unlocked{" "}
                                <strong className="font-semibold text-success">
                                  Complimentary White-Glove Installation
                                </strong>
                                .
                              </span>
                            ) : (
                              <span>
                                Add{" "}
                                <strong className="font-semibold text-primary">
                                  {formatPrice(shipping.remainingForFree || 0)}
                                </strong>{" "}
                                more to unlock Complimentary White-Glove Installation.
                              </span>
                            )}
                          </div>
                          <span className="text-[11px] font-medium text-text-muted shrink-0">
                            {freeShippingProgress}%
                          </span>
                        </div>

                        <div className="w-full h-1.5 bg-surface-subtle rounded-full overflow-hidden">
                          <div
                            className={`h-full transition-all duration-500 rounded-full ${
                              shipping.isFree ? "bg-success" : "bg-accent"
                            }`}
                            style={{ width: `${freeShippingProgress}%` }}
                          />
                        </div>
                      </>
                    )}
                  </div>

                  {/* Line Items List */}
                  <ul className="space-y-4" aria-label="Shopping bag items">
                    {items.map((item) => {
                      const productHref = `/products/${item.slug || item.productId}`;
                      const lineTotal = item.price * item.quantity;

                      return (
                        <li
                          key={item.cartItemId}
                          className="p-4 sm:p-6 bg-surface border border-border rounded-card shadow-subtle hover:border-border-hover transition-colors"
                        >
                          <div className="flex flex-col sm:flex-row gap-5 sm:gap-6">
                            {/* Product Thumbnail */}
                            <Link
                              href={productHref}
                              className="relative w-full sm:w-28 md:w-32 aspect-[4/5] rounded-card overflow-hidden bg-surface-subtle border border-border shrink-0 group"
                            >
                              <Image
                                src={item.image}
                                alt={item.name}
                                fill
                                sizes="(max-width: 640px) 100vw, 128px"
                                className="object-cover object-center transition-transform duration-500 group-hover:scale-105"
                              />
                            </Link>

                            {/* Product Info & Controls */}
                            <div className="flex-1 min-w-0 flex flex-col justify-between gap-4">
                              <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                                <div className="space-y-1.5">
                                  <span className="text-[10px] font-semibold uppercase tracking-[0.2em] text-accent block">
                                    {item.category}
                                  </span>
                                  <h2 className="text-lg sm:text-xl font-normal font-heading text-primary leading-snug">
                                    <Link
                                      href={productHref}
                                      className="hover:text-accent transition-colors"
                                    >
                                      {item.name}
                                    </Link>
                                  </h2>
                                  {item.subtitle && (
                                    <p className="text-xs text-text-muted font-light line-clamp-1">
                                      {item.subtitle}
                                    </p>
                                  )}

                                  {/* Selected Variant & Specs */}
                                  <div className="pt-2 flex flex-wrap items-center gap-x-4 gap-y-2 text-xs text-text-muted">
                                    {item.selectedColor && (
                                      <div className="inline-flex items-center gap-2 px-2.5 py-1 rounded-badge bg-surface-subtle border border-border/70">
                                        <span
                                          className="w-3 h-3 rounded-full border border-border shrink-0"
                                          style={{
                                            backgroundColor:
                                              item.selectedColor.hex,
                                          }}
                                        />
                                        <span className="text-[11px] text-text-main font-medium">
                                          Finish: {item.selectedColor.name}
                                        </span>
                                      </div>
                                    )}

                                    {item.dimensions && (
                                      <span className="inline-flex items-center gap-1 text-[11px]">
                                        <Ruler className="w-3 h-3 text-accent" />
                                        {item.dimensions}
                                      </span>
                                    )}

                                    <span className="inline-flex items-center gap-1 text-[11px]">
                                      <Clock className="w-3 h-3 text-accent" />
                                      {item.leadTime || "3–5 business days"}
                                    </span>
                                  </div>
                                </div>

                                {/* Unit & Line Price */}
                                <div className="sm:text-right shrink-0">
                                  <p className="text-base sm:text-lg font-medium text-primary tracking-tight">
                                    {formatPrice(lineTotal)}
                                  </p>
                                  {item.quantity > 1 && (
                                    <p className="text-[11px] text-text-muted mt-0.5">
                                      {formatPrice(item.price)} each
                                    </p>
                                  )}
                                  {item.originalPrice &&
                                    item.originalPrice > item.price && (
                                      <div className="mt-1 sm:flex sm:justify-end">
                                        <Price
                                          price={item.price}
                                          originalPrice={item.originalPrice}
                                          size="sm"
                                        />
                                      </div>
                                    )}
                                </div>
                              </div>

                              {/* Bottom Action Row: Quantity Controls + Remove */}
                              <div className="flex items-center justify-between pt-3 border-t border-border/60">
                                <div className="flex items-center gap-3">
                                  <span className="text-[11px] uppercase tracking-widest text-text-muted font-medium hidden sm:inline">
                                    Qty
                                  </span>
                                  <div className="inline-flex items-center border border-border rounded-btn bg-background">
                                    <button
                                      type="button"
                                      onClick={() =>
                                        void handleUpdateQuantity(
                                          item.cartItemId,
                                          item.quantity - 1
                                        )
                                      }
                                      disabled={item.quantity <= 1 || isMutating}
                                      aria-label={`Decrease quantity of ${item.name}`}
                                      className="p-2 text-text-muted hover:text-primary disabled:opacity-35 disabled:cursor-not-allowed transition-colors cursor-pointer"
                                    >
                                      <Minus className="w-3.5 h-3.5" />
                                    </button>
                                    <span
                                      aria-live="polite"
                                      className="px-3 py-1.5 text-xs font-semibold text-primary min-w-[32px] text-center select-none"
                                    >
                                      {item.quantity}
                                    </span>
                                    <button
                                      type="button"
                                      onClick={() =>
                                        void handleUpdateQuantity(
                                          item.cartItemId,
                                          item.quantity + 1
                                        )
                                      }
                                      disabled={item.quantity >= 99 || isMutating}
                                      aria-label={`Increase quantity of ${item.name}`}
                                      className="p-2 text-text-muted hover:text-primary disabled:opacity-35 disabled:cursor-not-allowed transition-colors cursor-pointer"
                                    >
                                      <Plus className="w-3.5 h-3.5" />
                                    </button>
                                  </div>
                                </div>

                                <button
                                  type="button"
                                  disabled={isMutating}
                                  onClick={() =>
                                    void handleRemoveItem(item.cartItemId, item.name)
                                  }
                                  aria-label={`Remove ${item.name} from bag`}
                                  className="inline-flex items-center gap-1.5 text-xs text-text-muted hover:text-error disabled:opacity-40 px-2.5 py-1.5 rounded-btn hover:bg-surface-subtle transition-colors cursor-pointer"
                                >
                                  <Trash2 className="w-3.5 h-3.5 stroke-[1.5]" />
                                  <span>Remove</span>
                                </button>
                              </div>
                            </div>
                          </div>
                        </li>
                      );
                    })}
                  </ul>

                  {/* Continue Shopping Back Link */}
                  <div className="pt-2">
                    <Link
                      href="/products"
                      className="inline-flex items-center gap-2 text-xs uppercase tracking-widest font-medium text-primary hover:text-accent transition-colors"
                    >
                      <ArrowLeft className="w-3.5 h-3.5" />
                      <span>Continue Shopping Architectural Collections</span>
                    </Link>
                  </div>
                </div>

                {/* --------------------------------------------------------- */}
                {/* RIGHT COLUMN: ORDER SUMMARY                               */}
                {/* --------------------------------------------------------- */}
                <aside
                  aria-label="Order Summary"
                  className="w-full min-w-0 lg:col-span-4 lg:sticky lg:top-28"
                >
                  <div className="p-6 sm:p-7 bg-surface border border-border rounded-card shadow-card space-y-6">
                    <div className="pb-4 border-b border-border">
                      <span className="text-[10px] font-semibold uppercase tracking-[0.2em] text-accent block mb-1">
                        Order Summary
                      </span>
                      <h2 className="text-xl sm:text-2xl font-normal font-heading text-primary">
                        Estimated Investment
                      </h2>
                    </div>

                    {/* Financial Breakdown */}
                    <dl className="space-y-3.5 text-xs sm:text-sm">
                      <div className="flex items-center justify-between">
                        <dt className="text-text-muted">
                          Subtotal ({itemCount}{" "}
                          {itemCount === 1 ? "piece" : "pieces"})
                        </dt>
                        <dd className="font-medium text-primary">
                          {formatPrice(subtotal)}
                        </dd>
                      </div>

                      {savings > 0 && (
                        <div className="flex items-center justify-between text-success">
                          <dt>Collection Savings</dt>
                          <dd className="font-medium">
                            -{formatPrice(savings)}
                          </dd>
                        </div>
                      )}

                      <div className="flex items-start justify-between gap-4">
                        <dt className="text-text-muted">
                          <span>Shipping Estimate</span>
                          <span className="block text-[11px] text-text-muted/80 font-light mt-0.5">
                            {shipping.label}
                          </span>
                        </dt>
                        <dd className="font-medium shrink-0 text-right">
                          {!shipping.isConfigured ? (
                            <span className="text-xs italic text-text-muted">
                              {shipping.pendingLabel}
                            </span>
                          ) : shipping.isFree ? (
                            <span className="text-success">Complimentary</span>
                          ) : (
                            <span className="text-primary">
                              {formatPrice(shipping.amount || 0)}
                            </span>
                          )}
                        </dd>
                      </div>

                      <div className="flex items-start justify-between gap-4 text-xs text-text-muted pt-1">
                        <dt>{tax.label}</dt>
                        <dd className="italic text-right shrink-0">
                          {tax.isConfigured && tax.amount !== null ? (
                            <span className="not-italic font-medium text-primary">
                              {formatPrice(tax.amount)}
                            </span>
                          ) : (
                            tax.pendingLabel
                          )}
                        </dd>
                      </div>

                      <div className="pt-4 border-t border-border flex items-baseline justify-between">
                        <dt className="text-sm font-semibold uppercase tracking-widest text-primary">
                          {hasUnapprovedPrices
                            ? "Subtotal"
                            : hasPendingCharges
                              ? "Provisional Total"
                              : "Order Total"}
                        </dt>
                        <dd className="text-2xl font-normal font-heading text-primary tracking-tight">
                          {hasUnapprovedPrices ? (
                            <span className="text-sm italic text-text-muted font-normal">
                              Price on request
                            </span>
                          ) : (
                            formatPrice(orderTotal)
                          )}
                        </dd>
                      </div>
                    </dl>

                    {isCheckoutBlocked && (
                      <p className="p-3 bg-error/10 border border-error/30 rounded-card text-[11px] text-error font-normal leading-relaxed">
                        One or more pieces in your bag are awaiting price approval, out of stock, or currently unavailable. Remove those items to proceed to checkout.
                      </p>
                    )}

                    {hasPendingCharges && !isCheckoutBlocked && (
                      <p className="p-3 bg-surface-subtle/70 border border-border rounded-card text-[11px] text-text-muted font-light leading-relaxed">
                        Tax (GST) and delivery charges are pending business approval. The displayed total is provisional and not final until configured.
                      </p>
                    )}

                    {/* Primary & Secondary Actions */}
                    <div className="space-y-3 pt-2">
                      {isCheckoutBlocked ? (
                        <Button
                          variant="primary"
                          size="lg"
                          disabled
                          leftIcon={<Lock className="w-3.5 h-3.5" />}
                          className="w-full shadow-subtle"
                        >
                          Checkout Unavailable
                        </Button>
                      ) : (
                        <Link href="/checkout" className="block">
                          <Button
                            variant="primary"
                            size="lg"
                            leftIcon={<Lock className="w-3.5 h-3.5" />}
                            rightIcon={<ArrowRight className="w-3.5 h-3.5" />}
                            className="w-full shadow-subtle"
                          >
                            Proceed to Checkout
                          </Button>
                        </Link>
                      )}

                      <Link href="/products" className="block">
                        <Button
                          variant="outline"
                          size="md"
                          className="w-full"
                        >
                          Continue Shopping
                        </Button>
                      </Link>
                    </div>

                    {/* Concierge & Value Assurances */}
                    <div className="pt-5 border-t border-border/70 space-y-2.5 text-[11px] text-text-muted">
                      <div className="flex items-center gap-2.5">
                        <Truck className="w-3.5 h-3.5 text-accent shrink-0" />
                        <span>
                          {shipping.isConfigured && shipping.threshold !== null
                            ? `Complimentary white-glove delivery over ${formatPrice(
                                shipping.threshold
                              )}`
                            : "White-glove delivery charges pending business approval"}
                        </span>
                      </div>
                      <div className="flex items-center gap-2.5">
                        <ShieldCheck className="w-3.5 h-3.5 text-accent shrink-0" />
                        <span>10-year structural craftsmanship warranty</span>
                      </div>
                      <div className="flex items-center gap-2.5">
                        <RefreshCw className="w-3.5 h-3.5 text-accent shrink-0" />
                        <span>30-day architectural in-home evaluation</span>
                      </div>
                    </div>
                  </div>
                </aside>
              </div>
            </div>
          )}
        </Container>
      </main>

      <Footer />

      {/* Quick View Modal for Empty-State Recommendations */}
      <QuickViewModal
        product={quickViewProduct}
        isOpen={isQuickViewOpen}
        onClose={() => {
          setIsQuickViewOpen(false);
          setQuickViewProduct(null);
        }}
        onAddToCart={handleAddRecommended}
      />
    </div>
  );
};
