"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import {
  AlertCircle,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  History,
  RefreshCw,
  Search,
  SlidersHorizontal,
  X,
} from "lucide-react";
import { Button } from "@/components/ui/Button";
import {
  adjustAdminInventory,
  getAdminCategories,
  getAdminInventory,
  type AdminCategoryDTO,
  type AdminInventoryListQuery,
  type AdminInventoryListResponse,
  type AdminInventoryVariantItemDTO,
  type InventoryAdjustmentType,
  type InventoryStockStatus,
} from "@/lib/admin-api";
import { ApiClientError } from "@/lib/api";
import { cn } from "@/lib/utils";

const DEFAULT_LIMIT = 20;
const MAX_INVENTORY_QUANTITY = 100_000;

const STOCK_STATUS_BADGE: Record<InventoryStockStatus, string> = {
  in_stock: "bg-success/10 text-success border-success/25",
  low_stock: "bg-warning/15 text-warning border-warning/30",
  out_of_stock: "bg-error/10 text-error border-error/25",
};

const STOCK_STATUS_LABEL: Record<InventoryStockStatus, string> = {
  in_stock: "In Stock",
  low_stock: "Low Stock",
  out_of_stock: "Out of Stock",
};

export function AdminInventoryClient() {
  const [searchQuery, setSearchQuery] = useState("");
  const [categoryId, setCategoryId] = useState("");
  const [stockStatus, setStockStatus] = useState<
    "all" | InventoryStockStatus
  >("all");
  const [thresholdInput, setThresholdInput] = useState("5");
  const [filterError, setFilterError] = useState<string | null>(null);

  const [appliedQuery, setAppliedQuery] = useState<AdminInventoryListQuery>({
    stockStatus: "all",
    lowStockThreshold: 5,
    page: 1,
    limit: DEFAULT_LIMIT,
  });

  const [categories, setCategories] = useState<AdminCategoryDTO[]>([]);
  const [data, setData] = useState<AdminInventoryListResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [apiError, setApiError] = useState<string | null>(null);

  // Adjustment drawer/panel state
  const [selectedItem, setSelectedItem] =
    useState<AdminInventoryVariantItemDTO | null>(null);
  const [adjustmentType, setAdjustmentType] =
    useState<InventoryAdjustmentType>("add");
  const [quantityInput, setQuantityInput] = useState("1");
  const [reason, setReason] = useState("");
  const [reference, setReference] = useState("");
  const [note, setNote] = useState("");
  const [confirmingAdjust, setConfirmingAdjust] = useState(false);
  const [adjustSaving, setAdjustSaving] = useState(false);
  const [adjustFeedback, setAdjustFeedback] = useState<{
    type: "success" | "error";
    message: string;
  } | null>(null);

  const abortControllerRef = useRef<AbortController | null>(null);
  const requestSeqRef = useRef(0);

  const fetchInventory = useCallback(async (query: AdminInventoryListQuery) => {
    abortControllerRef.current?.abort();
    const controller = new AbortController();
    abortControllerRef.current = controller;
    const seq = ++requestSeqRef.current;

    try {
      const response = await getAdminInventory(query, controller.signal);
      if (controller.signal.aborted || seq !== requestSeqRef.current) return;
      setData(response);
      setApiError(null);
    } catch (err) {
      if (controller.signal.aborted || seq !== requestSeqRef.current) return;
      setApiError(
        err instanceof ApiClientError
          ? err.message
          : "Unable to load inventory. Please try again."
      );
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
        fetchInventory({
          stockStatus: "all",
          lowStockThreshold: 5,
          page: 1,
          limit: DEFAULT_LIMIT,
        }),
        getAdminCategories({ limit: 100 }, catController.signal)
          .then((res) => {
            if (!catController.signal.aborted) setCategories(res.items);
          })
          .catch(() => undefined),
      ]);
    }
    void init();
    return () => {
      catController.abort();
      abortControllerRef.current?.abort();
    };
  }, [fetchInventory]);

  const handleApplyFilters = (e: React.FormEvent) => {
    e.preventDefault();
    const threshold = Number(thresholdInput);
    if (!Number.isInteger(threshold) || threshold < 1 || threshold > 1000) {
      setFilterError(
        "Low-stock threshold must be a whole number between 1 and 1000."
      );
      return;
    }

    setFilterError(null);
    const nextQuery: AdminInventoryListQuery = {
      ...(searchQuery.trim() ? { q: searchQuery.trim() } : {}),
      ...(categoryId ? { category: categoryId } : {}),
      stockStatus,
      lowStockThreshold: threshold,
      page: 1,
      limit: DEFAULT_LIMIT,
    };
    setAppliedQuery(nextQuery);
    setLoading(true);
    setApiError(null);
    void fetchInventory(nextQuery);
  };

  const handleResetFilters = () => {
    setSearchQuery("");
    setCategoryId("");
    setStockStatus("all");
    setThresholdInput("5");
    setFilterError(null);

    const resetQuery: AdminInventoryListQuery = {
      stockStatus: "all",
      lowStockThreshold: 5,
      page: 1,
      limit: DEFAULT_LIMIT,
    };
    setAppliedQuery(resetQuery);
    setLoading(true);
    setApiError(null);
    void fetchInventory(resetQuery);
  };

  const handlePageChange = (nextPage: number) => {
    const nextQuery: AdminInventoryListQuery = {
      ...appliedQuery,
      page: nextPage,
    };
    setAppliedQuery(nextQuery);
    setLoading(true);
    setApiError(null);
    void fetchInventory(nextQuery);
  };

  const handleRetry = () => {
    setLoading(true);
    setApiError(null);
    void fetchInventory(appliedQuery);
  };

  const openAdjustPanel = (item: AdminInventoryVariantItemDTO) => {
    setSelectedItem(item);
    setAdjustmentType("add");
    setQuantityInput("1");
    setReason("");
    setReference("");
    setNote("");
    setConfirmingAdjust(false);
    setAdjustFeedback(null);
  };

  const closeAdjustPanel = () => {
    setSelectedItem(null);
    setConfirmingAdjust(false);
  };

  const handleAdjustSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedItem) return;

    const qty = Number(quantityInput);
    if (
      !Number.isInteger(qty) ||
      qty < 0 ||
      qty > MAX_INVENTORY_QUANTITY
    ) {
      setAdjustFeedback({
        type: "error",
        message: `Quantity must be a whole number between 0 and ${MAX_INVENTORY_QUANTITY}.`,
      });
      return;
    }
    if ((adjustmentType === "add" || adjustmentType === "remove") && qty < 1) {
      setAdjustFeedback({
        type: "error",
        message: `Quantity must be at least 1 for ${adjustmentType} adjustments.`,
      });
      return;
    }
    if (adjustmentType === "remove" && qty > selectedItem.stockQuantity) {
      setAdjustFeedback({
        type: "error",
        message: `Cannot remove ${qty} units when current stock is ${selectedItem.stockQuantity}.`,
      });
      return;
    }

    const trimmedReason = reason.trim();
    if (trimmedReason.length < 3 || trimmedReason.length > 200) {
      setAdjustFeedback({
        type: "error",
        message: "Reason must be between 3 and 200 characters.",
      });
      return;
    }

    if (!confirmingAdjust) {
      setAdjustFeedback(null);
      setConfirmingAdjust(true);
      return;
    }

    setAdjustSaving(true);
    setAdjustFeedback(null);

    try {
      const res = await adjustAdminInventory({
        productId: selectedItem.productId,
        variantId: selectedItem.variantId,
        adjustmentType,
        quantity: qty,
        expectedQuantityBefore: selectedItem.stockQuantity,
        reason: trimmedReason,
        ...(reference.trim() ? { reference: reference.trim() } : {}),
        ...(note.trim() ? { note: note.trim() } : {}),
      });

      setSelectedItem(null);
      setConfirmingAdjust(false);
      setAdjustFeedback({
        type: "success",
        message: `Updated ${res.variant.sku} stock to ${res.variant.stockQuantity} units.`,
      });
      await fetchInventory(appliedQuery);
    } catch (err) {
      setConfirmingAdjust(false);
      setAdjustFeedback({
        type: "error",
        message:
          err instanceof ApiClientError
            ? err.message
            : "Unable to adjust stock. Please retry.",
      });
    } finally {
      setAdjustSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-4">
        <div>
          <p className="text-[11px] uppercase tracking-[0.22em] text-secondary font-medium mb-1">
            Stock & Audit Control
          </p>
          <h2 className="font-heading text-2xl sm:text-3xl text-primary">
            Inventory
          </h2>
          <p className="mt-1 text-sm text-text-muted">
            Monitor SKU stock levels, inspect adjustment history, and perform audited stock adjustments.
          </p>
        </div>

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

      {adjustFeedback && !selectedItem && (
        <div
          role="alert"
          className={cn(
            "flex items-start gap-2.5 p-4 text-sm rounded-[var(--radius-input)] border",
            adjustFeedback.type === "success"
              ? "text-success bg-success/10 border-success/25"
              : "text-error bg-error/5 border-error/25"
          )}
        >
          {adjustFeedback.type === "success" ? (
            <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
          ) : (
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
          )}
          <span>{adjustFeedback.message}</span>
        </div>
      )}

      {/* Stock Adjustment Panel */}
      {selectedItem && (
        <section
          aria-labelledby="adjust-stock-heading"
          className="bg-surface border border-border rounded-[var(--radius-card)] shadow-[var(--shadow-card)] p-6 space-y-5"
        >
          <div className="flex items-start justify-between gap-4 pb-3 border-b border-border-subtle">
            <div>
              <h3
                id="adjust-stock-heading"
                className="font-heading text-xl text-primary"
              >
                Adjust Stock: {selectedItem.productName} — {selectedItem.variantName}
              </h3>
              <p className="text-xs text-text-muted mt-0.5">
                SKU: <span className="font-mono">{selectedItem.sku}</span> · Current
                stock:{" "}
                <strong className="text-primary tabular-nums">
                  {selectedItem.stockQuantity}
                </strong>{" "}
                units
              </p>
            </div>
            <button
              type="button"
              onClick={closeAdjustPanel}
              aria-label="Close stock adjustment panel"
              className="p-1.5 text-text-muted hover:text-primary rounded-[var(--radius-btn)]"
            >
              <X className="w-4 h-4" aria-hidden="true" />
            </button>
          </div>

          {adjustFeedback && (
            <div
              role="alert"
              className="flex items-start gap-2 p-3 text-xs text-error bg-error/5 border border-error/25 rounded-[var(--radius-input)]"
            >
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
              <span>{adjustFeedback.message}</span>
            </div>
          )}

          <form onSubmit={handleAdjustSubmit} noValidate className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div>
                <label
                  htmlFor="adj-type"
                  className="block text-[11px] uppercase tracking-widest text-text-muted font-medium mb-1.5"
                >
                  Adjustment Type
                </label>
                <select
                  id="adj-type"
                  value={adjustmentType}
                  onChange={(e) => {
                    setAdjustmentType(e.target.value as InventoryAdjustmentType);
                    setConfirmingAdjust(false);
                  }}
                  className="w-full h-10 px-3 bg-surface border border-border rounded-[var(--radius-input)] text-sm text-text-main focus:outline-none focus:border-primary focus:ring-2 focus:ring-accent/40"
                >
                  <option value="add">Add Stock (+)</option>
                  <option value="remove">Remove Stock (-)</option>
                  <option value="set">Set Exact Stock (=)</option>
                </select>
              </div>

              <div>
                <label
                  htmlFor="adj-qty"
                  className="block text-[11px] uppercase tracking-widest text-text-muted font-medium mb-1.5"
                >
                  Quantity (Integer)
                </label>
                <input
                  id="adj-qty"
                  type="number"
                  min={adjustmentType === "set" ? 0 : 1}
                  max={MAX_INVENTORY_QUANTITY}
                  step={1}
                  value={quantityInput}
                  onChange={(e) => {
                    setQuantityInput(e.target.value);
                    setConfirmingAdjust(false);
                  }}
                  required
                  className="w-full h-10 px-3 bg-surface border border-border rounded-[var(--radius-input)] text-sm text-text-main tabular-nums focus:outline-none focus:border-primary focus:ring-2 focus:ring-accent/40"
                />
              </div>

              <div>
                <label
                  htmlFor="adj-ref"
                  className="block text-[11px] uppercase tracking-widest text-text-muted font-medium mb-1.5"
                >
                  Reference (Optional)
                </label>
                <input
                  id="adj-ref"
                  type="text"
                  maxLength={120}
                  value={reference}
                  onChange={(e) => setReference(e.target.value)}
                  placeholder="e.g., PO-2026-014"
                  className="w-full h-10 px-3 bg-surface border border-border rounded-[var(--radius-input)] text-sm text-text-main focus:outline-none focus:border-primary focus:ring-2 focus:ring-accent/40"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label
                  htmlFor="adj-reason"
                  className="block text-[11px] uppercase tracking-widest text-text-muted font-medium mb-1.5"
                >
                  Reason (Required, 3–200 chars)
                </label>
                <input
                  id="adj-reason"
                  type="text"
                  minLength={3}
                  maxLength={200}
                  value={reason}
                  onChange={(e) => {
                    setReason(e.target.value);
                    setConfirmingAdjust(false);
                  }}
                  placeholder="e.g., Warehouse cycle count reconciliation"
                  required
                  className="w-full h-10 px-3 bg-surface border border-border rounded-[var(--radius-input)] text-sm text-text-main focus:outline-none focus:border-primary focus:ring-2 focus:ring-accent/40"
                />
              </div>

              <div>
                <label
                  htmlFor="adj-note"
                  className="block text-[11px] uppercase tracking-widest text-text-muted font-medium mb-1.5"
                >
                  Note (Optional)
                </label>
                <input
                  id="adj-note"
                  type="text"
                  maxLength={500}
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                  className="w-full h-10 px-3 bg-surface border border-border rounded-[var(--radius-input)] text-sm text-text-main focus:outline-none focus:border-primary focus:ring-2 focus:ring-accent/40"
                />
              </div>
            </div>

            {confirmingAdjust ? (
              <div className="p-3.5 bg-surface-subtle border border-border rounded-[var(--radius-input)] flex flex-wrap items-center justify-between gap-3">
                <p className="text-xs text-primary">
                  Confirm <strong>{adjustmentType}</strong> of{" "}
                  <strong>{quantityInput}</strong> units for{" "}
                  <span className="font-mono">{selectedItem.sku}</span> (expected
                  current: <strong>{selectedItem.stockQuantity}</strong>)?
                </p>
                <div className="flex gap-2">
                  <Button
                    type="submit"
                    variant="primary"
                    size="sm"
                    isLoading={adjustSaving}
                  >
                    Confirm Adjustment
                  </Button>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    disabled={adjustSaving}
                    onClick={() => setConfirmingAdjust(false)}
                  >
                    Back
                  </Button>
                </div>
              </div>
            ) : (
              <div className="flex justify-end gap-2">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={closeAdjustPanel}
                >
                  Cancel
                </Button>
                <Button type="submit" variant="primary" size="sm">
                  Review Adjustment
                </Button>
              </div>
            )}
          </form>
        </section>
      )}

      {/* Filters */}
      <section
        aria-label="Inventory filters"
        className="bg-surface border border-border rounded-[var(--radius-card)] shadow-[var(--shadow-subtle)] p-5"
      >
        <form onSubmit={handleApplyFilters} className="space-y-4" noValidate>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4 items-end">
            <div className="lg:col-span-2">
              <label
                htmlFor="filter-inv-q"
                className="block text-[11px] uppercase tracking-widest text-text-muted font-medium mb-1.5"
              >
                Search (Product or SKU)
              </label>
              <div className="relative">
                <Search
                  className="w-3.5 h-3.5 text-text-muted absolute left-3 top-1/2 -translate-y-1/2"
                  aria-hidden="true"
                />
                <input
                  id="filter-inv-q"
                  type="text"
                  maxLength={100}
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search product or SKU…"
                  className="w-full h-10 pl-8 pr-3 bg-surface border border-border rounded-[var(--radius-input)] text-sm text-text-main focus:outline-none focus:border-primary focus:ring-2 focus:ring-accent/40"
                />
              </div>
            </div>

            <div>
              <label
                htmlFor="filter-inv-cat"
                className="block text-[11px] uppercase tracking-widest text-text-muted font-medium mb-1.5"
              >
                Category
              </label>
              <select
                id="filter-inv-cat"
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
                htmlFor="filter-inv-status"
                className="block text-[11px] uppercase tracking-widest text-text-muted font-medium mb-1.5"
              >
                Stock Status
              </label>
              <select
                id="filter-inv-status"
                value={stockStatus}
                onChange={(e) =>
                  setStockStatus(
                    e.target.value as "all" | InventoryStockStatus
                  )
                }
                className="w-full h-10 px-3 bg-surface border border-border rounded-[var(--radius-input)] text-sm text-text-main focus:outline-none focus:border-primary focus:ring-2 focus:ring-accent/40"
              >
                <option value="all">All</option>
                <option value="in_stock">In Stock</option>
                <option value="low_stock">Low Stock</option>
                <option value="out_of_stock">Out of Stock</option>
              </select>
            </div>

            <div>
              <label
                htmlFor="filter-inv-threshold"
                className="block text-[11px] uppercase tracking-widest text-text-muted font-medium mb-1.5"
              >
                Low-Stock Threshold
              </label>
              <input
                id="filter-inv-threshold"
                type="number"
                min={1}
                max={1000}
                value={thresholdInput}
                onChange={(e) => setThresholdInput(e.target.value)}
                className="w-full h-10 px-3 bg-surface border border-border rounded-[var(--radius-input)] text-sm text-text-main tabular-nums focus:outline-none focus:border-primary focus:ring-2 focus:ring-accent/40"
              />
            </div>
          </div>

          {filterError && (
            <p role="alert" className="text-xs text-error">
              {filterError}
            </p>
          )}

          <div className="flex gap-2">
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

      {/* Inventory Table */}
      {loading && !data ? (
        <div
          className="bg-surface border border-border rounded-[var(--radius-card)] p-6 space-y-3 animate-pulse"
          aria-busy="true"
        >
          {Array.from({ length: 6 }).map((_, idx) => (
            <div key={idx} className="h-10 w-full bg-surface-subtle rounded" />
          ))}
        </div>
      ) : apiError && !data ? (
        <div
          role="alert"
          className="bg-surface border border-error/30 rounded-[var(--radius-card)] p-8 text-center max-w-lg"
        >
          <AlertCircle className="w-8 h-8 text-error mx-auto mb-3" aria-hidden="true" />
          <h3 className="font-heading text-xl text-primary mb-2">
            Failed to Load Inventory
          </h3>
          <p className="text-sm text-text-muted mb-6">{apiError}</p>
          <Button type="button" variant="primary" size="md" onClick={handleRetry}>
            Retry
          </Button>
        </div>
      ) : data ? (
        <section
          aria-label="Inventory list"
          className="bg-surface border border-border rounded-[var(--radius-card)] shadow-[var(--shadow-subtle)] overflow-hidden"
        >
          <div className="px-6 py-3.5 border-b border-border-subtle flex items-center justify-between text-xs text-text-muted">
            <span>
              Total variants:{" "}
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
              No inventory variants match your current filters.
            </div>
          ) : (
            <>
              <div className="hidden lg:block overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-border-subtle bg-surface-subtle/40 text-[11px] uppercase tracking-widest text-text-muted">
                      <th scope="col" className="py-3 px-6 font-medium">
                        Product / Variant
                      </th>
                      <th scope="col" className="py-3 px-4 font-medium">
                        SKU
                      </th>
                      <th scope="col" className="py-3 px-4 font-medium">
                        Category
                      </th>
                      <th scope="col" className="py-3 px-4 font-medium">
                        Stock Status
                      </th>
                      <th scope="col" className="py-3 px-4 font-medium text-right">
                        Quantity
                      </th>
                      <th scope="col" className="py-3 px-6 font-medium text-right">
                        Actions
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border-subtle text-sm">
                    {data.items.map((item) => (
                      <tr
                        key={`${item.productId}-${item.variantId}`}
                        className="hover:bg-surface-subtle/30"
                      >
                        <td className="py-3.5 px-6">
                          <Link
                            href={`/admin/inventory/${encodeURIComponent(item.productId)}`}
                            className="font-medium text-primary underline underline-offset-4 decoration-border hover:decoration-primary"
                          >
                            {item.productName}
                          </Link>
                          <p className="text-xs text-text-muted">
                            {item.variantName}
                            {!item.isVariantActive && " (Inactive variant)"}
                          </p>
                        </td>
                        <td className="py-3.5 px-4 font-mono text-xs text-text-main">
                          {item.sku}
                        </td>
                        <td className="py-3.5 px-4 text-text-muted">
                          {item.categoryName}
                        </td>
                        <td className="py-3.5 px-4">
                          <span
                            className={cn(
                              "inline-flex items-center px-2.5 py-0.5 text-xs font-medium border rounded-[var(--radius-badge)]",
                              STOCK_STATUS_BADGE[item.stockStatus]
                            )}
                          >
                            {STOCK_STATUS_LABEL[item.stockStatus]}
                          </span>
                        </td>
                        <td className="py-3.5 px-4 text-right font-medium text-primary tabular-nums">
                          {item.stockQuantity}
                        </td>
                        <td className="py-3.5 px-6 text-right whitespace-nowrap">
                          <div className="inline-flex items-center gap-2">
                            <Button
                              type="button"
                              variant="outline"
                              size="sm"
                              onClick={() => openAdjustPanel(item)}
                              leftIcon={
                                <SlidersHorizontal
                                  className="w-3.5 h-3.5"
                                  aria-hidden="true"
                                />
                              }
                            >
                              Adjust
                            </Button>
                            <Link
                              href={`/admin/inventory/${encodeURIComponent(item.productId)}`}
                              className="inline-flex items-center gap-1 h-9 px-3 text-[11px] uppercase tracking-widest font-medium border border-border rounded-[var(--radius-btn)] text-text-main hover:bg-surface-subtle"
                            >
                              <History className="w-3.5 h-3.5" aria-hidden="true" />
                              History
                            </Link>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              <ul className="lg:hidden divide-y divide-border-subtle">
                {data.items.map((item) => (
                  <li
                    key={`${item.productId}-${item.variantId}`}
                    className="p-4 space-y-2 text-sm"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <Link
                          href={`/admin/inventory/${encodeURIComponent(item.productId)}`}
                          className="font-medium text-primary underline underline-offset-4 decoration-border"
                        >
                          {item.productName}
                        </Link>
                        <p className="text-xs text-text-muted">
                          {item.variantName} ·{" "}
                          <span className="font-mono">{item.sku}</span>
                        </p>
                      </div>
                      <span className="font-medium text-primary tabular-nums">
                        {item.stockQuantity} units
                      </span>
                    </div>
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span
                        className={cn(
                          "inline-flex items-center px-2 py-0.5 text-[11px] font-medium border rounded-[var(--radius-badge)]",
                          STOCK_STATUS_BADGE[item.stockStatus]
                        )}
                      >
                        {STOCK_STATUS_LABEL[item.stockStatus]}
                      </span>
                      <div className="flex gap-2">
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          onClick={() => openAdjustPanel(item)}
                        >
                          Adjust
                        </Button>
                        <Link
                          href={`/admin/inventory/${encodeURIComponent(item.productId)}`}
                          className="inline-flex items-center h-9 px-3 text-[11px] uppercase tracking-widest font-medium border border-border rounded-[var(--radius-btn)] text-text-main"
                        >
                          History
                        </Link>
                      </div>
                    </div>
                  </li>
                ))}
              </ul>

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
