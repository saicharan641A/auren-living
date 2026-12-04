"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import {
  Header,
  Footer,
  Newsletter,
  Container,
  SectionHeading,
  Button,
  CategoryCard,
  ProductCard,
  QuickViewModal,
} from "@/components";
import {
  getPublicCategories,
  getPublicProducts,
  getPurchasableVariant,
  isProductPurchasable,
  mapProductSummaryToProduct,
} from "@/lib/catalog-api";
import { ApiClientError } from "@/lib/api";
import { Category, Product } from "@/types/product.types";
import {
  ArrowRight,
  Sparkles,
  ShieldCheck,
  Compass,
  Hammer,
  CheckCircle2,
  Box,
} from "lucide-react";
import { useTheme } from "@/theme";
import { useCartStore } from "@/store/cart.store";

export default function Home() {
  const { brand } = useTheme();
  const addItem = useCartStore((state) => state.addItem);

  // Interactive UI State
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const [selectedProductForQuickView, setSelectedProductForQuickView] = useState<Product | null>(null);
  const [isQuickViewOpen, setIsQuickViewOpen] = useState(false);
  const [activeCategoryFilter, setActiveCategoryFilter] = useState<string>("all");

  // Catalog Data State
  const [categories, setCategories] = useState<Category[]>([]);
  const [categoriesLoading, setCategoriesLoading] = useState(true);
  const [categoriesError, setCategoriesError] = useState<string | null>(null);

  const [products, setProducts] = useState<Product[]>([]);
  const [productsLoading, setProductsLoading] = useState(true);
  const [productsError, setProductsError] = useState<string | null>(null);

  const productsAbortRef = useRef<AbortController | null>(null);
  const productsSeqRef = useRef(0);

  const showToast = (message: string) => {
    setToastMessage(message);
    setTimeout(() => {
      setToastMessage(null);
    }, 3200);
  };

  const loadCategories = useCallback(async (signal?: AbortSignal) => {
    try {
      const res = await getPublicCategories(undefined, signal);
      if (signal?.aborted) return;
      setCategories(res.categories);
      setCategoriesError(null);
    } catch (err) {
      if (signal?.aborted) return;
      setCategoriesError(
        err instanceof ApiClientError
          ? err.message
          : "Unable to load spaces right now."
      );
    } finally {
      if (!signal?.aborted) {
        setCategoriesLoading(false);
      }
    }
  }, []);

  const loadProducts = useCallback(async (categorySlug: string) => {
    productsAbortRef.current?.abort();
    const controller = new AbortController();
    productsAbortRef.current = controller;
    const seq = ++productsSeqRef.current;

    try {
      const res = await getPublicProducts(
        {
          ...(categorySlug !== "all" ? { category: categorySlug } : {}),
          limit: 8,
        },
        controller.signal
      );
      if (controller.signal.aborted || seq !== productsSeqRef.current) return;
      setProducts(res.products.map(mapProductSummaryToProduct));
      setProductsError(null);
    } catch (err) {
      if (controller.signal.aborted || seq !== productsSeqRef.current) return;
      setProductsError(
        err instanceof ApiClientError
          ? err.message
          : "Unable to load featured artifacts."
      );
    } finally {
      if (!controller.signal.aborted && seq === productsSeqRef.current) {
        setProductsLoading(false);
      }
    }
  }, []);

  useEffect(() => {
    const catController = new AbortController();
    async function init() {
      await Promise.all([
        loadCategories(catController.signal),
        loadProducts("all"),
      ]);
    }
    void init();
    return () => {
      catController.abort();
      productsAbortRef.current?.abort();
    };
  }, [loadCategories, loadProducts]);

  const handleCategoryTabClick = (slug: string) => {
    setActiveCategoryFilter(slug);
    setProductsLoading(true);
    setProductsError(null);
    void loadProducts(slug);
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
    const purchasableVariant = getPurchasableVariant(product, preferred?.variantId);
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
    const colorNotice = purchasableVariant?.name || selectedColor ? ` (${purchasableVariant?.name || selectedColor})` : "";
    showToast(`Added ${quantity}× "${product.name}${colorNotice}" to Sanctuary Bag`);
  };

  const handleQuickView = (product: Product) => {
    setSelectedProductForQuickView(product);
    setIsQuickViewOpen(true);
  };

  return (
    <div className="min-h-screen flex flex-col bg-background text-text-main selection:bg-accent selection:text-white">
      {/* 1. Announcement Bar & 2. Header */}
      <Header />

      {/* Floating Interactive Toast Feedback */}
      {toastMessage && (
        <aside
          aria-live="polite"
          className="fixed bottom-6 right-6 z-50 px-5 py-3 rounded-card bg-primary text-primary-foreground text-xs font-medium shadow-elevated border border-border/20 flex items-center gap-2.5 animate-fadeIn"
        >
          <Sparkles className="w-4 h-4 text-accent shrink-0" />
          <span>{toastMessage}</span>
        </aside>
      )}

      <main className="flex-1">
        {/* ================================================================= */}
        {/* 1. FULL-WIDTH LIFESTYLE HERO WITH OVERLAY                         */}
        {/* ================================================================= */}
        <section
          aria-label="Hero Showcase"
          className="relative w-full h-[88vh] min-h-[580px] max-h-[920px] flex items-center justify-center overflow-hidden"
        >
          {/* Background Lifestyle Image */}
          <Image
            src="https://images.unsplash.com/photo-1600210492486-724fe5c67fb0?auto=format&fit=crop&w=2400&q=85"
            alt="Minimalist architectural living room featuring honed travertine and sculptural furniture"
            fill
            priority
            className="object-cover object-center scale-100 transition-transform duration-1000 ease-out"
          />

          {/* Luxury Multi-Stop Vignette Gradient */}
          <div className="absolute inset-0 bg-gradient-to-t from-primary/90 via-primary/45 to-primary/30" />
          <div className="absolute inset-0 bg-primary/20 backdrop-brightness-[0.9]" />

          {/* Hero Content */}
          <Container size="2xl" className="relative z-10 text-primary-foreground">
            <div className="max-w-3xl">
              <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-badge bg-white/10 backdrop-blur-md border border-white/20 mb-6">
                <span className="w-1.5 h-1.5 rounded-full bg-accent animate-pulse" />
                <span className="text-[10px] sm:text-[11px] font-semibold uppercase tracking-[0.28em] text-white">
                  Autumn / Winter 2026 Collection
                </span>
              </div>

              <h1 className="text-4xl sm:text-5xl md:text-6xl lg:text-7xl font-normal font-heading leading-[1.08] tracking-tight text-white mb-6">
                Forms That Calm. <br />
                <span className="italic font-light text-white/90">Spaces That Endure.</span>
              </h1>

              <p className="text-base sm:text-lg md:text-xl text-white/85 font-light leading-relaxed max-w-xl mb-10">
                Sculpted from unfilled Roman travertine, solid French white oak, and tactile Belgian bouclé. Architectural furniture designed as quiet sanctuaries for modern life.
              </p>

              <div className="flex flex-col sm:flex-row gap-4 items-stretch sm:items-center">
                <Button
                  variant="accent"
                  size="lg"
                  rightIcon={<ArrowRight className="w-4 h-4" />}
                  onClick={() => {
                    document.getElementById("collection-section")?.scrollIntoView({ behavior: "smooth" });
                  }}
                  className="shadow-elevated"
                >
                  Explore Collection
                </Button>
                <Link href="/trade">
                  <Button
                    variant="outline"
                    size="lg"
                    className="w-full sm:w-auto text-white border-white/30 hover:bg-white/10 hover:border-white"
                  >
                    Private Design Consultation
                  </Button>
                </Link>
              </div>

              {/* Architectural Value Badges */}
              <div className="mt-14 pt-8 border-t border-white/15 grid grid-cols-2 sm:grid-cols-3 gap-6 text-xs text-white/80 font-light">
                <div className="flex items-center gap-2">
                  <ShieldCheck className="w-4 h-4 text-accent shrink-0" />
                  <span>Roman Travertine & French Oak</span>
                </div>
                <div className="flex items-center gap-2">
                  <Compass className="w-4 h-4 text-accent shrink-0" />
                  <span>Bespoke Custom Proportions</span>
                </div>
                <div className="hidden sm:flex items-center gap-2">
                  <Hammer className="w-4 h-4 text-accent shrink-0" />
                  <span>Heirloom Joinery by Master Artisans</span>
                </div>
              </div>
            </div>
          </Container>
        </section>

        {/* ================================================================= */}
        {/* 2. BRAND MANIFESTO & ARCHITECTURAL PILLARS                        */}
        {/* ================================================================= */}
        <section aria-label="Brand Philosophy" className="py-20 sm:py-28 bg-surface-subtle border-b border-border">
          <Container size="xl">
            <div className="max-w-3xl mx-auto text-center mb-16 sm:mb-20">
              <span className="text-[11px] font-semibold uppercase tracking-[0.25em] text-accent mb-3 block">
                The Philosophy of {brand.name}
              </span>
              <h2 className="text-3xl sm:text-4xl md:text-5xl font-normal font-heading text-primary tracking-tight leading-tight">
                Sanctuary as an Art Form
              </h2>
              <p className="mt-5 text-sm sm:text-base text-text-muted leading-relaxed font-light">
                We reject disposable trends and hurried manufacturing. Every piece in our collection is an architectural study in balance, permanence, and authentic materiality—designed to anchor your space with serene presence.
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-8 lg:gap-12">
              <div className="p-8 bg-surface rounded-card border border-border shadow-card flex flex-col justify-between">
                <div>
                  <div className="w-10 h-10 rounded-btn bg-surface-subtle border border-border flex items-center justify-center text-accent mb-6">
                    <span className="font-heading text-lg font-medium">01</span>
                  </div>
                  <h3 className="text-lg font-heading text-primary mb-2">
                    Honesty in Materials
                  </h3>
                  <p className="text-xs sm:text-sm text-text-muted leading-relaxed font-light">
                    We select raw Italian travertine with natural open fissures, FSC-certified solid oak, and unlacquered bronze that patinas gracefully over decades.
                  </p>
                </div>
                <div className="pt-6 mt-6 border-t border-border/50 text-[11px] uppercase tracking-widest text-accent font-medium">
                  Zero Synthetic Composites
                </div>
              </div>

              <div className="p-8 bg-surface rounded-card border border-border shadow-card flex flex-col justify-between">
                <div>
                  <div className="w-10 h-10 rounded-btn bg-surface-subtle border border-border flex items-center justify-center text-accent mb-6">
                    <span className="font-heading text-lg font-medium">02</span>
                  </div>
                  <h3 className="text-lg font-heading text-primary mb-2">
                    Architectural Proportions
                  </h3>
                  <p className="text-xs sm:text-sm text-text-muted leading-relaxed font-light">
                    Every curve and shadow line is mathematically calibrated. Low-slung profiles open vertical volume, allowing room architecture to breathe.
                  </p>
                </div>
                <div className="pt-6 mt-6 border-t border-border/50 text-[11px] uppercase tracking-widest text-accent font-medium">
                  Calibrated Negative Space
                </div>
              </div>

              <div className="p-8 bg-surface rounded-card border border-border shadow-card flex flex-col justify-between">
                <div>
                  <div className="w-10 h-10 rounded-btn bg-surface-subtle border border-border flex items-center justify-center text-accent mb-6">
                    <span className="font-heading text-lg font-medium">03</span>
                  </div>
                  <h3 className="text-lg font-heading text-primary mb-2">
                    Heirloom Permanence
                  </h3>
                  <p className="text-xs sm:text-sm text-text-muted leading-relaxed font-light">
                    Crafted in small batch editions across northern Italy and France. Hand-mortised joinery and structural integrity warranted for a lifetime of daily living.
                  </p>
                </div>
                <div className="pt-6 mt-6 border-t border-border/50 text-[11px] uppercase tracking-widest text-accent font-medium">
                  Generational Guarantee
                </div>
              </div>
            </div>
          </Container>
        </section>

        {/* ================================================================= */}
        {/* 3. SHOP BY SPACE / CATEGORY SECTION                               */}
        {/* ================================================================= */}
        <section aria-label="Curated Spaces" className="py-20 sm:py-28 bg-surface">
          <Container size="2xl">
            <SectionHeading
              eyebrow="Architectural Spaces"
              title="Curated by Living Sanctuaries"
              description="Explore hand-curated categories sculpted to define harmonious residential environments."
              action={
                <Link href="/collections/all">
                  <Button variant="outline" size="sm" rightIcon={<ArrowRight className="w-3.5 h-3.5" />}>
                    View All Spaces
                  </Button>
                </Link>
              }
            />

            {categoriesLoading ? (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6 animate-pulse">
                {Array.from({ length: 4 }).map((_, idx) => (
                  <div
                    key={idx}
                    className="aspect-[3/4] rounded-card bg-surface-subtle border border-border"
                  />
                ))}
              </div>
            ) : categoriesError ? (
              <div className="p-8 text-center border border-border rounded-card bg-background">
                <p className="text-sm text-text-muted mb-4">{categoriesError}</p>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => {
                    setCategoriesLoading(true);
                    void loadCategories();
                  }}
                >
                  Retry
                </Button>
              </div>
            ) : categories.length === 0 ? (
              <div className="p-8 text-center border border-border rounded-card bg-background text-sm text-text-muted">
                No spaces are currently published.
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
                {categories.map((category) => (
                  <CategoryCard
                    key={category.id}
                    category={category}
                    aspectRatio="portrait"
                  />
                ))}
              </div>
            )}
          </Container>
        </section>

        {/* ================================================================= */}
        {/* 4. FEATURED FURNITURE PRODUCTS WITH INTERACTIVE TABS              */}
        {/* ================================================================= */}
        <section
          id="collection-section"
          aria-label="Featured Collection"
          className="py-20 sm:py-28 bg-background border-t border-border scroll-mt-24"
        >
          <Container size="2xl">
            <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 mb-12">
              <div>
                <span className="text-[11px] font-semibold uppercase tracking-[0.25em] text-accent mb-2.5 block">
                  The Curated Index
                </span>
                <h2 className="text-3xl sm:text-4xl md:text-5xl font-normal font-heading text-primary tracking-tight">
                  Featured Artifacts
                </h2>
                <p className="mt-3 text-sm sm:text-base text-text-muted font-light max-w-lg">
                  Each piece is handcrafted in limited runs. Select finish, scale, and stone selection.
                </p>
              </div>

              {/* Interactive Category Filter Pills */}
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => handleCategoryTabClick("all")}
                  className={`px-4 py-2 text-xs uppercase tracking-widest font-medium rounded-badge transition-all ${
                    activeCategoryFilter === "all"
                      ? "bg-primary text-primary-foreground shadow-subtle"
                      : "bg-surface border border-border text-text-muted hover:text-primary hover:border-text-muted"
                  }`}
                >
                  All
                </button>
                {categories.map((cat) => (
                  <button
                    key={cat.id}
                    type="button"
                    onClick={() => handleCategoryTabClick(cat.slug)}
                    className={`px-4 py-2 text-xs uppercase tracking-widest font-medium rounded-badge transition-all ${
                      activeCategoryFilter === cat.slug
                        ? "bg-primary text-primary-foreground shadow-subtle"
                        : "bg-surface border border-border text-text-muted hover:text-primary hover:border-text-muted"
                    }`}
                  >
                    {cat.name}
                  </button>
                ))}
              </div>
            </div>

            {/* Product Cards Grid */}
            {productsLoading ? (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6 sm:gap-8 animate-pulse">
                {Array.from({ length: 4 }).map((_, idx) => (
                  <div
                    key={idx}
                    className="aspect-[4/5] rounded-card bg-surface border border-border"
                  />
                ))}
              </div>
            ) : productsError ? (
              <div className="p-8 text-center border border-border rounded-card bg-surface">
                <p className="text-sm text-text-muted mb-4">{productsError}</p>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => {
                    setProductsLoading(true);
                    void loadProducts(activeCategoryFilter);
                  }}
                >
                  Retry
                </Button>
              </div>
            ) : products.length === 0 ? (
              <div className="p-10 text-center border border-border rounded-card bg-surface text-sm text-text-muted">
                No artifacts found in this category yet.
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6 sm:gap-8">
                {products.map((product) => (
                  <ProductCard
                    key={product.id}
                    product={product}
                    onAddToCart={(p) => handleAddToCart(p, 1)}
                    onQuickView={handleQuickView}
                  />
                ))}
              </div>
            )}
          </Container>
        </section>

        {/* ================================================================= */}
        {/* 5. EDITORIAL / MATERIALITY MONOGRAPH FEATURE                      */}
        {/* ================================================================= */}
        <section
          aria-label="Materiality Monograph"
          className="py-20 sm:py-28 bg-surface-subtle border-y border-border overflow-hidden"
        >
          <Container size="2xl">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 lg:gap-16 items-center">
              {/* Left Column: Architectural Imagery */}
              <div className="lg:col-span-7 relative">
                <div className="relative aspect-[16/11] w-full rounded-card overflow-hidden shadow-elevated border border-border">
                  <Image
                    src="https://images.unsplash.com/photo-1618221195710-dd6b41faaea6?auto=format&fit=crop&w=1600&q=85"
                    alt="Close-up of honed Italian travertine coffee table with sculptural vase and morning sunlight"
                    fill
                    sizes="(max-width: 1024px) 100vw, 60vw"
                    className="object-cover object-center"
                  />
                  <div className="absolute top-4 left-4 px-3 py-1 bg-primary/90 text-primary-foreground text-[10px] uppercase tracking-widest font-semibold rounded-btn backdrop-blur-sm">
                    Monograph 04 • Tivoli Travertine
                  </div>
                </div>

                {/* Overlapping Floating Inset Image */}
                <div className="hidden sm:block absolute -bottom-8 -right-8 w-52 h-64 rounded-card overflow-hidden shadow-elevated border-4 border-surface">
                  <Image
                    src="https://images.unsplash.com/photo-1586023492125-27b2c045efd7?auto=format&fit=crop&w=600&q=80"
                    alt="Detail of artisan hand-beveling stone edge"
                    fill
                    className="object-cover"
                  />
                </div>
              </div>

              {/* Right Column: Editorial Craft Story */}
              <div className="lg:col-span-5 space-y-6 lg:pl-6">
                <div>
                  <span className="text-[11px] font-semibold uppercase tracking-[0.25em] text-accent block mb-2">
                    Material Focus
                  </span>
                  <h2 className="text-3xl sm:text-4xl font-normal font-heading text-primary tracking-tight leading-tight">
                    Quarried in Tivoli. <br />
                    <span className="italic font-light">Honed by Hand.</span>
                  </h2>
                </div>

                <p className="text-sm sm:text-base text-text-muted leading-relaxed font-light">
                  Formed over millennia by mineral spring deposits, Roman travertine carries organic porosity and geological veining that makes each tabletop an unrepeatable work of sculpture.
                </p>

                <div className="space-y-3 pt-2">
                  <div className="flex items-start gap-3">
                    <CheckCircle2 className="w-4 h-4 text-accent shrink-0 mt-0.5" />
                    <span className="text-xs sm:text-sm text-text-main font-light">
                      <strong>Hand-beveled bullnose edging:</strong> Smooth tactile transitions designed for intimate living spaces.
                    </span>
                  </div>
                  <div className="flex items-start gap-3">
                    <CheckCircle2 className="w-4 h-4 text-accent shrink-0 mt-0.5" />
                    <span className="text-xs sm:text-sm text-text-main font-light">
                      <strong>Breathable matte sealant:</strong> Preserves authentic organic texture while resisting daily spills.
                    </span>
                  </div>
                  <div className="flex items-start gap-3">
                    <CheckCircle2 className="w-4 h-4 text-accent shrink-0 mt-0.5" />
                    <span className="text-xs sm:text-sm text-text-main font-light">
                      <strong>Vein-matched monolithic pedestals:</strong> Balanced architectural stability without visible hardware.
                    </span>
                  </div>
                </div>

                <div className="pt-4 flex flex-wrap gap-4 items-center">
                  <Link href="/stories/travertine-monograph">
                    <Button variant="primary" size="md" rightIcon={<ArrowRight className="w-3.5 h-3.5" />}>
                      Read the Material Monograph
                    </Button>
                  </Link>
                  <span className="text-xs text-text-muted italic">
                    Reading time: 4 min
                  </span>
                </div>
              </div>
            </div>
          </Container>
        </section>

        {/* ================================================================= */}
        {/* 6. ARCHITECTURAL TRADE & BESPOKE COMMISSION BANNER                */}
        {/* ================================================================= */}
        <section aria-label="Trade Program" className="py-20 sm:py-24 bg-primary text-primary-foreground">
          <Container size="xl">
            <div className="flex flex-col lg:flex-row items-center justify-between gap-10">
              <div className="max-w-2xl text-center lg:text-left">
                <div className="inline-flex items-center gap-2 px-3 py-1 rounded-badge bg-white/10 border border-white/20 mb-4">
                  <Box className="w-3.5 h-3.5 text-accent" />
                  <span className="text-[10px] uppercase tracking-widest text-accent font-semibold">
                    Architects & Interior Designers
                  </span>
                </div>
                <h2 className="text-2xl sm:text-3xl md:text-4xl font-normal font-heading text-white tracking-tight">
                  Complimentary Material Swatch Box
                </h2>
                <p className="mt-3 text-sm text-primary-foreground/80 font-light leading-relaxed">
                  Experience our tactile stone samples, hand-dyed bouclés, and smoked oak finishes in your own studio lighting before commissioning your space.
                </p>
              </div>

              <div className="flex flex-col sm:flex-row gap-3 shrink-0">
                <Link href="/trade">
                  <Button
                    variant="accent"
                    size="lg"
                    rightIcon={<ArrowRight className="w-3.5 h-3.5" />}
                    className="w-full sm:w-auto"
                  >
                    Request Sample Box
                  </Button>
                </Link>
                <Link href="/concierge">
                  <Button
                    variant="outline"
                    size="lg"
                    className="w-full sm:w-auto text-white border-white/30 hover:bg-white/10 hover:border-white"
                  >
                    Speak to Concierge
                  </Button>
                </Link>
              </div>
            </div>
          </Container>
        </section>

        {/* ================================================================= */}
        {/* 7. NEWSLETTER SECTION                                             */}
        {/* ================================================================= */}
        <Newsletter
          eyebrow="Private Client Circle"
          title="Inspiration for Considered Living"
          description="Receive private invitations to seasonal previews, design monographs, and bespoke commission openings."
        />
      </main>

      {/* ================================================================= */}
      {/* 8. COMPLETE FOOTER                                                */}
      {/* ================================================================= */}
      <Footer />

      {/* ================================================================= */}
      {/* QUICK VIEW INTERACTIVE MODAL                                      */}
      {/* ================================================================= */}
      <QuickViewModal
        product={selectedProductForQuickView}
        isOpen={isQuickViewOpen}
        onClose={() => {
          setIsQuickViewOpen(false);
          setSelectedProductForQuickView(null);
        }}
        onAddToCart={handleAddToCart}
      />
    </div>
  );
}
