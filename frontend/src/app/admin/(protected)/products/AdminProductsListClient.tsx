"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  AlertCircle,
  Archive,
  ChevronLeft,
  ChevronRight,
  Copy,
  History,
  Plus,
  RefreshCw,
  RotateCcw,
  Search,
  Upload,
} from "lucide-react";
import { Button } from "@/components/ui/Button";
import {
  duplicateAdminProduct,
  getAdminCategories,
  getAdminProducts,
  updateAdminProductStatus,
  type AdminCategoryDTO,
  type AdminListProductsQuery,
  type AdminListProductsResponse,
  type AdminProductDTO,
} from "@/lib/admin-api";
import { ApiClientError, paiseToRupees } from "@/lib/api";
import { formatCurrency } from "@/lib/currency";
import { cn } from "@/lib/utils";

const DEFAULT_LIMIT = 20;

function summarizeSku(product: AdminProductDTO): string {
  if (product.variants.length === 0) return "—";
  if (product.variants.length === 1) return product.variants[0].sku;
  return `${product.variants[0].sku} (+${product.variants.length - 1})`;
}

function summarizeStock(product: AdminProductDTO): number {
  return product.variants.reduce((sum, v) => sum + v.stockQuantity, 0);
}

function summarizePricing(product: AdminProductDTO): {
  approved: boolean;
  partial: boolean;
  label: string;
} {
  if (product.variants.length === 0) {
    return { approved: false, partial: false, label: "Price pending approval" };
  }

  const approvedPrices = product.variants
    .filter((v) => v.isPriceApproved && typeof v.pricePaise === "number")
    .map((v) => v.pricePaise as number);

  if (approvedPrices.length === 0) {
    return { approved: false, partial: false, label: "Price pending approval" };
  }

  const minPaise = Math.min(...approvedPrices);
  const maxPaise = Math.max(...approvedPrices);
  const formatted =
    minPaise === maxPaise
      ? formatCurrency(paiseToRupees(minPaise))
      : `${formatCurrency(paiseToRupees(minPaise))} – ${formatCurrency(
          paiseToRupees(maxPaise)
        )}`;

  const partial = approvedPrices.length < product.variants.length;
  return {
    approved: !partial,
    partial,
    label: partial ? `${formatted} (partial approval)` : formatted,
  };
}

export function AdminProductsListClient() {
  const router = useRouter();
  const [searchQuery, setSearchQuery] = useState("");
  const [categoryId, setCategoryId] = useState("");
  const [publishedFilter, setPublishedFilter] = useState<"" | "true" | "false">("");
  const [activeFilter, setActiveFilter] = useState<"" | "true" | "false">("");
  const [busyProductId, setBusyProductId] = useState<string | null>(null);
  const [actionNotice, setActionNotice] = useState<{
    type: "success" | "error";
    message: string;
  } | null>(null);

  const [appliedQuery, setAppliedQuery] = useState<AdminListProductsQuery>({
    page: 1,
    limit: DEFAULT_LIMIT,
  });

  const [categories, setCategories] = useState<AdminCategoryDTO[]>([]);
  const [data, setData] = useState<AdminListProductsResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [apiError, setApiError] = useState<string | null>(null);

  const abortControllerRef = useRef<AbortController | null>(null);
  const requestSeqRef = useRef(0);

  const fetchProducts = useCallback(async (query: AdminListProductsQuery) => {
    abortControllerRef.current?.abort();
    const controller = new AbortController();
    abortControllerRef.current = controller;
    const seq = ++requestSeqRef.current;

    try {
      const response = await getAdminProducts(query, controller.signal);
      if (controller.signal.aborted || seq !== requestSeqRef.current) return;
      setData(response);
      setApiError(null);
    } catch (err) {
      if (controller.signal.aborted || seq !== requestSeqRef.current) return;
      const message =
        err instanceof ApiClientError
          ? err.message
          : "Unable to load products. Please try again.";
      setApiError(message);
    } finally {
      if (!controller.signal.aborted && seq === requestSeqRef.current) {
        setLoading(false);
      }
    }
  }, []);

  useEffect(() => {
    const catController = new AbortController();

    async function init() {
      await Promise.all([
        fetchProducts({ page: 1, limit: DEFAULT_LIMIT }),
        getAdminCategories({ limit: 100 }, catController.signal)
          .then((res) => {
            if (!catController.signal.aborted) {
              setCategories(res.items);
            }
          })
          .catch(() => undefined),
      ]);
    }

    void init();
    return () => {
      catController.abort();
      abortControllerRef.current?.abort();
    };
  }, [fetchProducts]);

  const handleApplyFilters = (e: React.FormEvent) => {
    e.preventDefault();
    const nextQuery: AdminListProductsQuery = {
      ...(searchQuery.trim() ? { q: searchQuery.trim() } : {}),
      ...(categoryId ? { category: categoryId } : {}),
      ...(publishedFilter !== "" ? { isPublished: publishedFilter === "true" } : {}),
      ...(activeFilter !== "" ? { isActive: activeFilter === "true" } : {}),
      page: 1,
      limit: DEFAULT_LIMIT,
    };
    setAppliedQuery(nextQuery);
    setLoading(true);
    setApiError(null);
    void fetchProducts(nextQuery);
  };

  const handleResetFilters = () => {
    setSearchQuery("");
    setCategoryId("");
    setPublishedFilter("");
    setActiveFilter("");

    const resetQuery: AdminListProductsQuery = {
      page: 1,
      limit: DEFAULT_LIMIT,
    };
    setAppliedQuery(resetQuery);
    setLoading(true);
    setApiError(null);
    void fetchProducts(resetQuery);
  };

  const handlePageChange = (nextPage: number) => {
    const nextQuery: AdminListProductsQuery = {
      ...appliedQuery,
      page: nextPage,
    };
    setAppliedQuery(nextQuery);
    setLoading(true);
    setApiError(null);
    void fetchProducts(nextQuery);
  };

  const handleRetry = () => {
    setLoading(true);
    setApiError(null);
    void fetchProducts(appliedQuery);
  };

  const handleDuplicate = async (product: AdminProductDTO) => {
    setBusyProductId(product.id);
    setActionNotice(null);
    try {
      const res = await duplicateAdminProduct(product.id);
      setActionNotice({
        type: "success",
        message: `Duplicated "${product.name}" as draft "${res.product.name}".`,
      });
      router.push(`/admin/products/${encodeURIComponent(res.product.id)}/edit`);
    } catch (err) {
      setActionNotice({
        type: "error",
        message:
          err instanceof ApiClientError
            ? err.message
            : "Unable to duplicate product.",
      });
    } finally {
      setBusyProductId(null);
    }
  };

  const handleToggleArchive = async (product: AdminProductDTO) => {
    setBusyProductId(product.id);
    setActionNotice(null);
    const nextActive = !product.isActive;
    try {
      await updateAdminProductStatus(product.id, {
        isActive: nextActive,
        ...(nextActive ? {} : { isPublished: false }),
      });
      setActionNotice({
        type: "success",
        message: nextActive
          ? `Restored "${product.name}" to active catalog.`
          : `Archived "${product.name}".`,
      });
      void fetchProducts(appliedQuery);
    } catch (err) {
      setActionNotice({
        type: "error",
        message:
          err instanceof ApiClientError
            ? err.message
            : "Unable to update product status.",
      });
    } finally {
      setBusyProductId(null);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-4">
        <div>
          <p className="text-[11px] uppercase tracking-[0.22em] text-secondary font-medium mb-1">
            Catalog Overview
          </p>
          <h2 className="font-heading text-2xl sm:text-3xl text-primary">
            Products
          </h2>
          <p className="mt-1 text-sm text-text-muted">
            Browse catalog products, variant counts, pricing approval state, and stock totals.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Link
            href="/admin/products/new"
            className="inline-flex items-center gap-1.5 h-9 px-4 text-[11px] uppercase tracking-widest font-medium bg-primary text-primary-foreground rounded-[var(--radius-btn)] hover:bg-primary-hover transition-colors"
          >
            <Plus className="w-3.5 h-3.5" aria-hidden="true" />
            Add Product
          </Link>
          <Link
            href="/admin/products/import"
            className="inline-flex items-center gap-1.5 h-9 px-4 text-[11px] uppercase tracking-widest font-medium border border-border rounded-[var(--radius-btn)] text-primary hover:bg-surface-subtle transition-colors"
          >
            <Upload className="w-3.5 h-3.5" aria-hidden="true" />
            Import Products
          </Link>
          <Link
            href="/admin/products/import/history"
            className="inline-flex items-center gap-1.5 h-9 px-3.5 text-[11px] uppercase tracking-widest font-medium border border-border rounded-[var(--radius-btn)] text-text-muted hover:text-primary hover:bg-surface-subtle transition-colors"
          >
            <History className="w-3.5 h-3.5" aria-hidden="true" />
            Import History
          </Link>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={handleRetry}
            disabled={loading}
            leftIcon={
              <RefreshCw
                className={cn("w-3.5 h-3.5", loading && "animate-spin")}
                aria-hidden="true"
              />
            }
          >
            Refresh
          </Button>
        </div>
      </div>

      {actionNotice && (
        <div
          role={actionNotice.type === "error" ? "alert" : "status"}
          className={cn(
            "px-4 py-3 text-sm border rounded-[var(--radius-card)]",
            actionNotice.type === "error"
              ? "bg-error/10 border-error/30 text-error"
              : "bg-success/10 border-success/30 text-success"
          )}
        >
          {actionNotice.message}
        </div>
      )}

      {/* Filters */}
      <section
        aria-label="Product filters"
        className="bg-surface border border-border rounded-[var(--radius-card)] shadow-[var(--shadow-subtle)] p-5"
      >
        <form onSubmit={handleApplyFilters} className="space-y-4" noValidate>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4 items-end">
            <div className="lg:col-span-2">
              <label
                htmlFor="filter-product-search"
                className="block text-[11px] uppercase tracking-widest text-text-muted font-medium mb-1.5"
              >
                Search (Name, Slug, SKU)
              </label>
              <div className="relative">
                <Search
                  className="w-3.5 h-3.5 text-text-muted absolute left-3 top-1/2 -translate-y-1/2"
                  aria-hidden="true"
                />
                <input
                  id="filter-product-search"
                  type="text"
                  maxLength={100}
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search products or SKU…"
                  className="w-full h-10 pl-8 pr-3 bg-surface border border-border rounded-[var(--radius-input)] text-sm text-text-main placeholder:text-text-muted/60 focus:outline-none focus:border-primary focus:ring-2 focus:ring-accent/40"
                />
              </div>
            </div>

            <div>
              <label
                htmlFor="filter-product-category"
                className="block text-[11px] uppercase tracking-widest text-text-muted font-medium mb-1.5"
              >
                Category
              </label>
              <select
                id="filter-product-category"
                value={categoryId}
                onChange={(e) => setCategoryId(e.target.value)}
                className="w-full h-10 px-3 bg-surface border border-border rounded-[var(--radius-input)] text-sm text-text-main focus:outline-none focus:border-primary focus:ring-2 focus:ring-accent/40"
              >
                <option value="">All Categories</option>
                {categories.map((cat) => (
                  <option key={cat.id} value={cat.id}>
                    {cat.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label
                htmlFor="filter-product-published"
                className="block text-[11px] uppercase tracking-widest text-text-muted font-medium mb-1.5"
              >
                Publication
              </label>
              <select
                id="filter-product-published"
                value={publishedFilter}
                onChange={(e) =>
                  setPublishedFilter(e.target.value as "" | "true" | "false")
                }
                className="w-full h-10 px-3 bg-surface border border-border rounded-[var(--radius-input)] text-sm text-text-main focus:outline-none focus:border-primary focus:ring-2 focus:ring-accent/40"
              >
                <option value="">All</option>
                <option value="true">Published</option>
                <option value="false">Unpublished</option>
              </select>
            </div>

            <div>
              <label
                htmlFor="filter-product-active"
                className="block text-[11px] uppercase tracking-widest text-text-muted font-medium mb-1.5"
              >
                Active Status
              </label>
              <select
                id="filter-product-active"
                value={activeFilter}
                onChange={(e) =>
                  setActiveFilter(e.target.value as "" | "true" | "false")
                }
                className="w-full h-10 px-3 bg-surface border border-border rounded-[var(--radius-input)] text-sm text-text-main focus:outline-none focus:border-primary focus:ring-2 focus:ring-accent/40"
              >
                <option value="">All</option>
                <option value="true">Active</option>
                <option value="false">Inactive</option>
              </select>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <Button type="submit" variant="primary" size="sm" isLoading={loading}>
              Apply Filters
            </Button>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={handleResetFilters}
              disabled={loading}
            >
              Reset
            </Button>
          </div>
        </form>
      </section>

      {/* Results */}
      {loading && !data ? (
        <div
          className="bg-surface border border-border rounded-[var(--radius-card)] p-6 space-y-3 animate-pulse"
          aria-busy="true"
          aria-label="Loading products"
        >
          {Array.from({ length: 6 }).map((_, idx) => (
            <div key={idx} className="h-10 w-full bg-surface-subtle rounded" />
          ))}
        </div>
      ) : apiError && !data ? (
        <div
          role="alert"
          className="bg-surface border border-error/30 rounded-[var(--radius-card)] shadow-[var(--shadow-card)] p-8 text-center max-w-lg"
        >
          <AlertCircle className="w-8 h-8 text-error mx-auto mb-3" aria-hidden="true" />
          <h3 className="font-heading text-xl text-primary mb-2">
            Failed to Load Products
          </h3>
          <p className="text-sm text-text-muted mb-6">{apiError}</p>
          <Button
            type="button"
            variant="primary"
            size="md"
            onClick={handleRetry}
            leftIcon={<RefreshCw className="w-4 h-4" aria-hidden="true" />}
          >
            Retry
          </Button>
        </div>
      ) : data ? (
        <section
          aria-label="Products list"
          className="bg-surface border border-border rounded-[var(--radius-card)] shadow-[var(--shadow-subtle)] overflow-hidden"
        >
          {apiError && (
            <div
              role="alert"
              className="m-4 flex items-center justify-between gap-3 p-3 text-xs text-error bg-error/5 border border-error/25 rounded-[var(--radius-input)]"
            >
              <span>{apiError}</span>
              <Button type="button" variant="outline" size="sm" onClick={handleRetry}>
                Retry
              </Button>
            </div>
          )}

          <div className="px-6 py-3.5 border-b border-border-subtle flex items-center justify-between text-xs text-text-muted">
            <span>
              Total matching products:{" "}
              <strong className="text-primary font-medium tabular-nums">
                {data.pagination.total}
              </strong>
            </span>
            <span className="tabular-nums">
              Page {data.pagination.page} of {data.pagination.totalPages}
            </span>
          </div>

          {data.items.length === 0 ? (
            <div className="p-10 text-center text-sm text-text-muted">
              No products match your current filters.
            </div>
          ) : (
            <>
              {/* Desktop/Tablet Table */}
              <div className="hidden lg:block overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-border-subtle bg-surface-subtle/40 text-[11px] uppercase tracking-widest text-text-muted">
                      <th scope="col" className="py-3 px-6 font-medium">
                        Product
                      </th>
                      <th scope="col" className="py-3 px-4 font-medium">
                        Category
                      </th>
                      <th scope="col" className="py-3 px-4 font-medium">
                        Publication
                      </th>
                      <th scope="col" className="py-3 px-4 font-medium">
                        Active
                      </th>
                      <th scope="col" className="py-3 px-4 font-medium">
                        Variants / SKU
                      </th>
                      <th scope="col" className="py-3 px-4 font-medium">
                        Pricing
                      </th>
                      <th scope="col" className="py-3 px-4 font-medium text-right">
                        Stock
                      </th>
                      <th scope="col" className="py-3 px-6 font-medium text-right">
                        Actions
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border-subtle text-sm">
                    {data.items.map((product) => {
                      const pricing = summarizePricing(product);
                      const totalStock = summarizeStock(product);

                      return (
                        <tr key={product.id} className="hover:bg-surface-subtle/30">
                          <td className="py-3.5 px-6">
                            <Link
                              href={`/admin/products/${encodeURIComponent(product.id)}`}
                              className="font-medium text-primary underline underline-offset-4 decoration-border hover:decoration-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
                            >
                              {product.name}
                            </Link>
                            <p className="text-xs font-mono text-text-muted mt-0.5">
                              {product.slug}
                            </p>
                          </td>
                          <td className="py-3.5 px-4 text-text-main">
                            {product.category?.name ?? "—"}
                          </td>
                          <td className="py-3.5 px-4 whitespace-nowrap">
                            <span
                              className={cn(
                                "inline-flex items-center px-2.5 py-0.5 text-xs font-medium border rounded-[var(--radius-badge)]",
                                product.isPublished
                                  ? "bg-success/10 text-success border-success/25"
                                  : "bg-surface-subtle text-text-muted border-border"
                              )}
                            >
                              {product.isPublished ? "Published" : "Draft"}
                            </span>
                          </td>
                          <td className="py-3.5 px-4 whitespace-nowrap">
                            <span
                              className={cn(
                                "inline-flex items-center px-2.5 py-0.5 text-xs font-medium border rounded-[var(--radius-badge)]",
                                product.isActive
                                  ? "bg-accent/15 text-primary border-accent/30"
                                  : "bg-error/10 text-error border-error/25"
                              )}
                            >
                              {product.isActive ? "Active" : "Inactive"}
                            </span>
                          </td>
                          <td className="py-3.5 px-4">
                            <p className="text-text-main tabular-nums">
                              {product.variants.length}{" "}
                              {product.variants.length === 1 ? "variant" : "variants"}
                            </p>
                            <p className="text-xs font-mono text-text-muted">
                              {summarizeSku(product)}
                            </p>
                          </td>
                          <td className="py-3.5 px-4">
                            <span
                              className={cn(
                                "text-xs font-medium",
                                pricing.approved
                                  ? "text-primary tabular-nums"
                                  : pricing.partial
                                  ? "text-warning tabular-nums"
                                  : "text-text-muted italic"
                              )}
                            >
                              {pricing.label}
                            </span>
                          </td>
                          <td className="py-3.5 px-4 text-right font-medium text-primary tabular-nums">
                            {totalStock}
                          </td>
                          <td className="py-3.5 px-6 text-right whitespace-nowrap">
                            <div className="inline-flex items-center gap-2">
                              <Link
                                href={`/admin/products/${encodeURIComponent(product.id)}/edit`}
                                className="text-xs font-medium text-primary hover:underline"
                              >
                                Edit
                              </Link>
                              <button
                                type="button"
                                disabled={busyProductId === product.id}
                                onClick={() => void handleDuplicate(product)}
                                title="Duplicate as draft"
                                className="inline-flex items-center gap-1 text-xs text-text-muted hover:text-primary disabled:opacity-40"
                              >
                                <Copy className="w-3.5 h-3.5" aria-hidden="true" />
                                Duplicate
                              </button>
                              <button
                                type="button"
                                disabled={busyProductId === product.id}
                                onClick={() => void handleToggleArchive(product)}
                                title={product.isActive ? "Archive product" : "Restore product"}
                                className={cn(
                                  "inline-flex items-center gap-1 text-xs disabled:opacity-40",
                                  product.isActive
                                    ? "text-text-muted hover:text-error"
                                    : "text-success hover:underline"
                                )}
                              >
                                {product.isActive ? (
                                  <>
                                    <Archive className="w-3.5 h-3.5" aria-hidden="true" />
                                    Archive
                                  </>
                                ) : (
                                  <>
                                    <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                                    Restore
                                  </>
                                )}
                              </button>
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>

              {/* Mobile / Tablet Cards */}
              <ul className="lg:hidden divide-y divide-border-subtle">
                {data.items.map((product) => {
                  const pricing = summarizePricing(product);
                  const totalStock = summarizeStock(product);

                  return (
                    <li key={product.id} className="p-4 space-y-2 text-sm">
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <Link
                            href={`/admin/products/${encodeURIComponent(product.id)}`}
                            className="font-medium text-primary underline underline-offset-4 decoration-border"
                          >
                            {product.name}
                          </Link>
                          <p className="text-xs font-mono text-text-muted">
                            {product.slug}
                          </p>
                        </div>
                        <span className="text-xs font-medium text-primary tabular-nums">
                          {totalStock} in stock
                        </span>
                      </div>
                      <p className="text-xs text-text-muted">
                        Category: {product.category?.name ?? "—"} ·{" "}
                        {product.variants.length}{" "}
                        {product.variants.length === 1 ? "variant" : "variants"} (
                        {summarizeSku(product)})
                      </p>
                      <div className="flex flex-wrap items-center gap-2">
                        <span
                          className={cn(
                            "inline-flex items-center px-2 py-0.5 text-[11px] font-medium border rounded-[var(--radius-badge)]",
                            product.isPublished
                              ? "bg-success/10 text-success border-success/25"
                              : "bg-surface-subtle text-text-muted border-border"
                          )}
                        >
                          {product.isPublished ? "Published" : "Draft"}
                        </span>
                        <span
                          className={cn(
                            "inline-flex items-center px-2 py-0.5 text-[11px] font-medium border rounded-[var(--radius-badge)]",
                            product.isActive
                              ? "bg-accent/15 text-primary border-accent/30"
                              : "bg-error/10 text-error border-error/25"
                          )}
                        >
                          {product.isActive ? "Active" : "Inactive"}
                        </span>
                        <span
                          className={cn(
                            "text-xs",
                            pricing.approved
                              ? "text-primary font-medium"
                              : "text-text-muted italic"
                          )}
                        >
                          {pricing.label}
                        </span>
                      </div>
                      <div className="flex flex-wrap items-center gap-3 pt-1">
                        <Link
                          href={`/admin/products/${encodeURIComponent(product.id)}/edit`}
                          className="text-xs font-medium text-primary hover:underline"
                        >
                          Edit
                        </Link>
                        <button
                          type="button"
                          disabled={busyProductId === product.id}
                          onClick={() => void handleDuplicate(product)}
                          className="text-xs text-text-muted hover:text-primary"
                        >
                          Duplicate
                        </button>
                        <button
                          type="button"
                          disabled={busyProductId === product.id}
                          onClick={() => void handleToggleArchive(product)}
                          className={cn(
                            "text-xs",
                            product.isActive ? "text-error" : "text-success"
                          )}
                        >
                          {product.isActive ? "Archive" : "Restore"}
                        </button>
                      </div>
                    </li>
                  );
                })}
              </ul>

              {/* Pagination */}
              <div className="px-6 py-4 border-t border-border-subtle flex items-center justify-between gap-4">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  disabled={loading || data.pagination.page <= 1}
                  onClick={() => handlePageChange(data.pagination.page - 1)}
                  leftIcon={<ChevronLeft className="w-4 h-4" aria-hidden="true" />}
                >
                  Previous
                </Button>
                <span className="text-xs text-text-muted tabular-nums">
                  Page {data.pagination.page} of {data.pagination.totalPages}
                </span>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  disabled={
                    loading || data.pagination.page >= data.pagination.totalPages
                  }
                  onClick={() => handlePageChange(data.pagination.page + 1)}
                  rightIcon={<ChevronRight className="w-4 h-4" aria-hidden="true" />}
                >
                  Next
                </Button>
              </div>
            </>
          )}
        </section>
      ) : null}
    </div>
  );
}
