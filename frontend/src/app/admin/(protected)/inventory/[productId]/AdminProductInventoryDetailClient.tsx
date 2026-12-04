"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { AlertCircle, ArrowLeft, History, RefreshCw } from "lucide-react";
import { Button } from "@/components/ui/Button";
import {
  getAdminProductInventory,
  type AdminProductInventoryDetailResponse,
} from "@/lib/admin-api";
import { ApiClientError, isBackendObjectId } from "@/lib/api";
import { cn } from "@/lib/utils";

function formatDateTime(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return new Intl.DateTimeFormat("en-IN", {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(date);
}

export function AdminProductInventoryDetailClient({
  productId,
}: {
  productId: string;
}) {
  const isValidId = isBackendObjectId(productId);
  const [data, setData] =
    useState<AdminProductInventoryDetailResponse | null>(null);
  const [loading, setLoading] = useState(isValidId);
  const [notFound, setNotFound] = useState(false);
  const [apiError, setApiError] = useState<string | null>(
    isValidId ? null : "Invalid product ID format."
  );

  const abortControllerRef = useRef<AbortController | null>(null);

  const loadDetail = useCallback(async () => {
    if (!isValidId) return;
    abortControllerRef.current?.abort();
    const controller = new AbortController();
    abortControllerRef.current = controller;

    try {
      const response = await getAdminProductInventory(
        productId,
        controller.signal
      );
      if (controller.signal.aborted) return;
      setData(response);
      setNotFound(false);
      setApiError(null);
    } catch (err) {
      if (controller.signal.aborted) return;
      if (err instanceof ApiClientError && err.statusCode === 404) {
        setNotFound(true);
        setApiError(err.message);
      } else {
        setApiError(
          err instanceof ApiClientError
            ? err.message
            : "Unable to load product inventory."
        );
      }
    } finally {
      if (!controller.signal.aborted) setLoading(false);
    }
  }, [isValidId, productId]);

  useEffect(() => {
    if (!isValidId) return;
    async function init() {
      await loadDetail();
    }
    void init();
    return () => abortControllerRef.current?.abort();
  }, [isValidId, loadDetail]);

  const handleRetry = () => {
    setLoading(true);
    setApiError(null);
    void loadDetail();
  };

  if (loading && !data) {
    return (
      <div className="space-y-6 animate-pulse" aria-busy="true">
        <div className="h-8 w-56 bg-surface-subtle rounded" />
        <div className="h-64 bg-surface-subtle rounded-[var(--radius-card)]" />
      </div>
    );
  }

  if (!isValidId || notFound) {
    return (
      <div className="bg-surface border border-border rounded-[var(--radius-card)] p-8 max-w-lg">
        <AlertCircle className="w-8 h-8 text-error mb-3" aria-hidden="true" />
        <h2 className="font-heading text-2xl text-primary mb-2">
          {!isValidId ? "Invalid Product ID" : "Product Not Found"}
        </h2>
        <p className="text-sm text-text-muted mb-6">
          {apiError || "The requested product inventory could not be found."}
        </p>
        <Link
          href="/admin/inventory"
          className="inline-flex items-center gap-2 h-10 px-5 text-xs uppercase tracking-widest font-medium bg-primary text-primary-foreground rounded-[var(--radius-btn)]"
        >
          <ArrowLeft className="w-4 h-4" aria-hidden="true" />
          Back to Inventory
        </Link>
      </div>
    );
  }

  if (apiError && !data) {
    return (
      <div
        role="alert"
        className="bg-surface border border-error/30 rounded-[var(--radius-card)] p-8 max-w-lg"
      >
        <AlertCircle className="w-8 h-8 text-error mb-3" aria-hidden="true" />
        <h2 className="font-heading text-xl text-primary mb-2">
          Unable to Load Inventory
        </h2>
        <p className="text-sm text-text-muted mb-6">{apiError}</p>
        <Button type="button" variant="primary" size="md" onClick={handleRetry}>
          Retry
        </Button>
      </div>
    );
  }

  if (!data) return null;

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <Link
            href="/admin/inventory"
            className="inline-flex items-center gap-1.5 text-xs uppercase tracking-widest text-secondary hover:text-primary mb-2"
          >
            <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
            Back to Inventory
          </Link>
          <h2 className="font-heading text-2xl sm:text-3xl text-primary">
            {data.product.name}
          </h2>
          <p className="text-xs font-mono text-text-muted mt-1">
            Slug: {data.product.slug}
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

      {/* Variants */}
      <section className="bg-surface border border-border rounded-[var(--radius-card)] shadow-[var(--shadow-subtle)] overflow-hidden">
        <div className="px-6 py-4 border-b border-border-subtle">
          <h3 className="font-heading text-lg text-primary">
            Current Variant Stock
          </h3>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-sm">
            <thead>
              <tr className="border-b border-border-subtle bg-surface-subtle/40 text-[11px] uppercase tracking-widest text-text-muted">
                <th scope="col" className="py-3 px-6 font-medium">
                  Variant
                </th>
                <th scope="col" className="py-3 px-4 font-medium">
                  SKU
                </th>
                <th scope="col" className="py-3 px-4 font-medium">
                  Status
                </th>
                <th scope="col" className="py-3 px-6 font-medium text-right">
                  Stock Quantity
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border-subtle">
              {data.product.variants.map((v) => (
                <tr key={v.variantId}>
                  <td className="py-3 px-6 font-medium text-primary">
                    {v.name}
                  </td>
                  <td className="py-3 px-4 font-mono text-xs text-text-muted">
                    {v.sku}
                  </td>
                  <td className="py-3 px-4 text-xs">
                    {v.isActive ? "Active" : "Inactive"}
                  </td>
                  <td className="py-3 px-6 text-right font-medium text-primary tabular-nums">
                    {v.stockQuantity}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* Audit History */}
      <section className="bg-surface border border-border rounded-[var(--radius-card)] shadow-[var(--shadow-subtle)] p-6">
        <div className="flex items-center gap-2 mb-4">
          <History className="w-4 h-4 text-secondary" aria-hidden="true" />
          <h3 className="font-heading text-lg text-primary">
            Adjustment History
          </h3>
        </div>
        {data.adjustments.length === 0 ? (
          <p className="text-sm text-text-muted">
            No manual inventory adjustments recorded for this product yet.
          </p>
        ) : (
          <ul className="divide-y divide-border-subtle">
            {data.adjustments.map((adj) => (
              <li key={adj.id} className="py-3.5 first:pt-0 last:pb-0 text-sm">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="font-medium text-primary">
                    <span className="font-mono text-xs mr-2">{adj.sku}</span>
                    <span className="uppercase text-xs">
                      {adj.adjustmentType}
                    </span>{" "}
                    ({adj.adjustmentQuantity})
                  </span>
                  <span className="text-xs text-text-muted">
                    {formatDateTime(adj.createdAt)}
                  </span>
                </div>
                <p className="mt-1 text-xs text-text-main tabular-nums">
                  Stock: {adj.quantityBefore} →{" "}
                  <strong>{adj.quantityAfter}</strong>
                </p>
                <p className="mt-0.5 text-xs text-text-muted">
                  Reason: {adj.reason}
                </p>
                {adj.reference && (
                  <p className="mt-0.5 text-xs text-text-muted">
                    Reference: {adj.reference}
                  </p>
                )}
                {adj.note && (
                  <p className="mt-0.5 text-xs text-text-muted">
                    Note: {adj.note}
                  </p>
                )}
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
