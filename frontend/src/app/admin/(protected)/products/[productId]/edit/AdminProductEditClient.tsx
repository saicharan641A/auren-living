"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { AlertCircle, ArrowLeft, RefreshCw } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { AdminProductWizard } from "@/components/admin/AdminProductWizard";
import { ApiClientError, isBackendObjectId } from "@/lib/api";
import {
  getAdminCategories,
  getAdminProduct,
  type AdminCategoryDTO,
  type AdminProductDTO,
} from "@/lib/admin-api";

export function AdminProductEditClient({ productId }: { productId: string }) {
  const isValidId = isBackendObjectId(productId);

  const [product, setProduct] = useState<AdminProductDTO | null>(null);
  const [categories, setCategories] = useState<AdminCategoryDTO[]>([]);
  const [loading, setLoading] = useState(isValidId);
  const [notFound, setNotFound] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(
    isValidId ? null : "Invalid product ID format."
  );

  const abortControllerRef = useRef<AbortController | null>(null);

  const loadData = useCallback(async () => {
    if (!isValidId) return;
    abortControllerRef.current?.abort();
    const controller = new AbortController();
    abortControllerRef.current = controller;

    try {
      const [prodRes, catRes] = await Promise.all([
        getAdminProduct(productId, controller.signal),
        getAdminCategories({ limit: 100 }, controller.signal),
      ]);
      if (controller.signal.aborted) return;
      setProduct(prodRes.product);
      setCategories(catRes.items);
      setNotFound(false);
      setLoadError(null);
    } catch (err) {
      if (controller.signal.aborted) return;
      if (err instanceof ApiClientError && err.statusCode === 404) {
        setNotFound(true);
        setLoadError(err.message);
      } else {
        setLoadError(
          err instanceof ApiClientError
            ? err.message
            : "Unable to load product for editing."
        );
      }
    } finally {
      if (!controller.signal.aborted) {
        setLoading(false);
      }
    }
  }, [isValidId, productId]);

  useEffect(() => {
    if (!isValidId) return;
    async function init() {
      await loadData();
    }
    void init();
    return () => abortControllerRef.current?.abort();
  }, [isValidId, loadData]);

  if (loading && !product) {
    return (
      <div className="space-y-6 animate-pulse" aria-busy="true">
        <div className="h-8 w-56 bg-surface-subtle rounded" />
        <div className="h-14 bg-surface-subtle rounded-[var(--radius-card)]" />
        <div className="h-80 bg-surface-subtle rounded-[var(--radius-card)]" />
      </div>
    );
  }

  if (!isValidId || notFound) {
    return (
      <div className="bg-surface border border-border rounded-[var(--radius-card)] shadow-[var(--shadow-card)] p-8 max-w-lg">
        <AlertCircle className="w-8 h-8 text-error mb-3" aria-hidden="true" />
        <h2 className="font-heading text-2xl text-primary mb-2">
          {!isValidId ? "Invalid Product ID" : "Product Not Found"}
        </h2>
        <p className="text-sm text-text-muted mb-6">
          {loadError || "No product was found for this identifier."}
        </p>
        <Link
          href="/admin/products"
          className="inline-flex items-center gap-2 h-10 px-5 text-xs uppercase tracking-widest font-medium bg-primary text-primary-foreground rounded-[var(--radius-btn)] hover:bg-primary-hover transition-colors"
        >
          <ArrowLeft className="w-4 h-4" aria-hidden="true" />
          Back to Products
        </Link>
      </div>
    );
  }

  if (loadError && !product) {
    return (
      <div
        role="alert"
        className="bg-surface border border-error/30 rounded-[var(--radius-card)] shadow-[var(--shadow-card)] p-8 max-w-lg"
      >
        <AlertCircle className="w-8 h-8 text-error mb-3" aria-hidden="true" />
        <h2 className="font-heading text-xl text-primary mb-2">
          Unable to Load Product
        </h2>
        <p className="text-sm text-text-muted mb-6">{loadError}</p>
        <Button
          type="button"
          variant="primary"
          size="md"
          onClick={() => void loadData()}
          leftIcon={<RefreshCw className="w-4 h-4" aria-hidden="true" />}
        >
          Retry
        </Button>
      </div>
    );
  }

  if (!product) return null;

  return (
    <AdminProductWizard
      mode="edit"
      categories={categories}
      initialProduct={product}
    />
  );
}
