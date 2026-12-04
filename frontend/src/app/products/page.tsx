"use client";

import React, {
  Suspense,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { useRouter, useSearchParams } from "next/navigation";
import {
  Header,
  Footer,
  Container,
  Breadcrumb,
  ProductCard,
  QuickViewModal,
  Button,
} from "@/components";
import {
  getPublicProducts,
  getPurchasableVariant,
  isProductPurchasable,
  mapProductSummaryToProduct,
  type CatalogFacetsDTO,
  type ListPublicProductsQuery,
  type PublicProductSortOption,
} from "@/lib/catalog-api";
import { ApiClientError } from "@/lib/api";
import { Product } from "@/types/product.types";
import {
  SlidersHorizontal,
  X,
  Search,
  ArrowUpDown,
  Sparkles,
  RotateCcw,
  Check,
  ChevronLeft,
  ChevronRight,
  AlertCircle,
} from "lucide-react";
import { useCartStore } from "@/store/cart.store";
import { formatCurrency } from "@/lib/utils";
import { useTheme } from "@/theme";

const PAGE_LIMIT = 12;

type PricePresetId =
  | "all"
  | "under-100000"
  | "100000-200000"
  | "200000-300000"
  | "over-300000";

function pricePresetToPaise(preset: PricePresetId): {
  minPricePaise?: number;
  maxPricePaise?: number;
} {
  switch (preset) {
    case "under-100000":
      return { maxPricePaise: 10_000_000 };
    case "100000-200000":
      return { minPricePaise: 10_000_000, maxPricePaise: 20_000_000 };
    case "200000-300000":
      return { minPricePaise: 20_000_000, maxPricePaise: 30_000_000 };
    case "over-300000":
      return { minPricePaise: 30_000_000 };
    default:
      return {};
  }
}

export interface ShopPageProps {
  initialCategory?: string;
  initialSort?: PublicProductSortOption;
}

function ProductsPageContent({
  initialCategory,
  initialSort = "featured",
}: ShopPageProps) {
  const { commerce } = useTheme();
  const router = useRouter();
  const searchParams = useSearchParams();
  const addItem = useCartStore((state) => state.addItem);

  const priceRangeOptions = useMemo(() => {
    const { code, locale } = commerce.currency;
    const fmt = (val: number) => formatCurrency(val, code, locale);
    return [
      { id: "all" as PricePresetId, label: "All Price Points" },
      { id: "under-100000" as PricePresetId, label: `Under ${fmt(100000)}` },
      {
        id: "100000-200000" as PricePresetId,
        label: `${fmt(100000)} – ${fmt(200000)}`,
      },
      {
        id: "200000-300000" as PricePresetId,
        label: `${fmt(200000)} – ${fmt(300000)}`,
      },
      { id: "over-300000" as PricePresetId, label: `Over ${fmt(300000)}` },
    ];
  }, [commerce.currency]);

  // Initialize from URL params
  const [selectedCategory, setSelectedCategory] = useState<string>(
    searchParams.get("category")?.toLowerCase() ||
      initialCategory?.toLowerCase() ||
      "all"
  );
  const [selectedSubCategory, setSelectedSubCategory] = useState<string>(
    searchParams.get("subCategory")?.toLowerCase() || ""
  );
  const [selectedPriceRange, setSelectedPriceRange] = useState<PricePresetId>(
    (searchParams.get("price") as PricePresetId) || "all"
  );
  const [selectedMaterial, setSelectedMaterial] = useState<string>(
    searchParams.get("material") || "all"
  );
  const [onlySale, setOnlySale] = useState<boolean>(
    searchParams.get("onlySale") === "true"
  );
  const [onlyNew, setOnlyNew] = useState<boolean>(
    searchParams.get("onlyNew") === "true"
  );
  const [inStockOnly, setInStockOnly] = useState<boolean>(
    searchParams.get("inStock") === "true"
  );
  const [searchInput, setSearchInput] = useState<string>(
    searchParams.get("q") || ""
  );
  const [appliedSearch, setAppliedSearch] = useState<string>(
    searchParams.get("q") || ""
  );
  const [sortBy, setSortBy] = useState<PublicProductSortOption>(
    (searchParams.get("sort") as PublicProductSortOption) || initialSort
  );
  const [page, setPage] = useState<number>(() => {
    const p = Number(searchParams.get("page"));
    return Number.isInteger(p) && p >= 1 ? p : 1;
  });

  // Backend response state
  const [products, setProducts] = useState<Product[]>([]);
  const [facets, setFacets] = useState<CatalogFacetsDTO>({
    categories: [],
    materials: [],
  });
  const [pagination, setPagination] = useState({
    total: 0,
    page: 1,
    limit: PAGE_LIMIT,
    totalPages: 1,
  });
  const [loading, setLoading] = useState(true);
  const [apiError, setApiError] = useState<string | null>(null);

  // Mobile Drawer & Toast
  const [isMobileFilterOpen, setIsMobileFilterOpen] = useState(false);
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const [quickViewProduct, setQuickViewProduct] = useState<Product | null>(null);
  const [isQuickViewOpen, setIsQuickViewOpen] = useState(false);

  const abortControllerRef = useRef<AbortController | null>(null);
  const requestSeqRef = useRef(0);

  const showToast = (message: string) => {
    setToastMessage(message);
    setTimeout(() => {
      setToastMessage(null);
    }, 3200);
  };

  // Debounce search input -> appliedSearch (reset page to 1)
  useEffect(() => {
    const timer = setTimeout(() => {
      if (searchInput.trim() !== appliedSearch) {
        setAppliedSearch(searchInput.trim());
        setPage(1);
      }
    }, 300);
    return () => clearTimeout(timer);
  }, [searchInput, appliedSearch]);

  // Sync URL query params
  useEffect(() => {
    const params = new URLSearchParams();
    if (selectedCategory !== "all") params.set("category", selectedCategory);
    if (selectedSubCategory) params.set("subCategory", selectedSubCategory);
    if (selectedPriceRange !== "all") params.set("price", selectedPriceRange);
    if (selectedMaterial !== "all") params.set("material", selectedMaterial);
    if (onlySale) params.set("onlySale", "true");
    if (onlyNew) params.set("onlyNew", "true");
    if (inStockOnly) params.set("inStock", "true");
    if (appliedSearch) params.set("q", appliedSearch);
    if (sortBy !== "featured") params.set("sort", sortBy);
    if (page > 1) params.set("page", String(page));

    const qs = params.toString();
    router.replace(qs ? `/products?${qs}` : "/products", { scroll: false });
  }, [
    selectedCategory,
    selectedSubCategory,
    selectedPriceRange,
    selectedMaterial,
    onlySale,
    onlyNew,
    inStockOnly,
    appliedSearch,
    sortBy,
    page,
    router,
  ]);

  const fetchCatalog = useCallback(async () => {
    abortControllerRef.current?.abort();
    const controller = new AbortController();
    abortControllerRef.current = controller;
    const seq = ++requestSeqRef.current;

    const { minPricePaise, maxPricePaise } =
      pricePresetToPaise(selectedPriceRange);

    const query: ListPublicProductsQuery = {
      ...(selectedCategory !== "all" ? { category: selectedCategory } : {}),
      ...(selectedSubCategory ? { subCategory: selectedSubCategory } : {}),
      ...(minPricePaise !== undefined ? { minPricePaise } : {}),
      ...(maxPricePaise !== undefined ? { maxPricePaise } : {}),
      ...(selectedMaterial !== "all" ? { material: selectedMaterial } : {}),
      ...(onlySale ? { onlySale: true } : {}),
      ...(onlyNew ? { onlyNew: true } : {}),
      ...(inStockOnly ? { inStock: true } : {}),
      ...(appliedSearch ? { q: appliedSearch } : {}),
      sort: sortBy,
      page,
      limit: PAGE_LIMIT,
    };

    try {
      const res = await getPublicProducts(query, controller.signal);
      if (controller.signal.aborted || seq !== requestSeqRef.current) return;

      setProducts(res.products.map(mapProductSummaryToProduct));
      setFacets(res.facets);
      setPagination(res.pagination);
      setApiError(null);
    } catch (err) {
      if (controller.signal.aborted || seq !== requestSeqRef.current) return;
      setApiError(
        err instanceof ApiClientError
          ? err.message
          : "Unable to load catalog products. Please try again."
      );
    } finally {
      if (!controller.signal.aborted && seq === requestSeqRef.current) {
        setLoading(false);
      }
    }
  }, [
    selectedCategory,
    selectedSubCategory,
    selectedPriceRange,
    selectedMaterial,
    onlySale,
    onlyNew,
    inStockOnly,
    appliedSearch,
    sortBy,
    page,
  ]);

  useEffect(() => {
    async function load() {
      await fetchCatalog();
    }
    void load();
    return () => {
      abortControllerRef.current?.abort();
    };
  }, [fetchCatalog]);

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
    const colorNotice =
      purchasableVariant?.name || selectedColor
        ? ` (${purchasableVariant?.name || selectedColor})`
        : "";
    showToast(
      `Added ${quantity}× "${product.name}${colorNotice}" to Sanctuary Bag`
    );
  };

  const handleQuickView = (product: Product) => {
    setQuickViewProduct(product);
    setIsQuickViewOpen(true);
  };

  const resetFilters = () => {
    setSelectedCategory("all");
    setSelectedSubCategory("");
    setSelectedPriceRange("all");
    setSelectedMaterial("all");
    setOnlySale(false);
    setOnlyNew(false);
    setInStockOnly(false);
    setSearchInput("");
    setAppliedSearch("");
    setSortBy("featured");
    setPage(1);
  };

  const activeFiltersCount = [
    selectedCategory !== "all",
    Boolean(selectedSubCategory),
    selectedPriceRange !== "all",
    selectedMaterial !== "all",
    onlySale,
    onlyNew,
    inStockOnly,
    appliedSearch.trim() !== "",
  ].filter(Boolean).length;

  const selectedCategoryName =
    selectedCategory === "all"
      ? "Curated Collection"
      : facets.categories.find((c) => c.slug === selectedCategory)?.name ||
        selectedCategory;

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

      <main className="flex-1 py-10 sm:py-16">
        <Container size="2xl">
          <div className="mb-8 pb-8 border-b border-border flex flex-col md:flex-row md:items-end justify-between gap-6">
            <div>
              <Breadcrumb
                items={[
                  { label: "Home", href: "/" },
                  { label: "Shop All", href: "/products" },
                  ...(selectedCategory !== "all"
                    ? [{ label: selectedCategoryName }]
                    : []),
                ]}
                className="mb-4"
              />
              <h1 className="text-3xl sm:text-4xl md:text-5xl font-normal font-heading text-primary tracking-tight capitalize">
                {selectedCategoryName}
              </h1>
              <p className="mt-2.5 text-sm sm:text-base text-text-muted font-light max-w-xl">
                Architectural furniture, sculpted lighting, and stone artifacts
                engineered to elevate living sanctuaries.
              </p>
            </div>

            <div className="text-xs text-text-muted font-medium uppercase tracking-widest tabular-nums">
              {pagination.total} {pagination.total === 1 ? "Artifact" : "Artifacts"}
            </div>
          </div>

          {/* Search & Sort Bar */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-8">
            <div className="relative flex-1 max-w-md">
              <Search className="w-4 h-4 text-text-muted absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={searchInput}
                onChange={(e) => setSearchInput(e.target.value)}
                placeholder="Search pieces, materials, or titles..."
                className="w-full h-11 pl-10 pr-9 bg-surface border border-border rounded-btn text-sm text-primary placeholder:text-text-muted/60 focus:outline-none focus:border-primary focus:ring-1 focus:ring-primary transition-colors"
              />
              {searchInput && (
                <button
                  type="button"
                  onClick={() => {
                    setSearchInput("");
                    setAppliedSearch("");
                    setPage(1);
                  }}
                  aria-label="Clear search"
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-text-muted hover:text-primary"
                >
                  <X className="w-4 h-4" />
                </button>
              )}
            </div>

            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={() => setIsMobileFilterOpen(true)}
                className="lg:hidden flex items-center gap-2 h-11 px-4 bg-surface border border-border rounded-btn text-xs font-medium uppercase tracking-widest text-primary hover:bg-surface-subtle transition-colors"
              >
                <SlidersHorizontal className="w-3.5 h-3.5" />
                <span>Filters</span>
                {activeFiltersCount > 0 && (
                  <span className="w-4 h-4 rounded-full bg-accent text-accent-foreground text-[10px] flex items-center justify-center font-semibold">
                    {activeFiltersCount}
                  </span>
                )}
              </button>

              <div className="relative flex items-center">
                <ArrowUpDown className="w-3.5 h-3.5 text-text-muted absolute left-3.5 pointer-events-none" />
                <select
                  aria-label="Sort products by"
                  value={sortBy}
                  onChange={(e) => {
                    setSortBy(e.target.value as PublicProductSortOption);
                    setPage(1);
                  }}
                  className="h-11 pl-9 pr-8 bg-surface border border-border rounded-btn text-xs font-medium uppercase tracking-widest text-primary appearance-none focus:outline-none focus:border-primary cursor-pointer"
                >
                  <option value="featured">Featured Curations</option>
                  <option value="newest">Newest Arrivals</option>
                  <option value="price-asc">Price: Low to High</option>
                  <option value="price-desc">Price: High to Low</option>
                  <option value="rating">Highest Rated</option>
                </select>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12">
            {/* Desktop Sidebar Filters */}
            <aside className="hidden lg:block lg:col-span-3 space-y-8 pr-4 border-r border-border/60">
              {activeFiltersCount > 0 && (
                <div className="pb-4 border-b border-border flex items-center justify-between">
                  <span className="text-[11px] uppercase tracking-widest font-semibold text-accent">
                    Active Filters ({activeFiltersCount})
                  </span>
                  <button
                    type="button"
                    onClick={resetFilters}
                    className="flex items-center gap-1 text-[11px] text-text-muted hover:text-primary transition-colors cursor-pointer"
                  >
                    <RotateCcw className="w-3 h-3" />
                    Reset All
                  </button>
                </div>
              )}

              {/* Categories */}
              <div>
                <h3 className="text-[11px] font-semibold uppercase tracking-[0.2em] text-primary mb-4">
                  Living Space
                </h3>
                <ul className="space-y-2">
                  <li>
                    <button
                      type="button"
                      onClick={() => {
                        setSelectedCategory("all");
                        setSelectedSubCategory("");
                        setPage(1);
                      }}
                      className={`w-full flex items-center justify-between py-1 text-xs transition-colors cursor-pointer ${
                        selectedCategory === "all"
                          ? "text-primary font-semibold"
                          : "text-text-muted hover:text-primary"
                      }`}
                    >
                      <span>All Spaces</span>
                    </button>
                  </li>
                  {facets.categories.map((cat) => (
                    <li key={cat.slug}>
                      <button
                        type="button"
                        onClick={() => {
                          setSelectedCategory(cat.slug);
                          setSelectedSubCategory("");
                          setPage(1);
                        }}
                        className={`w-full flex items-center justify-between py-1 text-xs transition-colors cursor-pointer ${
                          selectedCategory === cat.slug
                            ? "text-primary font-semibold"
                            : "text-text-muted hover:text-primary"
                        }`}
                      >
                        <span>{cat.name}</span>
                        <span className="text-[11px] opacity-60 tabular-nums">
                          ({cat.count})
                        </span>
                      </button>
                    </li>
                  ))}
                </ul>
              </div>

              {/* Price Range */}
              <div className="pt-6 border-t border-border/60">
                <h3 className="text-[11px] font-semibold uppercase tracking-[0.2em] text-primary mb-4">
                  Price Range (Approved)
                </h3>
                <div className="space-y-2.5">
                  {priceRangeOptions.map((range) => (
                    <label
                      key={range.id}
                      className="flex items-center gap-2.5 text-xs text-text-muted hover:text-primary cursor-pointer"
                    >
                      <input
                        type="radio"
                        name="priceRange"
                        checked={selectedPriceRange === range.id}
                        onChange={() => {
                          setSelectedPriceRange(range.id);
                          setPage(1);
                        }}
                        className="accent-accent"
                      />
                      <span
                        className={
                          selectedPriceRange === range.id
                            ? "text-primary font-medium"
                            : ""
                        }
                      >
                        {range.label}
                      </span>
                    </label>
                  ))}
                </div>
              </div>

              {/* Materiality */}
              {facets.materials.length > 0 && (
                <div className="pt-6 border-t border-border/60">
                  <h3 className="text-[11px] font-semibold uppercase tracking-[0.2em] text-primary mb-4">
                    Materiality
                  </h3>
                  <div className="flex flex-wrap gap-1.5">
                    <button
                      type="button"
                      onClick={() => {
                        setSelectedMaterial("all");
                        setPage(1);
                      }}
                      className={`px-2.5 py-1 text-[11px] rounded-btn border transition-colors cursor-pointer ${
                        selectedMaterial === "all"
                          ? "bg-primary text-primary-foreground border-primary font-medium"
                          : "bg-surface border-border text-text-muted hover:text-primary hover:border-border-hover"
                      }`}
                    >
                      All
                    </button>
                    {facets.materials.map((mat) => (
                      <button
                        key={mat}
                        type="button"
                        onClick={() => {
                          setSelectedMaterial(mat);
                          setPage(1);
                        }}
                        className={`px-2.5 py-1 text-[11px] rounded-btn border transition-colors cursor-pointer ${
                          selectedMaterial === mat
                            ? "bg-primary text-primary-foreground border-primary font-medium"
                            : "bg-surface border-border text-text-muted hover:text-primary hover:border-border-hover"
                        }`}
                      >
                        {mat}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {/* Collections & Availability */}
              <div className="pt-6 border-t border-border/60 space-y-3">
                <h3 className="text-[11px] font-semibold uppercase tracking-[0.2em] text-primary mb-3">
                  Curated Flags
                </h3>

                <label className="flex items-center gap-2.5 text-xs text-text-muted hover:text-primary cursor-pointer">
                  <input
                    type="checkbox"
                    checked={onlyNew}
                    onChange={(e) => {
                      setOnlyNew(e.target.checked);
                      setPage(1);
                    }}
                    className="accent-accent"
                  />
                  <span>New Arrivals</span>
                </label>

                <label className="flex items-center gap-2.5 text-xs text-text-muted hover:text-primary cursor-pointer">
                  <input
                    type="checkbox"
                    checked={onlySale}
                    onChange={(e) => {
                      setOnlySale(e.target.checked);
                      setPage(1);
                    }}
                    className="accent-accent"
                  />
                  <span>Exclusive Offers</span>
                </label>

                <label className="flex items-center gap-2.5 text-xs text-text-muted hover:text-primary cursor-pointer">
                  <input
                    type="checkbox"
                    checked={inStockOnly}
                    onChange={(e) => {
                      setInStockOnly(e.target.checked);
                      setPage(1);
                    }}
                    className="accent-accent"
                  />
                  <span>In Stock Only</span>
                </label>
              </div>
            </aside>

            {/* Main Product Grid */}
            <div className="lg:col-span-9">
              {loading ? (
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6 sm:gap-8 animate-pulse">
                  {Array.from({ length: 6 }).map((_, idx) => (
                    <div
                      key={idx}
                      className="aspect-[4/5] rounded-card bg-surface border border-border"
                    />
                  ))}
                </div>
              ) : apiError ? (
                <div className="py-16 text-center bg-surface border border-border rounded-card p-8">
                  <AlertCircle className="w-8 h-8 text-error mx-auto mb-3" />
                  <h2 className="text-xl font-heading text-primary mb-2">
                    Unable to Load Catalog
                  </h2>
                  <p className="text-sm text-text-muted mb-6">{apiError}</p>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => {
                      setLoading(true);
                      void fetchCatalog();
                    }}
                  >
                    Retry
                  </Button>
                </div>
              ) : products.length === 0 ? (
                <div className="py-20 text-center bg-surface border border-border rounded-card p-8">
                  <Search className="w-8 h-8 text-text-muted mx-auto mb-3 stroke-[1.5]" />
                  <h2 className="text-xl font-heading text-primary mb-2">
                    No Artifacts Matched
                  </h2>
                  <p className="text-sm text-text-muted max-w-md mx-auto mb-6">
                    We couldn&apos;t find any handcrafted pieces matching your
                    current filters or search term.
                  </p>
                  <Button variant="outline" size="sm" onClick={resetFilters}>
                    Reset All Filters
                  </Button>
                </div>
              ) : (
                <>
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6 sm:gap-8">
                    {products.map((product) => (
                      <ProductCard
                        key={product.id}
                        product={product}
                        onAddToCart={(p) => handleAddToCart(p, 1)}
                        onQuickView={handleQuickView}
                      />
                    ))}
                  </div>

                  {pagination.totalPages > 1 && (
                    <div className="mt-10 pt-6 border-t border-border flex items-center justify-between">
                      <Button
                        variant="outline"
                        size="sm"
                        disabled={pagination.page <= 1}
                        onClick={() => setPage((p) => Math.max(1, p - 1))}
                        leftIcon={<ChevronLeft className="w-4 h-4" />}
                      >
                        Previous
                      </Button>
                      <span className="text-xs text-text-muted uppercase tracking-widest tabular-nums">
                        Page {pagination.page} of {pagination.totalPages}
                      </span>
                      <Button
                        variant="outline"
                        size="sm"
                        disabled={pagination.page >= pagination.totalPages}
                        onClick={() =>
                          setPage((p) =>
                            Math.min(pagination.totalPages, p + 1)
                          )
                        }
                        rightIcon={<ChevronRight className="w-4 h-4" />}
                      >
                        Next
                      </Button>
                    </div>
                  )}
                </>
              )}
            </div>
          </div>
        </Container>
      </main>

      {/* Mobile Filter Drawer */}
      {isMobileFilterOpen && (
        <div
          className="fixed inset-0 z-50 lg:hidden flex"
          role="dialog"
          aria-modal="true"
          aria-label="Product Filters"
        >
          <div
            className="fixed inset-0 bg-primary/40 backdrop-blur-xs"
            onClick={() => setIsMobileFilterOpen(false)}
          />

          <div className="relative z-10 w-80 max-w-full bg-surface border-r border-border h-full overflow-y-auto p-6 space-y-6 animate-fadeIn">
            <div className="flex items-center justify-between pb-4 border-b border-border">
              <h2 className="font-heading text-lg text-primary">
                Filter Collection
              </h2>
              <button
                type="button"
                onClick={() => setIsMobileFilterOpen(false)}
                aria-label="Close filters"
                className="p-1.5 text-text-muted hover:text-primary"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div>
              <h3 className="text-[11px] font-semibold uppercase tracking-[0.2em] text-primary mb-3">
                Living Space
              </h3>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setSelectedCategory("all");
                    setSelectedSubCategory("");
                    setPage(1);
                  }}
                  className={`py-2 px-3 text-xs rounded-btn border text-left flex items-center justify-between ${
                    selectedCategory === "all"
                      ? "bg-primary text-primary-foreground border-primary font-medium"
                      : "border-border text-text-muted"
                  }`}
                >
                  <span>All</span>
                  {selectedCategory === "all" && <Check className="w-3 h-3" />}
                </button>
                {facets.categories.map((cat) => (
                  <button
                    key={cat.slug}
                    type="button"
                    onClick={() => {
                      setSelectedCategory(cat.slug);
                      setSelectedSubCategory("");
                      setPage(1);
                    }}
                    className={`py-2 px-3 text-xs rounded-btn border text-left flex items-center justify-between ${
                      selectedCategory === cat.slug
                        ? "bg-primary text-primary-foreground border-primary font-medium"
                        : "border-border text-text-muted"
                    }`}
                  >
                    <span className="truncate">{cat.name}</span>
                    {selectedCategory === cat.slug && (
                      <Check className="w-3 h-3 shrink-0" />
                    )}
                  </button>
                ))}
              </div>
            </div>

            <div className="pt-4 border-t border-border">
              <h3 className="text-[11px] font-semibold uppercase tracking-[0.2em] text-primary mb-3">
                Price Range (Approved)
              </h3>
              <div className="space-y-2">
                {priceRangeOptions.map((range) => (
                  <label
                    key={range.id}
                    className="flex items-center gap-2 text-xs text-text-muted cursor-pointer"
                  >
                    <input
                      type="radio"
                      name="mobilePrice"
                      checked={selectedPriceRange === range.id}
                      onChange={() => {
                        setSelectedPriceRange(range.id);
                        setPage(1);
                      }}
                      className="accent-accent"
                    />
                    <span>{range.label}</span>
                  </label>
                ))}
              </div>
            </div>

            {facets.materials.length > 0 && (
              <div className="pt-4 border-t border-border">
                <h3 className="text-[11px] font-semibold uppercase tracking-[0.2em] text-primary mb-3">
                  Materiality
                </h3>
                <div className="flex flex-wrap gap-1.5">
                  <button
                    type="button"
                    onClick={() => {
                      setSelectedMaterial("all");
                      setPage(1);
                    }}
                    className={`px-2.5 py-1 text-[11px] rounded-btn border ${
                      selectedMaterial === "all"
                        ? "bg-primary text-primary-foreground border-primary"
                        : "border-border text-text-muted"
                    }`}
                  >
                    All
                  </button>
                  {facets.materials.map((mat) => (
                    <button
                      key={mat}
                      type="button"
                      onClick={() => {
                        setSelectedMaterial(mat);
                        setPage(1);
                      }}
                      className={`px-2.5 py-1 text-[11px] rounded-btn border ${
                        selectedMaterial === mat
                          ? "bg-primary text-primary-foreground border-primary"
                          : "border-border text-text-muted"
                      }`}
                    >
                      {mat}
                    </button>
                  ))}
                </div>
              </div>
            )}

            <div className="pt-4 border-t border-border space-y-2.5">
              <label className="flex items-center gap-2 text-xs text-text-muted">
                <input
                  type="checkbox"
                  checked={onlyNew}
                  onChange={(e) => {
                    setOnlyNew(e.target.checked);
                    setPage(1);
                  }}
                  className="accent-accent"
                />
                <span>New Arrivals</span>
              </label>
              <label className="flex items-center gap-2 text-xs text-text-muted">
                <input
                  type="checkbox"
                  checked={onlySale}
                  onChange={(e) => {
                    setOnlySale(e.target.checked);
                    setPage(1);
                  }}
                  className="accent-accent"
                />
                <span>Exclusive Offers</span>
              </label>
              <label className="flex items-center gap-2 text-xs text-text-muted">
                <input
                  type="checkbox"
                  checked={inStockOnly}
                  onChange={(e) => {
                    setInStockOnly(e.target.checked);
                    setPage(1);
                  }}
                  className="accent-accent"
                />
                <span>In Stock Only</span>
              </label>
            </div>

            <div className="pt-6 border-t border-border flex gap-2">
              <Button
                variant="outline"
                size="sm"
                onClick={resetFilters}
                className="flex-1"
              >
                Reset
              </Button>
              <Button
                variant="primary"
                size="sm"
                onClick={() => setIsMobileFilterOpen(false)}
                className="flex-1"
              >
                View ({pagination.total})
              </Button>
            </div>
          </div>
        </div>
      )}

      <QuickViewModal
        product={quickViewProduct}
        isOpen={isQuickViewOpen}
        onClose={() => setIsQuickViewOpen(false)}
        onAddToCart={(p, qty, color) => handleAddToCart(p, qty, color)}
      />

      <Footer />
    </div>
  );
}

export default function ProductsPage(props: ShopPageProps) {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-background flex items-center justify-center">
          <span className="inline-block w-6 h-6 border-2 border-primary border-t-transparent rounded-full animate-spin" />
        </div>
      }
    >
      <ProductsPageContent {...props} />
    </Suspense>
  );
}
