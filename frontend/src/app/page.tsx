"use client";

import React, { useState } from "react";
import {
  Header,
  Footer,
  Newsletter,
  Container,
  SectionHeading,
  Button,
  Price,
  Breadcrumb,
  ProductGrid,
  CategoryCard,
} from "@/components";
import { MOCK_CATEGORIES, MOCK_PRODUCTS } from "@/lib/mock-data";
import { Product } from "@/types/product.types";
import { ArrowRight, SlidersHorizontal, Sparkles } from "lucide-react";
import { useTheme } from "@/theme";

export default function Home() {
  const { brand } = useTheme();
  const [cartCount, setCartCount] = useState(2);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  const handleAddToCart = (product: Product) => {
    setCartCount((prev) => prev + 1);
    setToastMessage(`Added "${product.name}" to cart`);
    setTimeout(() => setToastMessage(null), 3000);
  };

  const handleQuickView = (product: Product) => {
    setToastMessage(`Quick view opened for: ${product.name}`);
    setTimeout(() => setToastMessage(null), 3000);
  };

  return (
    <div className="min-h-screen flex flex-col bg-background text-text-main">
      {/* 1. Announcement Bar & 2. Header (with 3. DesktopNav, 4. MobileNav, 5. Logo, 6. Search, 7. Account, 8. Cart) */}
      <Header cartCount={cartCount} />

      {/* Floating Interactive Toast */}
      {toastMessage && (
        <aside
          aria-live="polite"
          className="fixed bottom-6 right-6 z-50 px-5 py-3 rounded-card bg-primary text-primary-foreground text-xs shadow-elevated border border-border/20 flex items-center gap-2 animate-fadeIn"
        >
          <Sparkles className="w-3.5 h-3.5 text-accent shrink-0" />
          <span>{toastMessage}</span>
        </aside>
      )}

      <main className="flex-1 py-10 sm:py-16 space-y-16 sm:space-y-24">
        {/* Component Showcase Intro Banner */}
        <Container size="2xl">
          <div className="p-8 sm:p-12 rounded-card bg-surface border border-border shadow-card flex flex-col md:flex-row md:items-center justify-between gap-6">
            <div>
              <span className="text-[11px] font-semibold uppercase tracking-[0.25em] text-accent">
                Component Preview & Design System Catalog
              </span>
              <h1 className="text-3xl sm:text-4xl font-normal font-heading text-primary mt-2">
                Shared E-Commerce Architecture
              </h1>
              <p className="text-sm text-text-muted font-light max-w-xl mt-2">
                All 18 reusable components connected strictly through universal theme tokens and semantic Tailwind classes.
              </p>
            </div>
            <div className="flex items-center gap-3 shrink-0">
              <span className="text-xs px-3.5 py-1.5 rounded-badge bg-surface-subtle border border-border text-text-main font-mono">
                Brand: {brand.name}
              </span>
            </div>
          </div>
        </Container>

        {/* 16. Breadcrumb Component */}
        <Container size="2xl">
          <div className="p-6 bg-surface border border-border rounded-card">
            <p className="text-[11px] font-medium uppercase tracking-widest text-text-muted mb-3">
              16. Breadcrumb Component
            </p>
            <Breadcrumb
              items={[
                { label: "Furnishings", href: "/collections" },
                { label: "Living Sanctuaries", href: "/collections/living" },
                { label: "Travertine Coffee Tables", isCurrent: true },
              ]}
            />
          </div>
        </Container>

        {/* 9. Reusable Buttons & 15. Price Display */}
        <Container size="2xl">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
            {/* Buttons Showcase */}
            <div className="p-8 bg-surface border border-border rounded-card shadow-card space-y-6">
              <div>
                <h3 className="text-lg font-heading text-primary">
                  9. Reusable Buttons
                </h3>
                <p className="text-xs text-text-muted font-light mt-1">
                  Variants, loading states, and responsive luxury button sizing.
                </p>
              </div>

              <div className="flex flex-wrap gap-3 items-center">
                <Button variant="primary">Primary</Button>
                <Button variant="secondary">Secondary</Button>
                <Button variant="outline">Outline</Button>
                <Button variant="accent">Accent</Button>
                <Button variant="ghost">Ghost</Button>
              </div>

              <div className="flex flex-wrap gap-3 items-center pt-2 border-t border-border/60">
                <Button variant="primary" size="sm">Small</Button>
                <Button variant="primary" size="md">Medium</Button>
                <Button variant="primary" size="lg" rightIcon={<ArrowRight className="w-3.5 h-3.5" />}>
                  Large with Icon
                </Button>
                <Button variant="primary" isLoading>Loading</Button>
              </div>
            </div>

            {/* Price Display Showcase */}
            <div className="p-8 bg-surface border border-border rounded-card shadow-card space-y-6">
              <div>
                <h3 className="text-lg font-heading text-primary">
                  15. Price Display
                </h3>
                <p className="text-xs text-text-muted font-light mt-1">
                  Currency formatting, original price strikethroughs, and discount badges.
                </p>
              </div>

              <div className="space-y-4">
                <div className="flex items-center justify-between p-3 bg-surface-subtle rounded-btn">
                  <span className="text-xs text-text-muted">Standard Price (Small):</span>
                  <Price price={850} size="sm" />
                </div>
                <div className="flex items-center justify-between p-3 bg-surface-subtle rounded-btn">
                  <span className="text-xs text-text-muted">Sale Price with Discount (Medium):</span>
                  <Price price={1850} originalPrice={2100} size="md" />
                </div>
                <div className="flex items-center justify-between p-3 bg-surface-subtle rounded-btn">
                  <span className="text-xs text-text-muted">Luxury Heading Price (Large):</span>
                  <Price price={2650} originalPrice={2950} size="lg" />
                </div>
              </div>
            </div>
          </div>
        </Container>

        {/* 11. Section Heading & 14. Category Cards */}
        <Container size="2xl">
          <SectionHeading
            eyebrow="Architectural Spaces"
            title="14. Category Cards"
            description="Curated collections showcasing subtle hover transitions, imagery aspect ratios, and architectural styling."
            action={
              <Button variant="outline" size="sm" rightIcon={<ArrowRight className="w-3.5 h-3.5" />}>
                View All Categories
              </Button>
            }
          />

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
            {MOCK_CATEGORIES.map((category) => (
              <CategoryCard
                key={category.id}
                category={category}
                aspectRatio="portrait"
              />
            ))}
          </div>
        </Container>

        {/* 11. Section Heading, 12. Product Card & 13. Product Grid */}
        <Container size="2xl">
          <SectionHeading
            eyebrow="Curated Artifacts"
            title="12 & 13. Product Card & Grid"
            description="Interactive product cards with secondary image hover swap, wishlist toggle, quick add-to-bag, and color indicators."
            action={
              <Button variant="ghost" size="sm" leftIcon={<SlidersHorizontal className="w-3.5 h-3.5" />}>
                Filter Collection (4)
              </Button>
            }
          />

          <ProductGrid
            products={MOCK_PRODUCTS}
            columns={4}
            onAddToCart={handleAddToCart}
            onQuickView={handleQuickView}
          />
        </Container>

        {/* 18. Newsletter Section */}
        <Newsletter />
      </main>

      {/* 17. Footer */}
      <Footer />
    </div>
  );
}
