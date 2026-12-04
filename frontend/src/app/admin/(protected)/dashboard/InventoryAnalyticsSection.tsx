"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { AlertCircle, AlertTriangle, Boxes, Package, RefreshCw } from "lucide-react";
import { Button } from "@/components/ui/Button";
import {
  getAdminDashboardInventory,
  type DashboardInventoryQuery,
  type DashboardInventoryResponse,
} from "@/lib/admin-api";
import { ApiClientError } from "@/lib/api";
import { cn } from "@/lib/utils";

export function InventoryAnalyticsSection() {
  const [thresholdInput, setThresholdInput] = useState("5");
  const [validationError, setValidationError] = useState<string | null>(null);
  const [appliedQuery, setAppliedQuery] = useState<DashboardInventoryQuery>({
    lowStockThreshold: 5,
  });

  const [data, setData] = useState<DashboardInventoryResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [apiError, setApiError] = useState<string | null>(null);

  const abortControllerRef = useRef<AbortController | null>(null);
  const requestSeqRef = useRef(0);

  const loadInventory = useCallback(async (query: DashboardInventoryQuery) => {
    abortControllerRef.current?.abort();
    const controller = new AbortController();
    abortControllerRef.current = controller;
    const seq = ++requestSeqRef.current;

    try {
      const response = await getAdminDashboardInventory(query, controller.signal);
      if (controller.signal.aborted || seq !== requestSeqRef.current) return;
      setData(response);
      setApiError(null);
    } catch (err) {
      if (controller.signal.aborted || seq !== requestSeqRef.current) return;
      const message =
        err instanceof ApiClientError
          ? err.message
          : "Unable to load inventory analytics. Please try again.";
      setApiError(message);
    } finally {
      if (!controller.signal.aborted && seq === requestSeqRef.current) {
        setLoading(false);
      }
    }
  }, []);

  useEffect(() => {
    async function init() {
      await loadInventory({ lowStockThreshold: 5 });
    }
    void init();
    return () => {
      abortControllerRef.current?.abort();
    };
  }, [loadInventory]);

  const handleApply = (e: React.FormEvent) => {
    e.preventDefault();
    const parsed = Number(thresholdInput);
    if (!Number.isInteger(parsed) || parsed < 1 || parsed > 1000) {
      setValidationError("Low-stock threshold must be an integer between 1 and 1000.");
      return;
    }

    setValidationError(null);
    const nextQuery: DashboardInventoryQuery = { lowStockThreshold: parsed };
    setAppliedQuery(nextQuery);
    setLoading(true);
    setApiError(null);
    void loadInventory(nextQuery);
  };

  const handleRetry = () => {
    setLoading(true);
    setApiError(null);
    void loadInventory(appliedQuery);
  };

  return (
    <section
      aria-labelledby="inventory-analytics-heading"
      className="bg-surface border border-border rounded-[var(--radius-card)] shadow-[var(--shadow-subtle)] p-6 space-y-6"
    >
      <div className="flex flex-col lg:flex-row lg:items-end lg:justify-between gap-4">
        <div>
          <p className="text-[11px] uppercase tracking-[0.22em] text-secondary font-medium mb-1">
            Catalog & Stock Health
          </p>
          <h3
            id="inventory-analytics-heading"
            className="font-heading text-xl sm:text-2xl text-primary"
          >
            Inventory Analytics
          </h3>
          <p className="mt-1 text-xs text-text-muted">
            Out of stock: 0 units. Low stock: positive quantity below threshold.
          </p>
        </div>

        <div className="flex flex-wrap items-end gap-3">
          <form onSubmit={handleApply} className="flex items-end gap-2" noValidate>
            <div>
              <label
                htmlFor="inv-threshold"
                className="block text-[11px] uppercase tracking-widest text-text-muted font-medium mb-1"
              >
                Low-Stock Threshold
              </label>
              <input
                id="inv-threshold"
                type="number"
                min={1}
                max={1000}
                value={thresholdInput}
                onChange={(e) => setThresholdInput(e.target.value)}
                className="w-28 h-9 px-3 bg-surface border border-border rounded-[var(--radius-input)] text-xs text-text-main tabular-nums focus:outline-none focus:border-primary focus:ring-2 focus:ring-accent/40"
              />
            </div>
            <Button type="submit" variant="primary" size="sm" isLoading={loading}>
              Apply
            </Button>
          </form>

          <Link
            href="/admin/inventory"
            className="inline-flex items-center justify-center h-9 px-4 text-[11px] uppercase tracking-widest font-medium border border-border rounded-[var(--radius-btn)] text-primary hover:bg-surface-subtle transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
          >
            Manage Inventory
          </Link>
        </div>
      </div>

      {validationError && (
        <div
          role="alert"
          className="flex items-center gap-2 p-3 text-xs text-error bg-error/5 border border-error/25 rounded-[var(--radius-input)]"
        >
          <AlertCircle className="w-4 h-4 shrink-0" aria-hidden="true" />
          <span>{validationError}</span>
        </div>
      )}

      {loading && !data ? (
        <div className="space-y-4 animate-pulse" aria-busy="true">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
            {Array.from({ length: 5 }).map((_, idx) => (
              <div
                key={idx}
                className="h-24 bg-surface-subtle rounded-[var(--radius-card)]"
              />
            ))}
          </div>
          <div className="h-44 bg-surface-subtle rounded-[var(--radius-card)]" />
        </div>
      ) : apiError && !data ? (
        <div
          role="alert"
          className="p-6 text-center border border-error/25 bg-error/5 rounded-[var(--radius-card)]"
        >
          <AlertCircle className="w-6 h-6 text-error mx-auto mb-2" aria-hidden="true" />
          <p className="text-sm text-text-main mb-4">{apiError}</p>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={handleRetry}
            leftIcon={<RefreshCw className="w-3.5 h-3.5" aria-hidden="true" />}
          >
            Retry
          </Button>
        </div>
      ) : data ? (
        <>
          {apiError && (
            <div
              role="alert"
              className="flex items-center justify-between gap-3 p-3 text-xs text-error bg-error/5 border border-error/25 rounded-[var(--radius-input)]"
            >
              <span>{apiError}</span>
              <Button type="button" variant="outline" size="sm" onClick={handleRetry}>
                Retry
              </Button>
            </div>
          )}

          {/* Summary Cards */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
            <div className="p-4 bg-surface-subtle/40 border border-border-subtle rounded-[var(--radius-card)]">
              <div className="flex items-center justify-between gap-2">
                <p className="text-[11px] uppercase tracking-widest text-text-muted">
                  Published Products
                </p>
                <Package className="w-3.5 h-3.5 text-secondary" aria-hidden="true" />
              </div>
              <p className="mt-1.5 font-heading text-2xl text-primary tabular-nums">
                {data.publishedProductCount}
              </p>
            </div>

            <div className="p-4 bg-surface-subtle/40 border border-border-subtle rounded-[var(--radius-card)]">
              <p className="text-[11px] uppercase tracking-widest text-text-muted">
                Active Variants
              </p>
              <p className="mt-1.5 font-heading text-2xl text-primary tabular-nums">
                {data.activeVariantCount}
              </p>
            </div>

            <div className="p-4 bg-surface-subtle/40 border border-border-subtle rounded-[var(--radius-card)]">
              <div className="flex items-center justify-between gap-2">
                <p className="text-[11px] uppercase tracking-widest text-text-muted">
                  Total Stock Units
                </p>
                <Boxes className="w-3.5 h-3.5 text-secondary" aria-hidden="true" />
              </div>
              <p className="mt-1.5 font-heading text-2xl text-primary tabular-nums">
                {data.totalAvailableStockUnits}
              </p>
            </div>

            <div className="p-4 bg-surface-subtle/40 border border-border-subtle rounded-[var(--radius-card)]">
              <div className="flex items-center justify-between gap-2">
                <p className="text-[11px] uppercase tracking-widest text-text-muted">
                  Low-Stock Variants
                </p>
                <AlertTriangle
                  className={cn(
                    "w-3.5 h-3.5",
                    data.lowStockVariantCount > 0 ? "text-warning" : "text-secondary"
                  )}
                  aria-hidden="true"
                />
              </div>
              <p className="mt-1.5 font-heading text-2xl text-primary tabular-nums">
                {data.lowStockVariantCount}
              </p>
              <p className="mt-1 text-xs text-text-muted">
                Below {data.lowStockThreshold} units
              </p>
            </div>

            <div className="p-4 bg-surface-subtle/40 border border-border-subtle rounded-[var(--radius-card)]">
              <p className="text-[11px] uppercase tracking-widest text-text-muted">
                Out-of-Stock Variants
              </p>
              <p className="mt-1.5 font-heading text-2xl text-primary tabular-nums">
                {data.outOfStockVariantCount}
              </p>
              <p className="mt-1 text-xs text-text-muted">Zero units available</p>
            </div>
          </div>

          {/* Bounded Low-Stock List */}
          <div className="border border-border-subtle rounded-[var(--radius-card)] overflow-hidden">
            <div className="px-4 py-3 bg-surface-subtle/40 border-b border-border-subtle flex items-center justify-between">
              <h4 className="text-xs uppercase tracking-widest font-medium text-primary">
                Low-Stock & Out-of-Stock Variants (Threshold: {data.lowStockThreshold})
              </h4>
              <span className="text-xs text-text-muted tabular-nums">
                {data.lowStockProducts.length} shown
              </span>
            </div>

            {data.lowStockProducts.length === 0 ? (
              <div className="p-8 text-center text-sm text-text-muted">
                No variants are currently below the threshold of {data.lowStockThreshold}{" "}
                units.
              </div>
            ) : (
              <>
                <div className="hidden md:block overflow-x-auto">
                  <table className="w-full text-left border-collapse">
                    <thead>
                      <tr className="border-b border-border-subtle text-[11px] uppercase tracking-widest text-text-muted">
                        <th scope="col" className="py-3 px-4 font-medium">
                          Product
                        </th>
                        <th scope="col" className="py-3 px-4 font-medium">
                          Variant
                        </th>
                        <th scope="col" className="py-3 px-4 font-medium">
                          SKU
                        </th>
                        <th scope="col" className="py-3 px-4 font-medium">
                          Status
                        </th>
                        <th scope="col" className="py-3 px-4 font-medium text-right">
                          Available Qty
                        </th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-border-subtle text-sm">
                      {data.lowStockProducts.map((item) => {
                        const isOutOfStock = item.stockQuantity <= 0;
                        return (
                          <tr
                            key={`${item.productId}-${item.variantId}`}
                            className="hover:bg-surface-subtle/30"
                          >
                            <td className="py-3 px-4 font-medium text-primary">
                              {item.productName}
                              {!item.isPublished && (
                                <span className="ml-2 text-[11px] text-text-muted font-normal">
                                  (Unpublished)
                                </span>
                              )}
                            </td>
                            <td className="py-3 px-4 text-text-main">
                              {item.variantName}
                            </td>
                            <td className="py-3 px-4 font-mono text-xs text-text-muted">
                              {item.sku}
                            </td>
                            <td className="py-3 px-4">
                              <span
                                className={cn(
                                  "inline-flex items-center px-2.5 py-0.5 text-xs font-medium border rounded-[var(--radius-badge)]",
                                  isOutOfStock
                                    ? "bg-error/10 text-error border-error/25"
                                    : "bg-warning/15 text-warning border-warning/30"
                                )}
                              >
                                {isOutOfStock ? "Out of Stock" : "Low Stock"}
                              </span>
                            </td>
                            <td className="py-3 px-4 text-right font-medium text-primary tabular-nums">
                              {item.stockQuantity}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>

                <ul className="md:hidden divide-y divide-border-subtle">
                  {data.lowStockProducts.map((item) => {
                    const isOutOfStock = item.stockQuantity <= 0;
                    return (
                      <li
                        key={`${item.productId}-${item.variantId}`}
                        className="p-4 space-y-1.5 text-sm"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-medium text-primary">
                            {item.productName}
                          </span>
                          <span className="font-medium text-primary tabular-nums">
                            {item.stockQuantity} units
                          </span>
                        </div>
                        <p className="text-xs text-text-muted">
                          {item.variantName} ·{" "}
                          <span className="font-mono">{item.sku}</span>
                        </p>
                        <span
                          className={cn(
                            "inline-flex items-center px-2 py-0.5 text-[11px] font-medium border rounded-[var(--radius-badge)]",
                            isOutOfStock
                              ? "bg-error/10 text-error border-error/25"
                              : "bg-warning/15 text-warning border-warning/30"
                          )}
                        >
                          {isOutOfStock ? "Out of Stock" : "Low Stock"}
                        </span>
                      </li>
                    );
                  })}
                </ul>
              </>
            )}
          </div>
        </>
      ) : null}
    </section>
  );
}
