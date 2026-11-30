"use client";

import React, { useState } from "react";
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
import { Product } from "@/types/product.types";
import {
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

export interface ProductDetailClientProps {
  product: Product;
  relatedProducts: Product[];
}

export const ProductDetailClient: React.FC<ProductDetailClientProps> = ({
  product,
  relatedProducts,
}) => {
  // Gallery state
  const [selectedImageIndex, setSelectedImageIndex] = useState(0);

  // Variant & Quantity state
  const [selectedColor, setSelectedColor] = useState<string | undefined>(
    product.colors?.[0]?.name
  );
  const [quantity, setQuantity] = useState(1);
  const [isWishlisted, setIsWishlisted] = useState(false);

  // Accordion state (first one open by default)
  const [openAccordion, setOpenAccordion] = useState<string | null>("materials");

  // Cart & Toast state
  const [cartCount, setCartCount] = useState(2);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  // Quick View state for related products
  const [quickViewProduct, setQuickViewProduct] = useState<Product | null>(null);
  const [isQuickViewOpen, setIsQuickViewOpen] = useState(false);

  const showToast = (message: string) => {
    setToastMessage(message);
    setTimeout(() => {
      setToastMessage(null);
    }, 3200);
  };

  const handleAddToCart = () => {
    setCartCount((prev) => prev + quantity);
    const colorNotice = selectedColor ? ` (${selectedColor})` : "";
    showToast(`Added ${quantity}× "${product.name}${colorNotice}" to Sanctuary Bag`);
  };

  const handleRelatedAddToCart = (p: Product) => {
    setCartCount((prev) => prev + 1);
    showToast(`Added 1× "${p.name}" to Sanctuary Bag`);
  };

  const toggleWishlist = () => {
    const nextState = !isWishlisted;
    setIsWishlisted(nextState);
    showToast(
      nextState
        ? `Added "${product.name}" to your Private Wishlist`
        : `Removed "${product.name}" from your Wishlist`
    );
  };

  const toggleAccordion = (id: string) => {
    setOpenAccordion((prev) => (prev === id ? null : id));
  };

  const currentImage = product.images[selectedImageIndex] || product.images[0];

  return (
    <div className="min-h-screen flex flex-col bg-background text-text-main selection:bg-accent selection:text-white">
      {/* Header */}
      <Header
        cartCount={cartCount}
        announcementText="Complimentary White-Glove Installation on Architectural Orders over $2,500"
      />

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
                      onClick={() => setSelectedImageIndex(idx)}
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

                  <div className="flex items-center gap-1.5 text-success font-medium">
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    <span>In Stock • Ready to Dispatch</span>
                  </div>
                </div>

                {/* Price Display */}
                <div className="pt-4">
                  <Price
                    price={product.price}
                    originalPrice={product.originalPrice}
                    size="lg"
                  />
                </div>
              </div>

              {/* Description Paragraph */}
              <div className="text-xs sm:text-sm text-text-muted font-light leading-relaxed space-y-3">
                <p>
                  Conceived as an architectural centerpiece for tranquil residential sanctuaries. 
                  Every element celebrates the raw, unhurried honesty of authentic materials—free from composite veneers or artificial coatings.
                </p>
              </div>

              {/* Finish / Color Variant Selector */}
              {product.colors && product.colors.length > 0 && (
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
                    {product.colors.map((c) => (
                      <button
                        key={c.name}
                        type="button"
                        onClick={() => setSelectedColor(c.name)}
                        className={`group relative p-1 rounded-full border transition-all cursor-pointer ${
                          selectedColor === c.name
                            ? "border-primary ring-2 ring-primary/20 scale-105"
                            : "border-border hover:border-text-muted"
                        }`}
                        title={c.name}
                      >
                        <span
                          className="block w-7 h-7 rounded-full shadow-inner"
                          style={{ backgroundColor: c.hex }}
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
                    leftIcon={<ShoppingBag className="w-4 h-4" />}
                    className="flex-1 shadow-card"
                  >
                    Add to Sanctuary Bag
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
        onAddToCart={(p, q, c) => {
          setCartCount((prev) => prev + q);
          const colorNotice = c ? ` (${c})` : "";
          showToast(`Added ${q}× "${p.name}${colorNotice}" to Sanctuary Bag`);
        }}
      />
    </div>
  );
};
