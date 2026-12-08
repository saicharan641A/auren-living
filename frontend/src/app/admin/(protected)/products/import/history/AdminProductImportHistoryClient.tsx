"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import {
  AlertCircle,
  ArrowLeft,
  ChevronLeft,
  ChevronRight,
  Download,
  RefreshCw,
  Upload,
} from "lucide-react";
import { Button } from "@/components/ui/Button";
import { cn } from "@/lib/utils";
import { ApiClientError } from "@/lib/api";
import {
  getAdminProductImportHistory,
  getProductImportErrorsCsvUrl,
  type ProductImportHistoryResponse,
} from "@/lib/admin-api";

function formatDateTime(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return new Intl.DateTimeFormat("en-IN", {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(date);
}

export function AdminProductImportHistoryClient() {
  const [data, setData] = useState<ProductImportHistoryResponse | null>(null);
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [apiError, setApiError] = useState<string | null>(null);
  const abortRef = useRef<AbortController | null>(null);

  const loadHistory = useCallback(async (targetPage: number) => {
    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;

    try {
      const res = await getAdminProductImportHistory(
        { page: targetPage, limit: 20 },
        controller.signal
      );
      if (controller.signal.aborted) return;
      setData(res);
      setApiError(null);
    } catch (err) {
      if (controller.signal.aborted) return;
      setApiError(
        err instanceof ApiClientError
          ? err.message
          : "Unable to load import history."
      );
    } finally {
      if (!controller.signal.aborted) {
        setLoading(false);
      }
    }
  }, []);

  useEffect(() => {
    async function init() {
      await loadHistory(1);
    }
    void init();
    return () => abortRef.current?.abort();
  }, [loadHistory]);

  const handlePage = (nextPage: number) => {
    setPage(nextPage);
    setLoading(true);
    void loadHistory(nextPage);
  };

  const handleRefresh = () => {
    setLoading(true);
    void loadHistory(page);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-4">
        <div>
          <Link
            href="/admin/products"
            className="inline-flex items-center gap-1.5 text-xs uppercase tracking-widest text-secondary hover:text-primary mb-2"
          >
            <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
            Back to Products
          </Link>
          <p className="text-[11px] uppercase tracking-[0.22em] text-secondary font-medium">
            Audit Log
          </p>
          <h2 className="font-heading text-2xl sm:text-3xl text-primary">
            Product Import History
          </h2>
          <p className="mt-1 text-sm text-text-muted">
            Review past CSV product imports, created/updated counts, and download row-level error reports.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Link
            href="/admin/products/import"
            className="inline-flex items-center gap-1.5 h-9 px-4 text-[11px] uppercase tracking-widest font-medium bg-primary text-primary-foreground rounded-[var(--radius-btn)] hover:bg-primary-hover transition-colors"
          >
            <Upload className="w-3.5 h-3.5" aria-hidden="true" />
            Import Products
          </Link>
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={loading}
            onClick={handleRefresh}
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

      {apiError && (
        <div
          role="alert"
          className="flex items-start gap-2.5 p-4 bg-error/10 border border-error/30 rounded-[var(--radius-card)] text-sm text-error"
        >
          <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
          <span>{apiError}</span>
        </div>
      )}

      <section className="bg-surface border border-border rounded-[var(--radius-card)] shadow-[var(--shadow-subtle)] overflow-hidden">
        {loading && !data ? (
          <div className="p-8 space-y-3 animate-pulse">
            <div className="h-8 bg-surface-subtle rounded" />
            <div className="h-8 bg-surface-subtle rounded" />
            <div className="h-8 bg-surface-subtle rounded" />
          </div>
        ) : !data || data.items.length === 0 ? (
          <div className="p-10 text-center space-y-3">
            <p className="text-sm text-text-muted">No product CSV imports have been recorded yet.</p>
            <Link
              href="/admin/products/import"
              className="inline-flex items-center gap-1.5 h-9 px-4 text-xs uppercase tracking-widest font-medium bg-primary text-primary-foreground rounded-[var(--radius-btn)]"
            >
              Start First Import
            </Link>
          </div>
        ) : (
          <>
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-sm">
                <thead>
                  <tr className="border-b border-border-subtle bg-surface-subtle/40 text-[11px] uppercase tracking-widest text-text-muted">
                    <th className="py-3 px-5 font-medium">Date</th>
                    <th className="py-3 px-4 font-medium">Filename</th>
                    <th className="py-3 px-4 font-medium">Admin</th>
                    <th className="py-3 px-3 font-medium text-right">Created</th>
                    <th className="py-3 px-3 font-medium text-right">Updated</th>
                    <th className="py-3 px-3 font-medium text-right">Skipped</th>
                    <th className="py-3 px-3 font-medium text-right">Errors</th>
                    <th className="py-3 px-4 font-medium">Status</th>
                    <th className="py-3 px-5 font-medium text-right">Error Report</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border-subtle">
                  {data.items.map((job) => (
                    <tr key={job.id} className="hover:bg-surface-subtle/30">
                      <td className="py-3 px-5 whitespace-nowrap text-xs text-text-muted">
                        {formatDateTime(job.createdAt)}
                      </td>
                      <td className="py-3 px-4 font-mono text-xs text-primary">
                        {job.filename}
                      </td>
                      <td className="py-3 px-4 text-xs text-text-main">
                        {job.adminEmail}
                      </td>
                      <td className="py-3 px-3 text-right tabular-nums text-success font-medium">
                        {job.summary.createdCount}
                      </td>
                      <td className="py-3 px-3 text-right tabular-nums text-primary">
                        {job.summary.updatedCount}
                      </td>
                      <td className="py-3 px-3 text-right tabular-nums text-text-muted">
                        {job.summary.skippedCount}
                      </td>
                      <td className="py-3 px-3 text-right tabular-nums text-error font-medium">
                        {job.summary.errorCount}
                      </td>
                      <td className="py-3 px-4 whitespace-nowrap">
                        <span
                          className={cn(
                            "inline-flex items-center px-2.5 py-0.5 text-xs font-medium border rounded-[var(--radius-badge)]",
                            job.status === "completed"
                              ? "bg-success/10 text-success border-success/25"
                              : job.status === "completed_with_errors"
                              ? "bg-warning/10 text-warning border-warning/25"
                              : "bg-error/10 text-error border-error/25"
                          )}
                        >
                          {job.status.replace(/_/g, " ")}
                        </span>
                      </td>
                      <td className="py-3 px-5 text-right whitespace-nowrap">
                        {job.summary.errorCount > 0 ? (
                          <a
                            href={getProductImportErrorsCsvUrl(job.id)}
                            className="inline-flex items-center gap-1 text-xs text-error hover:underline"
                          >
                            <Download className="w-3.5 h-3.5" aria-hidden="true" />
                            Errors CSV
                          </a>
                        ) : (
                          <span className="text-xs text-text-muted">—</span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {data.pagination.totalPages > 1 && (
              <div className="px-6 py-4 border-t border-border-subtle flex items-center justify-between">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  disabled={loading || data.pagination.page <= 1}
                  onClick={() => handlePage(data.pagination.page - 1)}
                  leftIcon={<ChevronLeft className="w-4 h-4" aria-hidden="true" />}
                >
                  Previous
                </Button>
                <span className="text-xs text-text-muted">
                  Page {data.pagination.page} of {data.pagination.totalPages}
                </span>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  disabled={loading || data.pagination.page >= data.pagination.totalPages}
                  onClick={() => handlePage(data.pagination.page + 1)}
                  rightIcon={<ChevronRight className="w-4 h-4" aria-hidden="true" />}
                >
                  Next
                </Button>
              </div>
            )}
          </>
        )}
      </section>
    </div>
  );
}
