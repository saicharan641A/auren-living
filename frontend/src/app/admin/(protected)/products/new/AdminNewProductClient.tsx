"use client";

import { useEffect, useState } from "react";
import { AlertCircle, RefreshCw } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { AdminProductWizard } from "@/components/admin/AdminProductWizard";
import { ApiClientError } from "@/lib/api";
import { getAdminCategories, type AdminCategoryDTO } from "@/lib/admin-api";

export function AdminNewProductClient() {
  const [categories, setCategories] = useState<AdminCategoryDTO[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  const loadCategories = async (signal?: AbortSignal) => {
    try {
      const res = await getAdminCategories({ limit: 100 }, signal);
      if (!signal?.aborted) {
        setCategories(res.items);
        setLoadError(null);
      }
    } catch (err) {
      if (!signal?.aborted) {
        setLoadError(
          err instanceof ApiClientError
            ? err.message
            : "Unable to load product categories."
        );
      }
    } finally {
      if (!signal?.aborted) {
        setLoading(false);
      }
    }
  };

  useEffect(() => {
    const controller = new AbortController();
    async function init() {
      await loadCategories(controller.signal);
    }
    void init();
    return () => controller.abort();
  }, []);

  if (loading) {
    return (
      <div className="space-y-6 animate-pulse" aria-busy="true">
        <div className="h-8 w-56 bg-surface-subtle rounded" />
        <div className="h-14 bg-surface-subtle rounded-[var(--radius-card)]" />
        <div className="h-80 bg-surface-subtle rounded-[var(--radius-card)]" />
      </div>
    );
  }

  if (loadError) {
    return (
      <div
        role="alert"
        className="bg-surface border border-error/30 rounded-[var(--radius-card)] p-8 max-w-lg"
      >
        <AlertCircle className="w-8 h-8 text-error mb-3" aria-hidden="true" />
        <h2 className="font-heading text-xl text-primary mb-2">
          Unable to Load Categories
        </h2>
        <p className="text-sm text-text-muted mb-6">{loadError}</p>
        <Button
          type="button"
          variant="primary"
          size="md"
          onClick={() => void loadCategories()}
          leftIcon={<RefreshCw className="w-4 h-4" aria-hidden="true" />}
        >
          Retry
        </Button>
      </div>
    );
  }

  return <AdminProductWizard mode="create" categories={categories} />;
}
