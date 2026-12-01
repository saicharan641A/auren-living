"use client";

import React, { useState, useMemo } from "react";
import {
  Header,
  Footer,
  Container,
  Breadcrumb,
  ProductCard,
  QuickViewModal,
  Button,
} from "@/components";
import { MOCK_PRODUCTS } from "@/lib/mock-data";
import { Product } from "@/types/product.types";
import {
  SlidersHorizontal,
  X,
  Search,
  ArrowUpDown,
  Sparkles,
  RotateCcw,
  Check,
} from "lucide-react";
import { useCartStore } from "@/store/cart.store";

type SortOption = "featured" | "price-asc" | "price-desc" | "rating" | "newest";

export interface ShopPageProps {
  initialCategory?: string;
  initialSort?: SortOption;
}

export default function ProductsPage({
  initialCategory,
  initialSort = "featured",
}: ShopPageProps) {
  const addItem = useCartStore((state) => state.addItem);

  // Filter States
  const [selectedCategory, setSelectedCategory] = useState<string>(
    initialCategory || "All"
  );
  const [selectedPriceRange, setSelectedPriceRange] = useState<string>("all");
  const [selectedMaterial, setSelectedMaterial] = useState<string>("all");
  const [onlySale, setOnlySale] = useState<boolean>(false);
  const [onlyNew, setOnlyNew] = useState<boolean>(false);
  const [searchQuery, setSearchQuery] = useState<string>("");
  const [sortBy, setSortBy] = useState<SortOption>(initialSort);

  // Mobile Drawer State
  const [isMobileFilterOpen, setIsMobileFilterOpen] = useState(false);

  // Cart & Wishlist Interaction States
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const [quickViewProduct, setQuickViewProduct] = useState<Product | null>(null);
  const [isQuickViewOpen, setIsQuickViewOpen] = useState(false);

  const showToast = (message: string) => {
    setToastMessage(message);
    setTimeout(() => {
      setToastMessage(null);
    }, 3200);
  };

  const handleAddToCart = (product: Product, quantity = 1, selectedColor?: string) => {
    addItem(product, quantity, selectedColor);
    const colorNotice = selectedColor ? ` (${selectedColor})` : "";
    showToast(`Added ${quantity}× "${product.name}${colorNotice}" to Sanctuary Bag`);
  };

  const handleQuickView = (product: Product) => {
    setQuickViewProduct(product);
    setIsQuickViewOpen(true);
  };

  // Categories list with counts
  const categories = useMemo(() => {
    return ["All", "Living", "Dining", "Bedroom", "Lighting", "Objects"];
  }, []);

  // Materials extracted from data
  const materials = useMemo(() => {
    return [
      "All",
      "Roman Travertine",
      "French White Oak",
      "Textured Bouclé",
      "Spanish Alabaster",
      "Bronze",
      "Italian Marble",
      "Volcanic Stoneware",
    ];
  }, []);

  // Filter and Sort Pipeline
  const filteredProducts = useMemo(() => {
    let result = [...MOCK_PRODUCTS];

    // 1. Category Filter
    if (selectedCategory !== "All") {
      result = result.filter(
        (p) => p.category.toLowerCase() === selectedCategory.toLowerCase()
      );
    }

    // 2. Price Range Filter
    if (selectedPriceRange !== "all") {
      if (selectedPriceRange === "under-1000") {
        result = result.filter((p) => p.price < 1000);
      } else if (selectedPriceRange === "1000-2000") {
        result = result.filter((p) => p.price >= 1000 && p.price <= 2000);
      } else if (selectedPriceRange === "2000-3000") {
        result = result.filter((p) => p.price > 2000 && p.price <= 3000);
      } else if (selectedPriceRange === "over-3000") {
        result = result.filter((p) => p.price > 3000);
      }
    }

    // 3. Material Filter
    if (selectedMaterial !== "all") {
      result = result.filter((p) =>
        p.materials?.some((m) =>
          m.toLowerCase().includes(selectedMaterial.toLowerCase())
        )
      );
    }

    // 4. On Sale Filter
    if (onlySale) {
      result = result.filter(
        (p) => p.originalPrice !== undefined && p.originalPrice > p.price
      );
    }

    // 5. New Arrivals Filter
    if (onlyNew) {
      result = result.filter((p) => p.isNewArrival);
    }

    // 6. Live Search Query
    if (searchQuery.trim().length > 0) {
      const q = searchQuery.toLowerCase().trim();
      result = result.filter(
        (p) =>
          p.name.toLowerCase().includes(q) ||
          p.subtitle?.toLowerCase().includes(q) ||
          p.category.toLowerCase().includes(q) ||
          p.materials?.some((m) => m.toLowerCase().includes(q))
      );
    }

    // 7. Sorting
    switch (sortBy) {
      case "price-asc":
        result.sort((a, b) => a.price - b.price);
        break;
      case "price-desc":
        result.sort((a, b) => b.price - a.price);
        break;
      case "rating":
        result.sort((a, b) => (b.rating || 0) - (a.rating || 0));
        break;
      case "newest":
        result.sort((a, b) => (b.isNewArrival ? 1 : 0) - (a.isNewArrival ? 1 : 0));
        break;
      case "featured":
      default:
        result.sort((a, b) => (b.isBestseller ? 1 : 0) - (a.isBestseller ? 1 : 0));
        break;
    }

    return result;
  }, [
    selectedCategory,
    selectedPriceRange,
    selectedMaterial,
    onlySale,
    onlyNew,
    searchQuery,
    sortBy,
  ]);

  // Count active filters
  const activeFilterCount =
    (selectedCategory !== "All" ? 1 : 0) +
    (selectedPriceRange !== "all" ? 1 : 0) +
    (selectedMaterial !== "all" ? 1 : 0) +
    (onlySale ? 1 : 0) +
    (onlyNew ? 1 : 0) +
    (searchQuery.trim().length > 0 ? 1 : 0);

  const resetFilters = () => {
    setSelectedCategory("All");
    setSelectedPriceRange("all");
    setSelectedMaterial("all");
    setOnlySale(false);
    setOnlyNew(false);
    setSearchQuery("");
    setSortBy("featured");
  };

  return (
    <div className="min-h-screen flex flex-col bg-background text-text-main selection:bg-accent selection:text-white">
      {/* Header */}
      <Header
        announcementText="Complimentary White-Glove Installation on Architectural Orders over $2,500"
      />

      {/* Floating Toast */}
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
          <div className="mb-6">
            <Breadcrumb
              items={[
                { label: "Furnishings", href: "/products" },
                ...(selectedCategory !== "All"
                  ? [{ label: selectedCategory, isCurrent: true }]
                  : [{ label: "All Collections", isCurrent: true }]),
              ]}
            />
          </div>

          {/* Page Heading & Narrative */}
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 pb-8 border-b border-border">
            <div className="max-w-2xl">
              <span className="text-[10px] sm:text-[11px] font-semibold uppercase tracking-[0.25em] text-accent block mb-2">
                Curated Catalog • 2026
              </span>
              <h1 className="text-3xl sm:text-4xl md:text-5xl font-normal font-heading text-primary tracking-tight">
                {selectedCategory === "All"
                  ? "Architectural Furnishings"
                  : `${selectedCategory} Sanctuaries`}
              </h1>
              <p className="mt-3 text-xs sm:text-sm text-text-muted font-light leading-relaxed">
                Honest materials, sculptural geometry, and timeless proportions. Every piece is handcrafted in limited European runs with zero synthetic composites.
              </p>
            </div>

            <div className="flex items-center gap-3">
              <span className="text-xs uppercase tracking-widest text-text-muted font-medium bg-surface px-3 py-1.5 rounded-badge border border-border">
                {filteredProducts.length} {filteredProducts.length === 1 ? "Piece" : "Pieces"} Available
              </span>
            </div>
          </div>

          {/* Control Bar: Search, Mobile Filter Trigger, Sort */}
          <div className="py-6 flex flex-col md:flex-row items-stretch md:items-center justify-between gap-4 border-b border-border">
            {/* Live Search Input */}
            <div className="relative flex-1 max-w-md">
              <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-text-muted stroke-[1.5]" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search collection by piece, finish, or stone..."
                className="w-full pl-10 pr-9 py-2.5 bg-surface border border-border rounded-input text-xs text-primary placeholder:text-text-muted/60 focus:outline-none focus:border-accent focus:ring-1 focus:ring-accent transition-colors"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery("")}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-text-muted hover:text-primary p-0.5"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>

            <div className="flex items-center justify-between md:justify-end gap-3">
              {/* Mobile Filter Button */}
              <button
                type="button"
                onClick={() => setIsMobileFilterOpen(true)}
                className="lg:hidden flex items-center gap-2 px-4 py-2.5 bg-surface border border-border rounded-btn text-xs font-medium text-text-main hover:bg-surface-subtle transition-colors"
              >
                <SlidersHorizontal className="w-3.5 h-3.5 text-accent" />
                <span>Filters</span>
                {activeFilterCount > 0 && (
                  <span className="ml-1 w-4 h-4 rounded-full bg-primary text-primary-foreground text-[10px] font-semibold flex items-center justify-center">
                    {activeFilterCount}
                  </span>
                )}
              </button>

              {/* Sort Dropdown */}
              <div className="flex items-center gap-2 bg-surface border border-border rounded-btn px-3 py-2">
                <ArrowUpDown className="w-3.5 h-3.5 text-text-muted stroke-[1.5]" />
                <label htmlFor="sort-select" className="text-[11px] uppercase tracking-wider text-text-muted font-medium shrink-0">
                  Sort:
                </label>
                <select
                  id="sort-select"
                  value={sortBy}
                  onChange={(e) => setSortBy(e.target.value as SortOption)}
                  className="bg-transparent text-xs font-medium text-primary focus:outline-none cursor-pointer pr-1"
                >
                  <option value="featured">Featured Curations</option>
                  <option value="newest">Newest Releases</option>
                  <option value="price-asc">Price: Low to High</option>
                  <option value="price-desc">Price: High to Low</option>
                  <option value="rating">Highest Rated</option>
                </select>
              </div>
            </div>
          </div>

          {/* Active Filter Pills Bar */}
          {activeFilterCount > 0 && (
            <div className="py-3 flex items-center flex-wrap gap-2 border-b border-border/70 text-xs animate-fadeIn">
              <span className="text-[11px] uppercase tracking-widest text-text-muted font-medium mr-1">
                Active Filters:
              </span>

              {selectedCategory !== "All" && (
                <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-badge bg-surface border border-border text-xs text-primary">
                  <span>Category: {selectedCategory}</span>
                  <button
                    type="button"
                    onClick={() => setSelectedCategory("All")}
                    className="hover:text-accent"
                    aria-label={`Remove category filter for ${selectedCategory}`}
                  >
                    <X className="w-3 h-3" />
                  </button>
                </span>
              )}

              {selectedPriceRange !== "all" && (
                <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-badge bg-surface border border-border text-xs text-primary">
                  <span>
                    Price:{" "}
                    {selectedPriceRange === "under-1000"
                      ? "Under $1,000"
                      : selectedPriceRange === "1000-2000"
                      ? "$1,000 - $2,000"
                      : selectedPriceRange === "2000-3000"
                      ? "$2,000 - $3,000"
                      : "Over $3,000"}
                  </span>
                  <button
                    type="button"
                    onClick={() => setSelectedPriceRange("all")}
                    className="hover:text-accent"
                    aria-label="Remove price filter"
                  >
                    <X className="w-3 h-3" />
                  </button>
                </span>
              )}

              {selectedMaterial !== "all" && (
                <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-badge bg-surface border border-border text-xs text-primary">
                  <span>Material: {selectedMaterial}</span>
                  <button
                    type="button"
                    onClick={() => setSelectedMaterial("all")}
                    className="hover:text-accent"
                    aria-label={`Remove material filter for ${selectedMaterial}`}
                  >
                    <X className="w-3 h-3" />
                  </button>
                </span>
              )}

              {onlySale && (
                <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-badge bg-surface border border-border text-xs text-primary">
                  <span>Special Offers Only</span>
                  <button
                    type="button"
                    onClick={() => setOnlySale(false)}
                    className="hover:text-accent"
                    aria-label="Remove sale filter"
                  >
                    <X className="w-3 h-3" />
                  </button>
                </span>
              )}

              {onlyNew && (
                <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-badge bg-surface border border-border text-xs text-primary">
                  <span>New Arrivals Only</span>
                  <button
                    type="button"
                    onClick={() => setOnlyNew(false)}
                    className="hover:text-accent"
                    aria-label="Remove new arrivals filter"
                  >
                    <X className="w-3 h-3" />
                  </button>
                </span>
              )}

              {searchQuery && (
                <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-badge bg-surface border border-border text-xs text-primary">
                  <span>Keyword: &ldquo;{searchQuery}&rdquo;</span>
                  <button
                    type="button"
                    onClick={() => setSearchQuery("")}
                    className="hover:text-accent"
                    aria-label="Remove search query filter"
                  >
                    <X className="w-3 h-3" />
                  </button>
                </span>
              )}

              <button
                type="button"
                onClick={resetFilters}
                className="inline-flex items-center gap-1 text-[11px] uppercase tracking-wider text-accent hover:underline font-medium ml-2 cursor-pointer"
              >
                <RotateCcw className="w-3 h-3" />
                <span>Reset All</span>
              </button>
            </div>
          )}

          {/* Main Content Layout: Sidebar + Product Grid */}
          <div className="pt-8 grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-start">
            {/* Desktop Filters Sidebar */}
            <aside aria-label="Catalog Filters" className="hidden lg:block lg:col-span-3 space-y-8 sticky top-28">
              {/* Category Filter */}
              <div className="space-y-3 pb-6 border-b border-border">
                <h3 className="text-xs font-semibold uppercase tracking-[0.2em] text-accent">
                  Categories
                </h3>
                <div className="space-y-1">
                  {categories.map((cat) => {
                    const count =
                      cat === "All"
                        ? MOCK_PRODUCTS.length
                        : MOCK_PRODUCTS.filter(
                            (p) => p.category.toLowerCase() === cat.toLowerCase()
                          ).length;

                    return (
                      <button
                        key={cat}
                        type="button"
                        onClick={() => setSelectedCategory(cat)}
                        className={`w-full flex items-center justify-between px-2.5 py-1.5 rounded-btn text-xs transition-colors text-left cursor-pointer ${
                          selectedCategory === cat
                            ? "bg-surface font-semibold text-primary shadow-subtle border border-border"
                            : "text-text-muted hover:text-primary hover:bg-surface-subtle"
                        }`}
                      >
                        <span>{cat}</span>
                        <span className="text-[11px] font-mono text-text-muted/70">
                          {count}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Price Range Filter */}
              <div className="space-y-3 pb-6 border-b border-border">
                <h3 className="text-xs font-semibold uppercase tracking-[0.2em] text-accent">
                  Price Range
                </h3>
                <div className="space-y-1 text-xs">
                  {[
                    { id: "all", label: "All Price Points" },
                    { id: "under-1000", label: "Under $1,000" },
                    { id: "1000-2000", label: "$1,000 – $2,000" },
                    { id: "2000-3000", label: "$2,000 – $3,000" },
                    { id: "over-3000", label: "Over $3,000" },
                  ].map((range) => (
                    <label
                      key={range.id}
                      className="flex items-center gap-2.5 py-1 px-2 rounded-btn cursor-pointer hover:bg-surface-subtle text-text-main"
                    >
                      <input
                        type="radio"
                        name="price-filter"
                        checked={selectedPriceRange === range.id}
                        onChange={() => setSelectedPriceRange(range.id)}
                        className="accent-primary w-3.5 h-3.5"
                      />
                      <span>{range.label}</span>
                    </label>
                  ))}
                </div>
              </div>

              {/* Material Filter */}
              <div className="space-y-3 pb-6 border-b border-border">
                <h3 className="text-xs font-semibold uppercase tracking-[0.2em] text-accent">
                  Raw Materiality
                </h3>
                <div className="space-y-1 text-xs">
                  {materials.map((mat) => (
                    <label
                      key={mat}
                      className="flex items-center gap-2.5 py-1 px-2 rounded-btn cursor-pointer hover:bg-surface-subtle text-text-main"
                    >
                      <input
                        type="radio"
                        name="material-filter"
                        checked={
                          mat === "All"
                            ? selectedMaterial === "all"
                            : selectedMaterial.toLowerCase() === mat.toLowerCase()
                        }
                        onChange={() =>
                          setSelectedMaterial(mat === "All" ? "all" : mat)
                        }
                        className="accent-primary w-3.5 h-3.5"
                      />
                      <span>{mat}</span>
                    </label>
                  ))}
                </div>
              </div>

              {/* Special Toggles (Sale / New) */}
              <div className="space-y-3">
                <h3 className="text-xs font-semibold uppercase tracking-[0.2em] text-accent">
                  Curated Editions
                </h3>
                <div className="space-y-2 text-xs">
                  <label className="flex items-center gap-2.5 py-1 px-2 rounded-btn cursor-pointer hover:bg-surface-subtle text-text-main">
                    <input
                      type="checkbox"
                      checked={onlyNew}
                      onChange={(e) => setOnlyNew(e.target.checked)}
                      className="accent-primary w-3.5 h-3.5 rounded"
                    />
                    <span>New Arrivals Only</span>
                  </label>
                  <label className="flex items-center gap-2.5 py-1 px-2 rounded-btn cursor-pointer hover:bg-surface-subtle text-text-main">
                    <input
                      type="checkbox"
                      checked={onlySale}
                      onChange={(e) => setOnlySale(e.target.checked)}
                      className="accent-primary w-3.5 h-3.5 rounded"
                    />
                    <span>Special Archival Offers</span>
                  </label>
                </div>
              </div>
            </aside>

            {/* Product Grid Area */}
            <div className="lg:col-span-9">
              {filteredProducts.length === 0 ? (
                <div className="py-20 px-6 text-center bg-surface border border-dashed border-border rounded-card">
                  <div className="w-12 h-12 rounded-full bg-surface-subtle border border-border flex items-center justify-center mx-auto mb-4 text-text-muted">
                    <Search className="w-5 h-5" />
                  </div>
                  <h3 className="text-lg font-heading text-primary mb-2">
                    No Architectural Artifacts Found
                  </h3>
                  <p className="text-xs sm:text-sm text-text-muted font-light max-w-md mx-auto mb-6 leading-relaxed">
                    We could not find any furnishings matching your active filter criteria. Try adjusting your search keywords, price range, or category.
                  </p>
                  <Button variant="outline" size="sm" onClick={resetFilters}>
                    Clear All Filters
                  </Button>
                </div>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6 sm:gap-8">
                  {filteredProducts.map((product) => (
                    <ProductCard
                      key={product.id}
                      product={product}
                      onAddToCart={(p) => handleAddToCart(p, 1)}
                      onQuickView={handleQuickView}
                    />
                  ))}
                </div>
              )}
            </div>
          </div>
        </Container>
      </main>

      {/* Footer */}
      <Footer />

      {/* Quick View Modal */}
      <QuickViewModal
        product={quickViewProduct}
        isOpen={isQuickViewOpen}
        onClose={() => {
          setIsQuickViewOpen(false);
          setQuickViewProduct(null);
        }}
        onAddToCart={handleAddToCart}
      />

      {/* Responsive Mobile Filter Drawer */}
      {isMobileFilterOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Filter Catalog"
          className="fixed inset-0 z-50 flex lg:hidden bg-primary/50 backdrop-blur-sm animate-fadeIn"
          onClick={() => setIsMobileFilterOpen(false)}
        >
          <div
            className="w-full max-w-sm h-full bg-surface border-r border-border shadow-elevated flex flex-col justify-between overflow-y-auto animate-slideInLeft"
            onClick={(e) => e.stopPropagation()}
          >
            <div>
              <div className="p-5 border-b border-border flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <SlidersHorizontal className="w-4 h-4 text-accent" />
                  <span className="text-xs font-semibold uppercase tracking-widest text-primary">
                    Refine Catalog
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => setIsMobileFilterOpen(false)}
                  className="p-1.5 text-text-muted hover:text-primary rounded cursor-pointer"
                >
                  <X className="w-5 h-5 stroke-[1.5]" />
                </button>
              </div>

              {/* Mobile Filter Options */}
              <div className="p-6 space-y-6">
                {/* Categories */}
                <div className="space-y-3">
                  <h4 className="text-xs font-semibold uppercase tracking-[0.2em] text-accent">
                    Category
                  </h4>
                  <div className="grid grid-cols-2 gap-1.5">
                    {categories.map((cat) => (
                      <button
                        key={cat}
                        type="button"
                        onClick={() => setSelectedCategory(cat)}
                        className={`px-3 py-2 text-xs rounded-btn text-left transition-colors cursor-pointer ${
                          selectedCategory === cat
                            ? "bg-primary text-primary-foreground font-semibold"
                            : "bg-surface-subtle text-text-muted hover:text-primary"
                        }`}
                      >
                        {cat}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Price */}
                <div className="space-y-3 pt-4 border-t border-border">
                  <h4 className="text-xs font-semibold uppercase tracking-[0.2em] text-accent">
                    Price Range
                  </h4>
                  <div className="space-y-1.5 text-xs">
                    {[
                      { id: "all", label: "All Prices" },
                      { id: "under-1000", label: "Under $1,000" },
                      { id: "1000-2000", label: "$1,000 – $2,000" },
                      { id: "2000-3000", label: "$2,000 – $3,000" },
                      { id: "over-3000", label: "Over $3,000" },
                    ].map((range) => (
                      <label
                        key={range.id}
                        className="flex items-center gap-2 py-1 cursor-pointer text-text-main"
                      >
                        <input
                          type="radio"
                          name="mobile-price"
                          checked={selectedPriceRange === range.id}
                          onChange={() => setSelectedPriceRange(range.id)}
                          className="accent-primary"
                        />
                        <span>{range.label}</span>
                      </label>
                    ))}
                  </div>
                </div>

                {/* Material */}
                <div className="space-y-3 pt-4 border-t border-border">
                  <h4 className="text-xs font-semibold uppercase tracking-[0.2em] text-accent">
                    Materials
                  </h4>
                  <div className="space-y-1.5 text-xs">
                    {materials.map((mat) => (
                      <label
                        key={mat}
                        className="flex items-center gap-2 py-1 cursor-pointer text-text-main"
                      >
                        <input
                          type="radio"
                          name="mobile-material"
                          checked={
                            mat === "All"
                              ? selectedMaterial === "all"
                              : selectedMaterial.toLowerCase() === mat.toLowerCase()
                          }
                          onChange={() =>
                            setSelectedMaterial(mat === "All" ? "all" : mat)
                          }
                          className="accent-primary"
                        />
                        <span>{mat}</span>
                      </label>
                    ))}
                  </div>
                </div>

                {/* Toggles */}
                <div className="space-y-3 pt-4 border-t border-border text-xs">
                  <label className="flex items-center gap-2 py-1 cursor-pointer text-text-main">
                    <input
                      type="checkbox"
                      checked={onlyNew}
                      onChange={(e) => setOnlyNew(e.target.checked)}
                      className="accent-primary rounded"
                    />
                    <span>New Arrivals Only</span>
                  </label>
                  <label className="flex items-center gap-2 py-1 cursor-pointer text-text-main">
                    <input
                      type="checkbox"
                      checked={onlySale}
                      onChange={(e) => setOnlySale(e.target.checked)}
                      className="accent-primary rounded"
                    />
                    <span>Special Offers Only</span>
                  </label>
                </div>
              </div>
            </div>

            {/* Bottom Drawer Actions */}
            <div className="p-4 border-t border-border bg-surface flex gap-3">
              <Button
                variant="outline"
                size="md"
                onClick={resetFilters}
                className="flex-1"
              >
                Reset
              </Button>
              <Button
                variant="primary"
                size="md"
                onClick={() => setIsMobileFilterOpen(false)}
                className="flex-1"
                leftIcon={<Check className="w-3.5 h-3.5" />}
              >
                Apply ({filteredProducts.length})
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
