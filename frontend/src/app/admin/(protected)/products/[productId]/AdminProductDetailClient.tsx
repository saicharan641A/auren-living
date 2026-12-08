"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  AlertCircle,
  Archive,
  ArrowLeft,
  Copy,
  Eye,
  Layers,
  Package,
  RefreshCw,
  RotateCcw,
  Warehouse,
} from "lucide-react";
import { Button } from "@/components/ui/Button";
import {
  duplicateAdminProduct,
  getAdminProduct,
  updateAdminProductStatus,
  type AdminProductDTO,
} from "@/lib/admin-api";
import { ApiClientError, isBackendObjectId, paiseToRupees } from "@/lib/api";
import { formatCurrency } from "@/lib/currency";
import { cn } from "@/lib/utils";

function formatDateTime(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return new Intl.DateTimeFormat("en-IN", {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(date);
}

export function AdminProductDetailClient({
  productId,
}: {
  productId: string;
}) {
  const router = useRouter();
  const isValidId = isBackendObjectId(productId);

  const [product, setProduct] = useState<AdminProductDTO | null>(null);
  const [loading, setLoading] = useState(isValidId);
  const [notFound, setNotFound] = useState(false);
  const [apiError, setApiError] = useState<string | null>(
    isValidId ? null : "Invalid product ID format."
  );
  const [mutating, setMutating] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);

  const abortControllerRef = useRef<AbortController | null>(null);
  const requestSeqRef = useRef(0);

  const loadProduct = useCallback(async () => {
    if (!isValidId) return;

    abortControllerRef.current?.abort();
    const controller = new AbortController();
    abortControllerRef.current = controller;
    const seq = ++requestSeqRef.current;

    try {
      const response = await getAdminProduct(productId, controller.signal);
      if (controller.signal.aborted || seq !== requestSeqRef.current) return;
      setProduct(response.product);
      setNotFound(false);
      setApiError(null);
    } catch (err) {
      if (controller.signal.aborted || seq !== requestSeqRef.current) return;
      if (err instanceof ApiClientError && err.statusCode === 404) {
        setNotFound(true);
        setApiError(err.message);
      } else {
        setApiError(
          err instanceof ApiClientError
            ? err.message
            : "Unable to load product details. Please try again."
        );
      }
    } finally {
      if (!controller.signal.aborted && seq === requestSeqRef.current) {
        setLoading(false);
      }
    }
  }, [isValidId, productId]);

  useEffect(() => {
    if (!isValidId) return;

    async function init() {
      await loadProduct();
    }

    void init();
    return () => {
      abortControllerRef.current?.abort();
    };
  }, [isValidId, loadProduct]);

  const handleRetry = () => {
    setLoading(true);
    setApiError(null);
    void loadProduct();
  };

  const handleDuplicate = async () => {
    if (!product) return;
    setMutating(true);
    setActionError(null);
    try {
      const res = await duplicateAdminProduct(product.id);
      router.push(`/admin/products/${encodeURIComponent(res.product.id)}/edit`);
    } catch (err) {
      setActionError(
        err instanceof ApiClientError ? err.message : "Failed to duplicate product."
      );
    } finally {
      setMutating(false);
    }
  };

  const handleToggleArchive = async () => {
    if (!product) return;
    setMutating(true);
    setActionError(null);
    const nextActive = !product.isActive;
    try {
      const res = await updateAdminProductStatus(product.id, {
        isActive: nextActive,
        ...(nextActive ? {} : { isPublished: false }),
      });
      setProduct(res.product);
    } catch (err) {
      setActionError(
        err instanceof ApiClientError ? err.message : "Failed to update status."
      );
    } finally {
      setMutating(false);
    }
  };

  if (loading && !product) {
    return (
      <div className="space-y-6 animate-pulse" aria-busy="true">
        <div className="h-8 w-56 bg-surface-subtle rounded" />
        <div className="h-64 bg-surface-subtle rounded-[var(--radius-card)]" />
        <div className="h-64 bg-surface-subtle rounded-[var(--radius-card)]" />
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
          {!isValidId
            ? `"${productId}" is not a valid product identifier.`
            : "No product was found for this identifier."}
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

  if (apiError && !product) {
    return (
      <div
        role="alert"
        className="bg-surface border border-error/30 rounded-[var(--radius-card)] shadow-[var(--shadow-card)] p-8 max-w-lg"
      >
        <AlertCircle className="w-8 h-8 text-error mb-3" aria-hidden="true" />
        <h2 className="font-heading text-xl text-primary mb-2">
          Unable to Load Product
        </h2>
        <p className="text-sm text-text-muted mb-6">{apiError}</p>
        <div className="flex flex-wrap gap-3">
          <Button
            type="button"
            variant="primary"
            size="md"
            onClick={handleRetry}
            leftIcon={<RefreshCw className="w-4 h-4" aria-hidden="true" />}
          >
            Retry
          </Button>
          <Link
            href="/admin/products"
            className="inline-flex items-center gap-2 h-11 px-5 text-xs uppercase tracking-widest font-medium border border-border rounded-[var(--radius-btn)] text-primary hover:bg-surface-subtle transition-colors"
          >
            Back to Products
          </Link>
        </div>
      </div>
    );
  }

  if (!product) return null;

  const specEntries = Object.entries(product.specs || {});

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-4">
        <div>
          <Link
            href="/admin/products"
            className="inline-flex items-center gap-1.5 text-xs uppercase tracking-widest text-secondary hover:text-primary mb-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
          >
            <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
            Back to Products
          </Link>
          <h2 className="font-heading text-2xl sm:text-3xl text-primary">
            {product.name}
          </h2>
          {product.subtitle && (
            <p className="mt-1 text-sm text-text-muted">{product.subtitle}</p>
          )}
          <p className="mt-1 text-xs font-mono text-text-muted">
            Slug: {product.slug} · ID: {product.id}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Link
            href={`/admin/products/${encodeURIComponent(product.id)}/edit`}
            className="inline-flex items-center justify-center h-9 px-4 text-[11px] uppercase tracking-widest font-medium bg-primary text-primary-foreground rounded-[var(--radius-btn)] hover:bg-primary-hover transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
          >
            Edit Product
          </Link>
          <Link
            href={`/admin/inventory/${encodeURIComponent(product.id)}`}
            className="inline-flex items-center gap-1.5 h-9 px-3.5 text-[11px] uppercase tracking-widest font-medium border border-border rounded-[var(--radius-btn)] text-primary hover:bg-surface-subtle transition-colors"
          >
            <Warehouse className="w-3.5 h-3.5" aria-hidden="true" />
            Adjust Stock
          </Link>
          <Link
            href={`/products/${encodeURIComponent(product.slug)}`}
            target="_blank"
            className="inline-flex items-center gap-1.5 h-9 px-3.5 text-[11px] uppercase tracking-widest font-medium border border-border rounded-[var(--radius-btn)] text-primary hover:bg-surface-subtle transition-colors"
          >
            <Eye className="w-3.5 h-3.5" aria-hidden="true" />
            Preview
          </Link>
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={mutating}
            onClick={() => void handleDuplicate()}
            leftIcon={<Copy className="w-3.5 h-3.5" aria-hidden="true" />}
          >
            Duplicate
          </Button>
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={mutating}
            onClick={() => void handleToggleArchive()}
            leftIcon={
              product.isActive ? (
                <Archive className="w-3.5 h-3.5" aria-hidden="true" />
              ) : (
                <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
              )
            }
          >
            {product.isActive ? "Archive" : "Restore"}
          </Button>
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

      {actionError && (
        <div
          role="alert"
          className="px-4 py-3 bg-error/10 border border-error/30 rounded-[var(--radius-card)] text-sm text-error"
        >
          {actionError}
        </div>
      )}

      {/* Publication, Availability & Metadata */}
      <section className="bg-surface border border-border rounded-[var(--radius-card)] shadow-[var(--shadow-subtle)] p-6 space-y-5">
        <div className="flex flex-wrap items-center gap-2.5 pb-4 border-b border-border-subtle">
          <span
            className={cn(
              "inline-flex items-center px-2.5 py-0.5 text-xs font-medium border rounded-[var(--radius-badge)]",
              product.isPublished
                ? "bg-success/10 text-success border-success/25"
                : "bg-surface-subtle text-text-muted border-border"
            )}
          >
            {product.isPublished ? "Published" : "Draft (Unpublished)"}
          </span>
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
          {product.isNewArrival && (
            <span className="inline-flex items-center px-2.5 py-0.5 text-xs font-medium bg-surface-subtle text-primary border border-border rounded-[var(--radius-badge)]">
              New Arrival
            </span>
          )}
          {product.isBestseller && (
            <span className="inline-flex items-center px-2.5 py-0.5 text-xs font-medium bg-surface-subtle text-primary border border-border rounded-[var(--radius-badge)]">
              Bestseller
            </span>
          )}
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4 text-sm">
          <div>
            <p className="text-[11px] uppercase tracking-widest text-text-muted">
              Category
            </p>
            <p className="mt-1 font-medium text-primary">
              {product.category?.name ?? "—"}
            </p>
            {product.subCategorySlug && (
              <p className="text-xs text-text-muted">
                Subcategory: {product.subCategorySlug}
              </p>
            )}
          </div>
          <div>
            <p className="text-[11px] uppercase tracking-widest text-text-muted">
              Rating & Reviews
            </p>
            <p className="mt-1 font-medium text-primary tabular-nums">
              {product.rating} / 5 ({product.reviewCount}{" "}
              {product.reviewCount === 1 ? "review" : "reviews"})
            </p>
          </div>
          <div>
            <p className="text-[11px] uppercase tracking-widest text-text-muted">
              Created
            </p>
            <p className="mt-1 text-text-main">{formatDateTime(product.createdAt)}</p>
          </div>
          <div>
            <p className="text-[11px] uppercase tracking-widest text-text-muted">
              Last Updated
            </p>
            <p className="mt-1 text-text-main">{formatDateTime(product.updatedAt)}</p>
          </div>
        </div>
      </section>

      {/* Product Details & Media */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <section className="lg:col-span-2 bg-surface border border-border rounded-[var(--radius-card)] shadow-[var(--shadow-subtle)] p-6 space-y-5">
          <div className="flex items-center gap-2">
            <Package className="w-4 h-4 text-secondary" aria-hidden="true" />
            <h3 className="font-heading text-lg text-primary">
              Product Information
            </h3>
          </div>

          <div>
            <h4 className="text-[11px] uppercase tracking-widest text-text-muted mb-1">
              Description
            </h4>
            <p className="text-sm text-text-main leading-relaxed whitespace-pre-line">
              {product.description || "—"}
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm">
            <div>
              <h4 className="text-[11px] uppercase tracking-widest text-text-muted mb-1">
                Materials
              </h4>
              <p className="text-text-main">
                {product.materials.length > 0
                  ? product.materials.join(", ")
                  : "—"}
              </p>
            </div>
            <div>
              <h4 className="text-[11px] uppercase tracking-widest text-text-muted mb-1">
                Dimensions
              </h4>
              <p className="text-text-main">{product.dimensions || "—"}</p>
            </div>
            <div>
              <h4 className="text-[11px] uppercase tracking-widest text-text-muted mb-1">
                Weight
              </h4>
              <p className="text-text-main">{product.weight || "—"}</p>
            </div>
            <div>
              <h4 className="text-[11px] uppercase tracking-widest text-text-muted mb-1">
                Origin
              </h4>
              <p className="text-text-main">{product.origin || "—"}</p>
            </div>
            <div>
              <h4 className="text-[11px] uppercase tracking-widest text-text-muted mb-1">
                Lead Time
              </h4>
              <p className="text-text-main">{product.leadTime || "—"}</p>
            </div>
          </div>

          <div>
            <h4 className="text-[11px] uppercase tracking-widest text-text-muted mb-1">
              Care Instructions
            </h4>
            <p className="text-sm text-text-main leading-relaxed">
              {product.careInstructions || "—"}
            </p>
          </div>

          {specEntries.length > 0 && (
            <div>
              <h4 className="text-[11px] uppercase tracking-widest text-text-muted mb-2">
                Specifications
              </h4>
              <dl className="divide-y divide-border-subtle border border-border-subtle rounded-[var(--radius-input)]">
                {specEntries.map(([key, value]) => (
                  <div
                    key={key}
                    className="px-3.5 py-2 flex items-center justify-between gap-4 text-sm"
                  >
                    <dt className="text-text-muted">{key}</dt>
                    <dd className="text-primary font-medium text-right">{value}</dd>
                  </div>
                ))}
              </dl>
            </div>
          )}
          {(product.seo?.metaTitle ||
            product.seo?.metaDescription ||
            product.seo?.ogImage) && (
            <div className="pt-2 border-t border-border-subtle space-y-2">
              <h4 className="text-[11px] uppercase tracking-widest text-text-muted">
                SEO Metadata
              </h4>
              <div className="text-sm space-y-1">
                <p className="font-medium text-primary">
                  {product.seo?.metaTitle || product.name}
                </p>
                {product.seo?.metaDescription && (
                  <p className="text-xs text-text-muted">
                    {product.seo.metaDescription}
                  </p>
                )}
              </div>
            </div>
          )}
        </section>

        {/* Product Images */}
        <section className="bg-surface border border-border rounded-[var(--radius-card)] shadow-[var(--shadow-subtle)] p-6 space-y-4">
          <h3 className="font-heading text-lg text-primary">Product Images</h3>
          {product.images.length === 0 ? (
            <p className="text-sm text-text-muted">No product images uploaded.</p>
          ) : (
            <div className="grid grid-cols-2 gap-3">
              {product.images.map((src, idx) => (
                <div
                  key={`${src}-${idx}`}
                  className="aspect-square bg-surface-subtle border border-border-subtle rounded-[var(--radius-input)] overflow-hidden relative"
                >
                  <Image
                    src={src}
                    alt={`${product.name} image ${idx + 1}`}
                    fill
                    unoptimized
                    className="object-cover"
                  />
                </div>
              ))}
            </div>
          )}
          {(product.seo?.metaTitle ||
            product.seo?.metaDescription ||
            product.seo?.ogImage) && (
            <div className="pt-2 border-t border-border-subtle space-y-2">
              <h4 className="text-[11px] uppercase tracking-widest text-text-muted">
                SEO Metadata
              </h4>
              <div className="text-sm space-y-1">
                <p className="font-medium text-primary">
                  {product.seo?.metaTitle || product.name}
                </p>
                {product.seo?.metaDescription && (
                  <p className="text-xs text-text-muted">
                    {product.seo.metaDescription}
                  </p>
                )}
              </div>
            </div>
          )}
        </section>
      </div>

      {/* Variants */}
      <section className="bg-surface border border-border rounded-[var(--radius-card)] shadow-[var(--shadow-subtle)] overflow-hidden">
        <div className="px-6 py-4 border-b border-border-subtle flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Layers className="w-4 h-4 text-secondary" aria-hidden="true" />
            <h3 className="font-heading text-lg text-primary">
              Variants ({product.variants.length})
            </h3>
          </div>
        </div>

        {product.variants.length === 0 ? (
          <div className="p-8 text-center text-sm text-text-muted">
            No variants configured for this product.
          </div>
        ) : (
          <>
            <div className="hidden lg:block overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-border-subtle bg-surface-subtle/40 text-[11px] uppercase tracking-widest text-text-muted">
                    <th scope="col" className="py-3 px-6 font-medium">
                      Variant
                    </th>
                    <th scope="col" className="py-3 px-4 font-medium">
                      SKU
                    </th>
                    <th scope="col" className="py-3 px-4 font-medium">
                      Colour
                    </th>
                    <th scope="col" className="py-3 px-4 font-medium">
                      Status
                    </th>
                    <th scope="col" className="py-3 px-4 font-medium">
                      Price Approval
                    </th>
                    <th scope="col" className="py-3 px-4 font-medium text-right">
                      Selling Price
                    </th>
                    <th scope="col" className="py-3 px-6 font-medium text-right">
                      Stock
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border-subtle text-sm">
                  {product.variants.map((variant) => {
                    const isApproved =
                      variant.isPriceApproved &&
                      typeof variant.pricePaise === "number";

                    return (
                      <tr key={variant.variantId} className="hover:bg-surface-subtle/30">
                        <td className="py-3.5 px-6">
                          <div className="flex items-center gap-3">
                            {variant.image && (
                              <div className="w-10 h-10 rounded-[var(--radius-input)] border border-border-subtle overflow-hidden relative shrink-0 bg-surface-subtle">
                                <Image
                                  src={variant.image}
                                  alt={variant.name}
                                  fill
                                  unoptimized
                                  className="object-cover"
                                />
                              </div>
                            )}
                            <div>
                              <p className="font-medium text-primary">
                                {variant.name}
                              </p>
                              <p className="text-xs font-mono text-text-muted">
                                ID: {variant.variantId}
                              </p>
                            </div>
                          </div>
                        </td>
                        <td className="py-3.5 px-4 font-mono text-xs text-text-main">
                          {variant.sku}
                        </td>
                        <td className="py-3.5 px-4">
                          <div className="inline-flex items-center gap-2">
                            <span
                              className="w-4 h-4 rounded-full border border-border shrink-0"
                              style={{ backgroundColor: variant.hex }}
                              aria-hidden="true"
                            />
                            <span className="font-mono text-xs text-text-muted">
                              {variant.hex}
                            </span>
                          </div>
                        </td>
                        <td className="py-3.5 px-4">
                          <span
                            className={cn(
                              "inline-flex items-center px-2.5 py-0.5 text-xs font-medium border rounded-[var(--radius-badge)]",
                              variant.isActive
                                ? "bg-accent/15 text-primary border-accent/30"
                                : "bg-error/10 text-error border-error/25"
                            )}
                          >
                            {variant.isActive ? "Active" : "Inactive"}
                          </span>
                        </td>
                        <td className="py-3.5 px-4">
                          <span
                            className={cn(
                              "inline-flex items-center px-2.5 py-0.5 text-xs font-medium border rounded-[var(--radius-badge)]",
                              variant.isPriceApproved
                                ? "bg-success/10 text-success border-success/25"
                                : "bg-warning/15 text-warning border-warning/30"
                            )}
                          >
                            {variant.isPriceApproved ? "Approved" : "Pending Approval"}
                          </span>
                        </td>
                        <td className="py-3.5 px-4 text-right whitespace-nowrap">
                          {isApproved ? (
                            <div>
                              <span className="font-medium text-primary tabular-nums">
                                {formatCurrency(
                                  paiseToRupees(variant.pricePaise as number)
                                )}
                              </span>
                              {typeof variant.originalPricePaise === "number" && (
                                <span className="block text-xs text-text-muted line-through tabular-nums">
                                  {formatCurrency(
                                    paiseToRupees(variant.originalPricePaise)
                                  )}
                                </span>
                              )}
                            </div>
                          ) : (
                            <span className="text-xs text-text-muted italic">
                              Price pending approval
                            </span>
                          )}
                        </td>
                        <td className="py-3.5 px-6 text-right font-medium text-primary tabular-nums">
                          {variant.stockQuantity}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            <ul className="lg:hidden divide-y divide-border-subtle">
              {product.variants.map((variant) => {
                const isApproved =
                  variant.isPriceApproved &&
                  typeof variant.pricePaise === "number";

                return (
                  <li key={variant.variantId} className="p-4 space-y-2 text-sm">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <p className="font-medium text-primary">{variant.name}</p>
                        <p className="text-xs font-mono text-text-muted">
                          {variant.sku} · ID: {variant.variantId}
                        </p>
                      </div>
                      <span className="text-xs font-medium text-primary tabular-nums">
                        {variant.stockQuantity} in stock
                      </span>
                    </div>
                    <div className="flex items-center gap-2 text-xs text-text-muted">
                      <span
                        className="w-3.5 h-3.5 rounded-full border border-border"
                        style={{ backgroundColor: variant.hex }}
                        aria-hidden="true"
                      />
                      <span className="font-mono">{variant.hex}</span>
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      <span
                        className={cn(
                          "inline-flex items-center px-2 py-0.5 text-[11px] font-medium border rounded-[var(--radius-badge)]",
                          variant.isActive
                            ? "bg-accent/15 text-primary border-accent/30"
                            : "bg-error/10 text-error border-error/25"
                        )}
                      >
                        {variant.isActive ? "Active" : "Inactive"}
                      </span>
                      {isApproved ? (
                        <span className="text-xs font-medium text-primary tabular-nums">
                          {formatCurrency(
                            paiseToRupees(variant.pricePaise as number)
                          )}
                        </span>
                      ) : (
                        <span className="text-xs text-text-muted italic">
                          Price pending approval
                        </span>
                      )}
                    </div>
                  </li>
                );
              })}
            </ul>
          </>
        )}
      </section>
    </div>
  );
}
