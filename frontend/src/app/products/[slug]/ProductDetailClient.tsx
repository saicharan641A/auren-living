"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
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
  getPublicProductDetail,
  getPurchasableVariant,
  isProductPurchasable,
  isVariantPurchasable,
  mapProductDetailToProduct,
  mapProductSummaryToProduct,
} from "@/lib/catalog-api";
import { ApiClientError, paiseToRupees } from "@/lib/api";
import { Product } from "@/types/product.types";
import {
  AlertCircle,
  Heart,
  ShoppingBag,
  Truck,
  ShieldCheck,
  RefreshCw,
  Sparkles,
  ChevronDown,
  Ruler,
  Gem,
  CheckCircle2,
  Clock,
  Share2,
} from "lucide-react";
import { useCartStore } from "@/store/cart.store";
import { useWishlistStore } from "@/store/wishlist.store";
import { useRouter } from "next/navigation";

export interface ProductDetailClientProps {
  slug: string;
}

export const ProductDetailClient: React.FC<ProductDetailClientProps> = ({
  slug,
}) => {
  const router = useRouter();
  const addItem = useCartStore((state) => state.addItem);
  const wishlistIds = useWishlistStore((state) => state.productIds);
  const toggleWishlistStore = useWishlistStore((state) => state.toggleWishlist);

  const [product, setProduct] = useState<Product | null>(null);
  const [relatedProducts, setRelatedProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);
  const [notFound, setNotFound] = useState(false);
  const [apiError, setApiError] = useState<string | null>(null);

  // Gallery state
  const [selectedImageIndex, setSelectedImageIndex] = useState(0);
  const [useVariantImage, setUseVariantImage] = useState(false);

  // Variant & Quantity state
  const [selectedVariantId, setSelectedVariantId] = useState<string | undefined>(
    undefined
  );
  const [quantity, setQuantity] = useState(1);
  const isWishlisted = product ? wishlistIds.includes(product.id) : false;

  // Accordion state
  const [openAccordion, setOpenAccordion] = useState<string | null>("materials");
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const [quickViewProduct, setQuickViewProduct] = useState<Product | null>(null);
  const [isQuickViewOpen, setIsQuickViewOpen] = useState(false);

  const abortControllerRef = useRef<AbortController | null>(null);

  const showToast = (message: string) => {
    setToastMessage(message);
    setTimeout(() => {
      setToastMessage(null);
    }, 3200);
  };

  const loadProduct = useCallback(async () => {
    abortControllerRef.current?.abort();
    const controller = new AbortController();
    abortControllerRef.current = controller;

    try {
      const res = await getPublicProductDetail(slug, 4, controller.signal);
      if (controller.signal.aborted) return;

      const mapped = mapProductDetailToProduct(res.product);
      setProduct(mapped);
      setRelatedProducts(res.relatedProducts.map(mapProductSummaryToProduct));
      setNotFound(false);
      setApiError(null);

      const defaultVariant =
        getPurchasableVariant(mapped) ?? mapped.variants?.[0];
      setSelectedVariantId(defaultVariant?.variantId);
      setUseVariantImage(Boolean(defaultVariant?.image));
      setSelectedImageIndex(0);
      setQuantity(1);
    } catch (err) {
      if (controller.signal.aborted) return;
      if (err instanceof ApiClientError && (err.statusCode === 404 || err.statusCode === 400)) {
        setNotFound(true);
        setApiError(err.message);
      } else {
        setApiError(
          err instanceof ApiClientError
            ? err.message
            : "Unable to load product details. Please try again."
        );
      }
    } finally {
      if (!controller.signal.aborted) {
        setLoading(false);
      }
    }
  }, [slug]);

  useEffect(() => {
    async function init() {
      await loadProduct();
    }
    void init();
    return () => {
      abortControllerRef.current?.abort();
    };
  }, [loadProduct]);

  if (loading && !product) {
    return (
      <div className="min-h-screen flex flex-col bg-background text-text-main">
        <Header />
        <main className="flex-1 py-10 sm:py-16">
          <Container size="2xl">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-16 animate-pulse">
              <div className="lg:col-span-7 aspect-[4/5] bg-surface rounded-card border border-border" />
              <div className="lg:col-span-5 space-y-6">
                <div className="h-4 w-28 bg-surface-subtle rounded" />
                <div className="h-10 w-3/4 bg-surface rounded" />
                <div className="h-6 w-36 bg-surface rounded" />
                <div className="h-24 w-full bg-surface-subtle rounded" />
              </div>
            </div>
          </Container>
        </main>
        <Footer />
      </div>
    );
  }

  if (notFound) {
    return (
      <div className="min-h-screen flex flex-col bg-background text-text-main">
        <Header />
        <main className="flex-1 py-20">
          <Container size="md">
            <div className="bg-surface border border-border rounded-card p-10 text-center">
              <AlertCircle className="w-8 h-8 text-text-muted mx-auto mb-3" />
              <h1 className="font-heading text-2xl text-primary mb-2">
                Artifact Not Found
              </h1>
              <p className="text-sm text-text-muted mb-6">
                This piece may be unpublished, unavailable, or the address may be incorrect.
              </p>
              <Link href="/products">
                <Button variant="primary" size="md">
                  Browse All Artifacts
                </Button>
              </Link>
              <Link href="/collections" className="ml-3">
                <Button variant="outline" size="md">
                  Explore Collections
                </Button>
              </Link>
            </div>
          </Container>
        </main>
        <Footer />
      </div>
    );
  }

  if (apiError && !product) {
    return (
      <div className="min-h-screen flex flex-col bg-background text-text-main">
        <Header />
        <main className="flex-1 py-20">
          <Container size="md">
            <div className="bg-surface border border-border rounded-card p-10 text-center">
              <AlertCircle className="w-8 h-8 text-error mx-auto mb-3" />
              <h1 className="font-heading text-2xl text-primary mb-2">
                Unable to Load Product
              </h1>
              <p className="text-sm text-text-muted mb-6">{apiError}</p>
              <Button
                variant="primary"
                size="md"
                onClick={() => {
                  setLoading(true);
                  setApiError(null);
                  void loadProduct();
                }}
              >
                Retry
              </Button>
            </div>
          </Container>
        </main>
        <Footer />
      </div>
    );
  }

  if (!product) return null;

  const variants = product.variants ?? [];
  const selectedVariant = variants.find((v) => v.variantId === selectedVariantId);
  const selectedColor = selectedVariant?.name;

  const displayPriceApproved = selectedVariant
    ? selectedVariant.isPriceApproved === true &&
      typeof selectedVariant.pricePaise === "number" &&
      selectedVariant.pricePaise > 0
    : product.isPriceApproved !== false && product.price > 0;

  const displayPrice = selectedVariant
    ? displayPriceApproved
      ? paiseToRupees(selectedVariant.pricePaise as number)
      : 0
    : product.price;

  const displayOriginalPrice =
    selectedVariant &&
    displayPriceApproved &&
    typeof selectedVariant.originalPricePaise === "number" &&
    selectedVariant.originalPricePaise > (selectedVariant.pricePaise as number)
      ? paiseToRupees(selectedVariant.originalPricePaise)
      : !selectedVariant
      ? product.originalPrice
      : undefined;

  const canPurchase = selectedVariant
    ? isVariantPurchasable(selectedVariant)
    : isProductPurchasable(product);

  const maxStock = selectedVariant ? selectedVariant.stockQuantity : undefined;

  const handleAddToCart = async () => {
    if (!canPurchase) {
      showToast("This configuration is currently unavailable for purchase.");
      return;
    }
    const productForCart: Product = selectedVariant
      ? {
          ...product,
          price: displayPrice,
          originalPrice: displayOriginalPrice,
          isPriceApproved: displayPriceApproved,
          pricePaise: selectedVariant.pricePaise,
          originalPricePaise: selectedVariant.originalPricePaise,
        }
      : product;
    const res = await addItem(
      productForCart,
      quantity,
      selectedColor,
      selectedVariant?.variantId
    );
    if (!res.ok) {
      showToast(res.error || "Unable to add this piece to your Sanctuary Bag.");
      return;
    }
    const colorNotice = selectedColor ? ` (${selectedColor})` : "";
    showToast(`Added ${quantity}× "${product.name}${colorNotice}" to Sanctuary Bag`);
  };

  const handleRelatedAddToCart = async (p: Product) => {
    if (!isProductPurchasable(p)) {
      showToast(`"${p.name}" is currently unavailable for purchase.`);
      return;
    }
    const v = getPurchasableVariant(p);
    const res = await addItem(p, 1, v?.name, v?.variantId);
    if (!res.ok) {
      showToast(res.error || "Unable to add this piece to your Sanctuary Bag.");
      return;
    }
    showToast(`Added 1× "${p.name}" to Sanctuary Bag`);
  };

  const toggleWishlist = async () => {
    if (!product) return;
    const res = await toggleWishlistStore(product.id);
    if (res.requiresAuth) {
      router.push(
        `/account/login?redirect=${encodeURIComponent(`/products/${product.slug || product.id}`)}`
      );
      return;
    }
    if (!res.ok) {
      showToast(res.error || "Unable to update wishlist.");
      return;
    }
    showToast(
      res.isWishlisted
        ? `Added "${product.name}" to your Private Wishlist`
        : `Removed "${product.name}" from your Wishlist`
    );
  };

  const toggleAccordion = (id: string) => {
    setOpenAccordion((prev) => (prev === id ? null : id));
  };

  const currentImage =
    (useVariantImage && selectedVariant?.image) ||
    product.images[selectedImageIndex] ||
    product.images[0] ||
    "/brands/auren-living/logos/logo-mark.svg";

  return (
    <div className="min-h-screen flex flex-col bg-background text-text-main selection:bg-accent selection:text-white">
      {/* Header */}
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

      <main className="flex-1 py-6 sm:py-10">
        <Container size="2xl">
          {/* Breadcrumb */}
          <div className="mb-8">
            <Breadcrumb
              items={[
                { label: "Furnishings", href: "/products" },
                { label: product.category, href: `/products?category=${product.category}` },
                { label: product.name, isCurrent: true },
              ]}
            />
          </div>

          {/* Product Overview Layout: Gallery & Details */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-16 items-start">
            {/* ============================================================= */}
            {/* LEFT: IMAGE GALLERY (7 Columns on LG)                         */}
            {/* ============================================================= */}
            <div className="lg:col-span-7 flex flex-col-reverse sm:flex-row gap-4 lg:sticky lg:top-28">
              {/* Vertical Thumbnail Strip on SM+ */}
              {product.images.length > 1 && (
                <div className="flex sm:flex-col gap-3 overflow-x-auto sm:overflow-visible shrink-0 pb-2 sm:pb-0">
                  {product.images.map((img, idx) => (
                    <button
                      key={idx}
                      type="button"
                      onClick={() => {
                        setSelectedImageIndex(idx);
                        setUseVariantImage(false);
                      }}
                      className={`relative w-20 h-24 sm:w-20 sm:h-24 rounded-card overflow-hidden border transition-all cursor-pointer ${
                        selectedImageIndex === idx
                          ? "border-primary ring-2 ring-primary/20 opacity-100"
                          : "border-border hover:border-text-muted opacity-60 hover:opacity-100"
                      }`}
                    >
                      <Image
                        src={img}
                        alt={`${product.name} detail view ${idx + 1}`}
                        fill
                        className="object-cover object-center"
                      />
                    </button>
                  ))}
                </div>
              )}

              {/* Main Full-Size Preview */}
              <div className="relative aspect-[4/5] flex-1 w-full rounded-card overflow-hidden bg-surface border border-border shadow-card">
                {/* Badges */}
                <div className="absolute top-4 left-4 z-10 flex flex-col gap-1.5">
                  {product.isNewArrival && (
                    <span className="text-[10px] uppercase tracking-widest font-semibold px-2.5 py-1 rounded-badge bg-primary text-primary-foreground shadow-subtle">
                      New Release
                    </span>
                  )}
                  {product.isBestseller && !product.isNewArrival && (
                    <span className="text-[10px] uppercase tracking-widest font-semibold px-2.5 py-1 rounded-badge bg-accent text-accent-foreground shadow-subtle">
                      Bestseller
                    </span>
                  )}
                </div>

                <Image
                  src={currentImage}
                  alt={product.name}
                  fill
                  priority
                  sizes="(max-width: 1024px) 100vw, 55vw"
                  className="object-cover object-center transition-transform duration-500 hover:scale-105"
                />
              </div>
            </div>

            {/* ============================================================= */}
            {/* RIGHT: PRODUCT DETAILS & CONFIGURATION (5 Columns on LG)      */}
            {/* ============================================================= */}
            <div className="lg:col-span-5 space-y-8">
              {/* Header: Title, Category, Rating, Price */}
              <div className="space-y-3 pb-6 border-b border-border">
                <div className="flex items-center justify-between">
                  <span className="text-[10px] sm:text-[11px] font-semibold uppercase tracking-[0.25em] text-accent">
                    {product.category} Sanctuary
                  </span>

                  <button
                    type="button"
                    onClick={() => {
                      if (navigator.share) {
                        navigator.share({
                          title: product.name,
                          url: window.location.href,
                        });
                      } else {
                        showToast("Product link copied to clipboard");
                      }
                    }}
                    className="p-1.5 text-text-muted hover:text-primary rounded transition-colors"
                    aria-label="Share product"
                  >
                    <Share2 className="w-4 h-4 stroke-[1.5]" />
                  </button>
                </div>

                <h1 className="text-3xl sm:text-4xl font-normal font-heading text-primary tracking-tight leading-tight">
                  {product.name}
                </h1>

                {product.subtitle && (
                  <p className="text-sm text-text-muted font-light leading-relaxed">
                    {product.subtitle}
                  </p>
                )}

                {/* Rating & In-Stock Status */}
                <div className="flex items-center justify-between pt-1 text-xs">
                  {product.rating && (
                    <div className="flex items-center gap-1.5 text-text-muted">
                      <span className="text-accent font-semibold">{product.rating}</span>
                      <span>★★★★★</span>
                      <span className="text-text-muted/70">
                        ({product.reviewCount || 24} Verified Clients)
                      </span>
                    </div>
                  )}

                  {selectedVariant ? (
                    !selectedVariant.isActive ? (
                      <div className="flex items-center gap-1.5 text-error font-medium">
                        <span>Variant Unavailable</span>
                      </div>
                    ) : selectedVariant.inStock && selectedVariant.stockQuantity > 0 ? (
                      <div className="flex items-center gap-1.5 text-success font-medium">
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        <span>In Stock ({selectedVariant.stockQuantity} available)</span>
                      </div>
                    ) : (
                      <div className="flex items-center gap-1.5 text-error font-medium">
                        <span>Out of Stock</span>
                      </div>
                    )
                  ) : product.inStock !== false ? (
                    <div className="flex items-center gap-1.5 text-success font-medium">
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      <span>In Stock • Ready to Dispatch</span>
                    </div>
                  ) : (
                    <div className="flex items-center gap-1.5 text-error font-medium">
                      <span>Out of Stock</span>
                    </div>
                  )}
                </div>

                {/* Price Display */}
                <div className="pt-4">
                  <Price
                    price={displayPrice}
                    originalPrice={displayOriginalPrice}
                    isPriceApproved={displayPriceApproved}
                    size="lg"
                  />
                  {selectedVariant && (
                    <p className="mt-1 text-xs text-text-muted">
                      SKU: <span className="font-mono">{selectedVariant.sku}</span>
                    </p>
                  )}
                </div>
              </div>

              {/* Description Paragraph */}
              <div className="text-xs sm:text-sm text-text-muted font-light leading-relaxed space-y-3">
                <p>
                  {product.description ||
                    "Conceived as an architectural centerpiece for tranquil residential sanctuaries."}
                </p>
              </div>

              {/* Finish / Variant Selector */}
              {variants.length > 0 && (
                <div className="space-y-3 pt-2">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-medium uppercase tracking-widest text-text-muted text-[11px]">
                      Selected Finish:
                    </span>
                    <span className="font-semibold text-primary">
                      {selectedColor}
                    </span>
                  </div>

                  <div className="flex gap-3">
                    {variants.map((v) => (
                      <button
                        key={v.variantId}
                        type="button"
                        onClick={() => {
                          setSelectedVariantId(v.variantId);
                          setUseVariantImage(Boolean(v.image));
                          setQuantity(1);
                        }}
                        className={`group relative p-1 rounded-full border transition-all cursor-pointer ${
                          selectedVariantId === v.variantId
                            ? "border-primary ring-2 ring-primary/20 scale-105"
                            : "border-border hover:border-text-muted"
                        } ${!v.isActive ? "opacity-40" : ""}`}
                        title={v.isActive ? v.name : `${v.name} (Unavailable)`}
                      >
                        <span
                          className="block w-7 h-7 rounded-full shadow-inner"
                          style={{ backgroundColor: v.hex }}
                        />
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {/* Quick Specs Snippet */}
              <div className="p-4 bg-surface-subtle/80 rounded-card border border-border/80 space-y-2 text-xs text-text-muted">
                {product.materials && (
                  <div className="flex items-start gap-2">
                    <Gem className="w-3.5 h-3.5 text-accent shrink-0 mt-0.5" />
                    <span>
                      <strong className="text-text-main font-medium">Materiality:</strong>{" "}
                      {product.materials.join(" • ")}
                    </span>
                  </div>
                )}
                {product.dimensions && (
                  <div className="flex items-start gap-2">
                    <Ruler className="w-3.5 h-3.5 text-accent shrink-0 mt-0.5" />
                    <span>
                      <strong className="text-text-main font-medium">Dimensions:</strong>{" "}
                      {product.dimensions}
                    </span>
                  </div>
                )}
                <div className="flex items-start gap-2">
                  <Clock className="w-3.5 h-3.5 text-accent shrink-0 mt-0.5" />
                  <span>
                    <strong className="text-text-main font-medium">Dispatch:</strong> Ships within 3–5 business days via White-Glove Courier
                  </span>
                </div>
              </div>

              {/* Quantity, Add to Cart & Wishlist Actions */}
              <div className="space-y-3 pt-2">
                <div className="flex items-center gap-3">
                  {/* Quantity Counter */}
                  <div className="flex items-center border border-border rounded-btn bg-surface">
                    <button
                      type="button"
                      onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                      aria-label="Decrease quantity"
                      className="px-3.5 py-3 text-sm text-text-muted hover:text-primary transition-colors cursor-pointer"
                    >
                      -
                    </button>
                    <span className="px-3 py-3 text-xs font-semibold text-primary min-w-[36px] text-center select-none">
                      {quantity}
                    </span>
                    <button
                      type="button"
                      onClick={() => setQuantity((q) => q + 1)}
                      aria-label="Increase quantity"
                      className="px-3 py-3 text-sm text-text-muted hover:text-primary transition-colors cursor-pointer"
                    >
                      +
                    </button>
                  </div>

                  {/* Add to Cart Button */}
                  <Button
                    variant="primary"
                    size="lg"
                    onClick={handleAddToCart}
                    disabled={!canPurchase}
                    leftIcon={<ShoppingBag className="w-4 h-4" />}
                    className="flex-1 shadow-card"
                  >
                    {canPurchase
                      ? "Add to Sanctuary Bag"
                      : !displayPriceApproved
                      ? "Price on Request"
                      : "Currently Unavailable"}
                  </Button>

                  {/* Wishlist Button */}
                  <button
                    type="button"
                    onClick={toggleWishlist}
                    aria-label={isWishlisted ? "Remove from wishlist" : "Add to wishlist"}
                    className="p-3.5 bg-surface border border-border rounded-btn text-text-main hover:text-primary hover:border-text-muted transition-colors cursor-pointer"
                  >
                    <Heart
                      className={`w-5 h-5 transition-colors ${
                        isWishlisted ? "fill-accent text-accent" : "stroke-[1.5]"
                      }`}
                    />
                  </button>
                </div>

                <Link href="/trade" className="block text-center">
                  <span className="text-[11px] uppercase tracking-wider text-accent hover:underline font-medium">
                    Are you an Interior Architect? Request Trade Pricing →
                  </span>
                </Link>
              </div>

              {/* Value Guarantees Grid */}
              <div className="grid grid-cols-3 gap-3 pt-6 border-t border-border text-center text-[10px] text-text-muted">
                <div className="flex flex-col items-center gap-1.5 p-2 rounded-btn bg-surface border border-border/60">
                  <Truck className="w-4 h-4 text-accent" />
                  <span className="font-medium text-text-main">White-Glove</span>
                  <span className="text-[9px] text-text-muted">Full Room Setup</span>
                </div>
                <div className="flex flex-col items-center gap-1.5 p-2 rounded-btn bg-surface border border-border/60">
                  <ShieldCheck className="w-4 h-4 text-accent" />
                  <span className="font-medium text-text-main">10-Year Warranty</span>
                  <span className="text-[9px] text-text-muted">Structural Guarantee</span>
                </div>
                <div className="flex flex-col items-center gap-1.5 p-2 rounded-btn bg-surface border border-border/60">
                  <RefreshCw className="w-4 h-4 text-accent" />
                  <span className="font-medium text-text-main">30-Day Trial</span>
                  <span className="text-[9px] text-text-muted">In-Home Evaluation</span>
                </div>
              </div>

              {/* ============================================================= */}
              {/* INFORMATION ACCORDIONS                                        */}
              {/* ============================================================= */}
              <div className="pt-6 border-t border-border space-y-2">
                {/* Accordion 1: Materials & Craftsmanship */}
                <div className="border border-border rounded-card bg-surface overflow-hidden">
                  <button
                    type="button"
                    onClick={() => toggleAccordion("materials")}
                    className="w-full px-5 py-4 flex items-center justify-between text-xs font-semibold uppercase tracking-widest text-primary text-left cursor-pointer hover:bg-surface-subtle transition-colors"
                  >
                    <span>Materials & Craftsmanship</span>
                    <ChevronDown
                      className={`w-4 h-4 text-text-muted transition-transform duration-200 ${
                        openAccordion === "materials" ? "rotate-180" : ""
                      }`}
                    />
                  </button>
                  {openAccordion === "materials" && (
                    <div className="px-5 pb-5 pt-1 text-xs text-text-muted font-light leading-relaxed border-t border-border/50 space-y-2 animate-fadeIn">
                      <p>
                        Every piece is sourced with uncompromising material honesty. We collaborate exclusively with multi-generational stone carvers and timber artisans across Italy and France.
                      </p>
                      <ul className="list-disc pl-4 space-y-1">
                        <li>Natural geological veining unique to every single artifact</li>
                        <li>Non-toxic, zero-VOC breathable sealant protects against daily water and oils</li>
                        <li>Mortised timber joinery allowing wood to naturally expand and breathe</li>
                      </ul>
                    </div>
                  )}
                </div>

                {/* Accordion 2: Dimensions & Spatial Specifications */}
                <div className="border border-border rounded-card bg-surface overflow-hidden">
                  <button
                    type="button"
                    onClick={() => toggleAccordion("dimensions")}
                    className="w-full px-5 py-4 flex items-center justify-between text-xs font-semibold uppercase tracking-widest text-primary text-left cursor-pointer hover:bg-surface-subtle transition-colors"
                  >
                    <span>Dimensions & Specifications</span>
                    <ChevronDown
                      className={`w-4 h-4 text-text-muted transition-transform duration-200 ${
                        openAccordion === "dimensions" ? "rotate-180" : ""
                      }`}
                    />
                  </button>
                  {openAccordion === "dimensions" && (
                    <div className="px-5 pb-5 pt-1 text-xs text-text-muted font-light leading-relaxed border-t border-border/50 space-y-2 animate-fadeIn">
                      <div className="grid grid-cols-2 gap-2 text-xs">
                        <span className="text-text-main font-medium">Overall Proportions:</span>
                        <span>{product.dimensions || '48"W x 28"D x 15"H'}</span>
                        <span className="text-text-main font-medium">Net Weight:</span>
                        <span>Approx. 135 – 180 lbs (Varies by stone block)</span>
                        <span className="text-text-main font-medium">Seating Clearance:</span>
                        <span>Calibrated low-profile architectural height</span>
                        <span className="text-text-main font-medium">Assembly:</span>
                        <span>Included via White-Glove installation team</span>
                      </div>
                    </div>
                  )}
                </div>

                {/* Accordion 3: White-Glove Delivery */}
                <div className="border border-border rounded-card bg-surface overflow-hidden">
                  <button
                    type="button"
                    onClick={() => toggleAccordion("delivery")}
                    className="w-full px-5 py-4 flex items-center justify-between text-xs font-semibold uppercase tracking-widest text-primary text-left cursor-pointer hover:bg-surface-subtle transition-colors"
                  >
                    <span>White-Glove Delivery & Assembly</span>
                    <ChevronDown
                      className={`w-4 h-4 text-text-muted transition-transform duration-200 ${
                        openAccordion === "delivery" ? "rotate-180" : ""
                      }`}
                    />
                  </button>
                  {openAccordion === "delivery" && (
                    <div className="px-5 pb-5 pt-1 text-xs text-text-muted font-light leading-relaxed border-t border-border/50 space-y-2 animate-fadeIn">
                      <p>
                        We treat delivery as part of the craftsmanship. Our specialized white-glove partners deliver to your room of choice, assemble the furniture, position it to your specifications, and remove all eco-friendly wooden crates.
                      </p>
                      <p>
                        Scheduled appointment windows with 30-minute pre-arrival notice included with every order.
                      </p>
                    </div>
                  )}
                </div>

                {/* Accordion 4: Care & Maintenance */}
                <div className="border border-border rounded-card bg-surface overflow-hidden">
                  <button
                    type="button"
                    onClick={() => toggleAccordion("care")}
                    className="w-full px-5 py-4 flex items-center justify-between text-xs font-semibold uppercase tracking-widest text-primary text-left cursor-pointer hover:bg-surface-subtle transition-colors"
                  >
                    <span>Care & Preservation</span>
                    <ChevronDown
                      className={`w-4 h-4 text-text-muted transition-transform duration-200 ${
                        openAccordion === "care" ? "rotate-180" : ""
                      }`}
                    />
                  </button>
                  {openAccordion === "care" && (
                    <div className="px-5 pb-5 pt-1 text-xs text-text-muted font-light leading-relaxed border-t border-border/50 space-y-2 animate-fadeIn">
                      <p>
                        Dust regularly with a dry, microfiber cloth. For stone and wood surfaces, wipe spills immediately with lukewarm water and mild pH-neutral soap. Avoid abrasive acid cleaners, vinegar, or citrus-based cleansers.
                      </p>
                    </div>
                  )}
                </div>
              </div>
            </div>
          </div>

          {/* ============================================================= */}
          {/* RELATED / COMPLEMENTARY ARTIFACTS SECTION                     */}
          {/* ============================================================= */}
          <div className="mt-24 sm:mt-32 pt-16 border-t border-border">
            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-10">
              <div>
                <span className="text-[10px] sm:text-[11px] font-semibold uppercase tracking-[0.25em] text-accent block mb-2">
                  Harmonious Pairings
                </span>
                <h2 className="text-2xl sm:text-3xl md:text-4xl font-normal font-heading text-primary tracking-tight">
                  Complete the Sanctuary
                </h2>
              </div>
              <Link href={`/products?category=${product.category}`}>
                <Button variant="outline" size="sm">
                  Explore More {product.category}
                </Button>
              </Link>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6 sm:gap-8">
              {relatedProducts.map((rel) => (
                <ProductCard
                  key={rel.id}
                  product={rel}
                  onAddToCart={handleRelatedAddToCart}
                  onQuickView={(p) => {
                    setQuickViewProduct(p);
                    setIsQuickViewOpen(true);
                  }}
                />
              ))}
            </div>
          </div>
        </Container>
      </main>

      {/* Footer */}
      <Footer />

      {/* Quick View Modal for Related Products */}
      <QuickViewModal
        product={quickViewProduct}
        isOpen={isQuickViewOpen}
        onClose={() => {
          setIsQuickViewOpen(false);
          setQuickViewProduct(null);
        }}
        onAddToCart={async (p, q, c, vId) => {
          const res = await addItem(p, q, c, vId);
          if (!res.ok) {
            showToast(res.error || "Unable to add this piece to your Sanctuary Bag.");
            return;
          }
          const colorNotice = c ? ` (${c})` : "";
          showToast(`Added ${q}× "${p.name}${colorNotice}" to Sanctuary Bag`);
        }}
      />
    </div>
  );
};
