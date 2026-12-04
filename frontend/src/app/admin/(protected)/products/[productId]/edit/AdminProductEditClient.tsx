"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useFieldArray, useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import {
  AlertCircle,
  ArrowLeft,
  CheckCircle2,
  Plus,
  RefreshCw,
  Save,
  Trash2,
} from "lucide-react";
import { Button } from "@/components/ui/Button";
import {
  getAdminCategories,
  getAdminProduct,
  updateAdminProduct,
  type AdminCategoryDTO,
  type AdminProductDTO,
  type AdminUpdateProductInfoRequest,
} from "@/lib/admin-api";
import { ApiClientError, isBackendObjectId } from "@/lib/api";

const SLUG_REGEX = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

const editProductFormSchema = z.object({
  name: z
    .string()
    .trim()
    .min(2, "Product name must be at least 2 characters")
    .max(160, "Product name must be 160 characters or fewer"),
  slug: z
    .string()
    .trim()
    .toLowerCase()
    .min(2, "Slug must be at least 2 characters")
    .max(120, "Slug must be 120 characters or fewer")
    .regex(
      SLUG_REGEX,
      "Slug must contain only lowercase letters, numbers, and hyphens"
    ),
  subtitle: z.string().trim().max(240, "Subtitle must be 240 characters or fewer"),
  description: z
    .string()
    .trim()
    .max(5000, "Description must be 5000 characters or fewer"),
  category: z
    .string()
    .trim()
    .refine((val) => isBackendObjectId(val), "Please select a valid category"),
  subCategorySlug: z
    .string()
    .trim()
    .toLowerCase()
    .refine(
      (val) => val === "" || (val.length >= 2 && val.length <= 120 && SLUG_REGEX.test(val)),
      "Subcategory slug must be 2-120 lowercase letters, numbers, or hyphens"
    ),
  materialsText: z.string().trim().max(2000),
  dimensions: z.string().trim().max(200, "Dimensions must be 200 characters or fewer"),
  careInstructions: z
    .string()
    .trim()
    .max(2000, "Care instructions must be 2000 characters or fewer"),
  origin: z.string().trim().max(120, "Origin must be 120 characters or fewer"),
  leadTime: z.string().trim().max(120, "Lead time must be 120 characters or fewer"),
  images: z
    .array(
      z.object({
        url: z
          .string()
          .trim()
          .url("Must be a valid URL")
          .refine(
            (val) => val.startsWith("http://") || val.startsWith("https://"),
            "Image URL must start with http:// or https://"
          ),
      })
    )
    .max(20, "A maximum of 20 images is allowed"),
  specs: z.array(
    z.object({
      key: z.string().trim().min(1, "Specification key is required"),
      value: z.string().trim(),
    })
  ),
});

type EditProductFormValues = z.infer<typeof editProductFormSchema>;

function toFormValues(product: AdminProductDTO): EditProductFormValues {
  return {
    name: product.name,
    slug: product.slug,
    subtitle: product.subtitle ?? "",
    description: product.description ?? "",
    category: product.category?.id ?? "",
    subCategorySlug: product.subCategorySlug ?? "",
    materialsText: (product.materials ?? []).join(", "),
    dimensions: product.dimensions ?? "",
    careInstructions: product.careInstructions ?? "",
    origin: product.origin ?? "",
    leadTime: product.leadTime ?? "",
    images: (product.images ?? []).map((url) => ({ url })),
    specs: Object.entries(product.specs ?? {}).map(([key, value]) => ({
      key,
      value,
    })),
  };
}

function parseMaterials(text: string): string[] {
  return text
    .split(",")
    .map((m) => m.trim())
    .filter((m) => m.length > 0);
}

function specsArrayToRecord(
  rows: Array<{ key: string; value: string }>
): Record<string, string> {
  const out: Record<string, string> = {};
  for (const row of rows) {
    const k = row.key.trim();
    if (k) out[k] = row.value.trim();
  }
  return out;
}

export function AdminProductEditClient({ productId }: { productId: string }) {
  const router = useRouter();
  const isValidId = isBackendObjectId(productId);

  const [product, setProduct] = useState<AdminProductDTO | null>(null);
  const [categories, setCategories] = useState<AdminCategoryDTO[]>([]);
  const [loading, setLoading] = useState(isValidId);
  const [notFound, setNotFound] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(
    isValidId ? null : "Invalid product ID format."
  );

  const [saveFeedback, setSaveFeedback] = useState<{
    type: "success" | "error";
    message: string;
  } | null>(null);

  const abortControllerRef = useRef<AbortController | null>(null);

  const {
    register,
    control,
    handleSubmit,
    reset,
    formState: { errors, isDirty, isSubmitting },
  } = useForm<EditProductFormValues>({
    resolver: zodResolver(editProductFormSchema),
    defaultValues: {
      name: "",
      slug: "",
      subtitle: "",
      description: "",
      category: "",
      subCategorySlug: "",
      materialsText: "",
      dimensions: "",
      careInstructions: "",
      origin: "",
      leadTime: "",
      images: [],
      specs: [],
    },
  });

  const {
    fields: imageFields,
    append: appendImage,
    remove: removeImage,
  } = useFieldArray({ control, name: "images" });

  const {
    fields: specFields,
    append: appendSpec,
    remove: removeSpec,
  } = useFieldArray({ control, name: "specs" });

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
      reset(toFormValues(prodRes.product));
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
  }, [isValidId, productId, reset]);

  useEffect(() => {
    if (!isValidId) return;

    async function init() {
      await loadData();
    }

    void init();
    return () => {
      abortControllerRef.current?.abort();
    };
  }, [isValidId, loadData]);

  useEffect(() => {
    if (!isDirty) return;

    const handleBeforeUnload = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      e.returnValue = "";
    };
    window.addEventListener("beforeunload", handleBeforeUnload);
    return () => window.removeEventListener("beforeunload", handleBeforeUnload);
  }, [isDirty]);

  const handleCancel = () => {
    if (
      isDirty &&
      !window.confirm("You have unsaved changes. Discard them and leave?")
    ) {
      return;
    }
    router.push(`/admin/products/${encodeURIComponent(productId)}`);
  };

  const handleRetryLoad = () => {
    setLoading(true);
    setLoadError(null);
    void loadData();
  };

  const onSubmit = async (values: EditProductFormValues) => {
    if (!product) return;
    setSaveFeedback(null);

    const payload: AdminUpdateProductInfoRequest = {};

    if (values.name !== product.name) payload.name = values.name;
    if (values.slug !== product.slug) payload.slug = values.slug;
    if (values.subtitle !== (product.subtitle ?? "")) {
      payload.subtitle = values.subtitle;
    }
    if (values.description !== (product.description ?? "")) {
      payload.description = values.description;
    }
    if (values.category !== (product.category?.id ?? "")) {
      payload.category = values.category;
    }
    if (
      values.subCategorySlug !== (product.subCategorySlug ?? "") &&
      values.subCategorySlug !== ""
    ) {
      payload.subCategorySlug = values.subCategorySlug;
    }

    const nextMaterials = parseMaterials(values.materialsText);
    if (nextMaterials.length > 20) {
      setSaveFeedback({
        type: "error",
        message: "A maximum of 20 materials is allowed.",
      });
      return;
    }
    if (nextMaterials.some((m) => m.length > 80)) {
      setSaveFeedback({
        type: "error",
        message: "Each material must be 80 characters or fewer.",
      });
      return;
    }
    if (JSON.stringify(nextMaterials) !== JSON.stringify(product.materials ?? [])) {
      payload.materials = nextMaterials;
    }

    if (values.dimensions !== (product.dimensions ?? "")) {
      payload.dimensions = values.dimensions;
    }
    if (values.careInstructions !== (product.careInstructions ?? "")) {
      payload.careInstructions = values.careInstructions;
    }
    if (values.origin !== (product.origin ?? "")) {
      payload.origin = values.origin;
    }
    if (values.leadTime !== (product.leadTime ?? "")) {
      payload.leadTime = values.leadTime;
    }

    const nextImages = values.images.map((i) => i.url);
    if (JSON.stringify(nextImages) !== JSON.stringify(product.images ?? [])) {
      if (nextImages.length === 0) {
        setSaveFeedback({
          type: "error",
          message: "At least 1 product image URL is required when updating images.",
        });
        return;
      }
      payload.images = nextImages;
    }

    const nextSpecs = specsArrayToRecord(values.specs);
    if (JSON.stringify(nextSpecs) !== JSON.stringify(product.specs ?? {})) {
      payload.specs = nextSpecs;
    }

    if (Object.keys(payload).length === 0) {
      setSaveFeedback({
        type: "error",
        message: "No changes detected to save.",
      });
      return;
    }

    try {
      await updateAdminProduct(product.id, payload);
      const refreshed = await getAdminProduct(product.id);
      setProduct(refreshed.product);
      reset(toFormValues(refreshed.product));
      setSaveFeedback({
        type: "success",
        message: "Product information updated successfully.",
      });
    } catch (err) {
      setSaveFeedback({
        type: "error",
        message:
          err instanceof ApiClientError
            ? err.message
            : "Unable to save product changes. Please retry.",
      });
    }
  };

  if (loading && !product) {
    return (
      <div className="space-y-6 animate-pulse max-w-4xl" aria-busy="true">
        <div className="h-8 w-64 bg-surface-subtle rounded" />
        <div className="h-96 bg-surface-subtle rounded-[var(--radius-card)]" />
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
          {loadError || "The requested product could not be found."}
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
        <div className="flex flex-wrap gap-3">
          <Button
            type="button"
            variant="primary"
            size="md"
            onClick={handleRetryLoad}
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

  return (
    <div className="space-y-6 max-w-4xl">
      <div>
        <button
          type="button"
          onClick={handleCancel}
          className="inline-flex items-center gap-1.5 text-xs uppercase tracking-widest text-secondary hover:text-primary mb-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
        >
          <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
          Back to Product Details
        </button>
        <h2 className="font-heading text-2xl sm:text-3xl text-primary">
          Edit Product Information
        </h2>
        <p className="mt-1 text-xs text-text-muted">
          Editing basic product details for <strong>{product.name}</strong>. Variant pricing, inventory, and publication controls are managed separately.
        </p>
      </div>

      {saveFeedback && (
        <div
          role="alert"
          className={
            saveFeedback.type === "success"
              ? "flex flex-wrap items-center justify-between gap-3 p-4 text-sm text-success bg-success/10 border border-success/25 rounded-[var(--radius-input)]"
              : "flex items-start gap-2.5 p-4 text-sm text-error bg-error/5 border border-error/25 rounded-[var(--radius-input)]"
          }
        >
          <div className="flex items-center gap-2">
            {saveFeedback.type === "success" ? (
              <CheckCircle2 className="w-4 h-4 shrink-0" aria-hidden="true" />
            ) : (
              <AlertCircle className="w-4 h-4 shrink-0" aria-hidden="true" />
            )}
            <span>{saveFeedback.message}</span>
          </div>
          {saveFeedback.type === "success" && (
            <Link
              href={`/admin/products/${encodeURIComponent(product.id)}`}
              className="text-xs uppercase tracking-widest font-medium underline underline-offset-4"
            >
              View Product Details
            </Link>
          )}
        </div>
      )}

      <form
        onSubmit={handleSubmit(onSubmit)}
        noValidate
        className="bg-surface border border-border rounded-[var(--radius-card)] shadow-[var(--shadow-subtle)] p-6 sm:p-8 space-y-6"
      >
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          <div>
            <label
              htmlFor="edit-prod-name"
              className="block text-[11px] uppercase tracking-widest text-text-muted font-medium mb-1.5"
            >
              Product Name *
            </label>
            <input
              id="edit-prod-name"
              type="text"
              {...register("name")}
              className="w-full h-10 px-3 bg-surface border border-border rounded-[var(--radius-input)] text-sm text-text-main focus:outline-none focus:border-primary focus:ring-2 focus:ring-accent/40"
            />
            {errors.name && (
              <p className="mt-1 text-xs text-error">{errors.name.message}</p>
            )}
          </div>

          <div>
            <label
              htmlFor="edit-prod-slug"
              className="block text-[11px] uppercase tracking-widest text-text-muted font-medium mb-1.5"
            >
              Slug *
            </label>
            <input
              id="edit-prod-slug"
              type="text"
              {...register("slug")}
              className="w-full h-10 px-3 bg-surface border border-border rounded-[var(--radius-input)] text-sm font-mono text-text-main focus:outline-none focus:border-primary focus:ring-2 focus:ring-accent/40"
            />
            {errors.slug && (
              <p className="mt-1 text-xs text-error">{errors.slug.message}</p>
            )}
          </div>

          <div>
            <label
              htmlFor="edit-prod-category"
              className="block text-[11px] uppercase tracking-widest text-text-muted font-medium mb-1.5"
            >
              Category *
            </label>
            <select
              id="edit-prod-category"
              {...register("category")}
              className="w-full h-10 px-3 bg-surface border border-border rounded-[var(--radius-input)] text-sm text-text-main focus:outline-none focus:border-primary focus:ring-2 focus:ring-accent/40"
            >
              <option value="">Select category…</option>
              {categories.map((cat) => (
                <option key={cat.id} value={cat.id}>
                  {cat.name}
                </option>
              ))}
            </select>
            {errors.category && (
              <p className="mt-1 text-xs text-error">{errors.category.message}</p>
            )}
          </div>

          <div>
            <label
              htmlFor="edit-prod-subcat"
              className="block text-[11px] uppercase tracking-widest text-text-muted font-medium mb-1.5"
            >
              Subcategory Slug (Optional)
            </label>
            <input
              id="edit-prod-subcat"
              type="text"
              {...register("subCategorySlug")}
              placeholder="e.g., dining-chairs"
              className="w-full h-10 px-3 bg-surface border border-border rounded-[var(--radius-input)] text-sm font-mono text-text-main focus:outline-none focus:border-primary focus:ring-2 focus:ring-accent/40"
            />
            {errors.subCategorySlug && (
              <p className="mt-1 text-xs text-error">
                {errors.subCategorySlug.message}
              </p>
            )}
          </div>
        </div>

        <div>
          <label
            htmlFor="edit-prod-subtitle"
            className="block text-[11px] uppercase tracking-widest text-text-muted font-medium mb-1.5"
          >
            Subtitle
          </label>
          <input
            id="edit-prod-subtitle"
            type="text"
            {...register("subtitle")}
            className="w-full h-10 px-3 bg-surface border border-border rounded-[var(--radius-input)] text-sm text-text-main focus:outline-none focus:border-primary focus:ring-2 focus:ring-accent/40"
          />
          {errors.subtitle && (
            <p className="mt-1 text-xs text-error">{errors.subtitle.message}</p>
          )}
        </div>

        <div>
          <label
            htmlFor="edit-prod-desc"
            className="block text-[11px] uppercase tracking-widest text-text-muted font-medium mb-1.5"
          >
            Description
          </label>
          <textarea
            id="edit-prod-desc"
            rows={4}
            {...register("description")}
            className="w-full p-3 bg-surface border border-border rounded-[var(--radius-input)] text-sm text-text-main focus:outline-none focus:border-primary focus:ring-2 focus:ring-accent/40"
          />
          {errors.description && (
            <p className="mt-1 text-xs text-error">{errors.description.message}</p>
          )}
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          <div>
            <label
              htmlFor="edit-prod-materials"
              className="block text-[11px] uppercase tracking-widest text-text-muted font-medium mb-1.5"
            >
              Materials (Comma-separated)
            </label>
            <input
              id="edit-prod-materials"
              type="text"
              {...register("materialsText")}
              placeholder="Solid White Oak, Bouclé"
              className="w-full h-10 px-3 bg-surface border border-border rounded-[var(--radius-input)] text-sm text-text-main focus:outline-none focus:border-primary focus:ring-2 focus:ring-accent/40"
            />
          </div>

          <div>
            <label
              htmlFor="edit-prod-dimensions"
              className="block text-[11px] uppercase tracking-widest text-text-muted font-medium mb-1.5"
            >
              Dimensions
            </label>
            <input
              id="edit-prod-dimensions"
              type="text"
              {...register("dimensions")}
              placeholder="W 62 × D 58 × H 78 cm"
              className="w-full h-10 px-3 bg-surface border border-border rounded-[var(--radius-input)] text-sm text-text-main focus:outline-none focus:border-primary focus:ring-2 focus:ring-accent/40"
            />
            {errors.dimensions && (
              <p className="mt-1 text-xs text-error">{errors.dimensions.message}</p>
            )}
          </div>

          <div>
            <label
              htmlFor="edit-prod-origin"
              className="block text-[11px] uppercase tracking-widest text-text-muted font-medium mb-1.5"
            >
              Origin
            </label>
            <input
              id="edit-prod-origin"
              type="text"
              {...register("origin")}
              className="w-full h-10 px-3 bg-surface border border-border rounded-[var(--radius-input)] text-sm text-text-main focus:outline-none focus:border-primary focus:ring-2 focus:ring-accent/40"
            />
            {errors.origin && (
              <p className="mt-1 text-xs text-error">{errors.origin.message}</p>
            )}
          </div>

          <div>
            <label
              htmlFor="edit-prod-leadtime"
              className="block text-[11px] uppercase tracking-widest text-text-muted font-medium mb-1.5"
            >
              Lead Time
            </label>
            <input
              id="edit-prod-leadtime"
              type="text"
              {...register("leadTime")}
              className="w-full h-10 px-3 bg-surface border border-border rounded-[var(--radius-input)] text-sm text-text-main focus:outline-none focus:border-primary focus:ring-2 focus:ring-accent/40"
            />
            {errors.leadTime && (
              <p className="mt-1 text-xs text-error">{errors.leadTime.message}</p>
            )}
          </div>
        </div>

        <div>
          <label
            htmlFor="edit-prod-care"
            className="block text-[11px] uppercase tracking-widest text-text-muted font-medium mb-1.5"
          >
            Care Instructions
          </label>
          <textarea
            id="edit-prod-care"
            rows={3}
            {...register("careInstructions")}
            className="w-full p-3 bg-surface border border-border rounded-[var(--radius-input)] text-sm text-text-main focus:outline-none focus:border-primary focus:ring-2 focus:ring-accent/40"
          />
          {errors.careInstructions && (
            <p className="mt-1 text-xs text-error">
              {errors.careInstructions.message}
            </p>
          )}
        </div>

        {/* Images */}
        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <span className="text-[11px] uppercase tracking-widest text-text-muted font-medium">
              Product Image URLs
            </span>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => appendImage({ url: "" })}
              disabled={imageFields.length >= 20}
              leftIcon={<Plus className="w-3.5 h-3.5" aria-hidden="true" />}
            >
              Add Image
            </Button>
          </div>
          {imageFields.map((field, index) => (
            <div key={field.id} className="flex items-start gap-2">
              <div className="flex-1">
                <input
                  type="url"
                  aria-label={`Product image URL ${index + 1}`}
                  {...register(`images.${index}.url`)}
                  placeholder="https://..."
                  className="w-full h-10 px-3 bg-surface border border-border rounded-[var(--radius-input)] text-sm text-text-main focus:outline-none focus:border-primary focus:ring-2 focus:ring-accent/40"
                />
                {errors.images?.[index]?.url && (
                  <p className="mt-1 text-xs text-error">
                    {errors.images[index]?.url?.message}
                  </p>
                )}
              </div>
              <button
                type="button"
                onClick={() => removeImage(index)}
                aria-label={`Remove image ${index + 1}`}
                className="h-10 px-3 border border-border rounded-[var(--radius-input)] text-text-muted hover:text-error hover:border-error/40"
              >
                <Trash2 className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>
          ))}
        </div>

        {/* Specifications */}
        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <span className="text-[11px] uppercase tracking-widest text-text-muted font-medium">
              Specifications
            </span>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => appendSpec({ key: "", value: "" })}
              leftIcon={<Plus className="w-3.5 h-3.5" aria-hidden="true" />}
            >
              Add Specification
            </Button>
          </div>
          {specFields.map((field, index) => (
            <div key={field.id} className="flex flex-col sm:flex-row gap-2">
              <div className="flex-1">
                <input
                  type="text"
                  aria-label={`Specification key ${index + 1}`}
                  {...register(`specs.${index}.key`)}
                  placeholder="Key (e.g., Weight)"
                  className="w-full h-10 px-3 bg-surface border border-border rounded-[var(--radius-input)] text-sm text-text-main focus:outline-none focus:border-primary focus:ring-2 focus:ring-accent/40"
                />
                {errors.specs?.[index]?.key && (
                  <p className="mt-1 text-xs text-error">
                    {errors.specs[index]?.key?.message}
                  </p>
                )}
              </div>
              <div className="flex-1">
                <input
                  type="text"
                  aria-label={`Specification value ${index + 1}`}
                  {...register(`specs.${index}.value`)}
                  placeholder="Value (e.g., 14 kg)"
                  className="w-full h-10 px-3 bg-surface border border-border rounded-[var(--radius-input)] text-sm text-text-main focus:outline-none focus:border-primary focus:ring-2 focus:ring-accent/40"
                />
              </div>
              <button
                type="button"
                onClick={() => removeSpec(index)}
                aria-label={`Remove specification ${index + 1}`}
                className="h-10 px-3 border border-border rounded-[var(--radius-input)] text-text-muted hover:text-error hover:border-error/40 self-start"
              >
                <Trash2 className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>
          ))}
        </div>

        <div className="pt-4 border-t border-border-subtle flex flex-wrap items-center justify-end gap-3">
          <Button
            type="button"
            variant="outline"
            size="md"
            onClick={handleCancel}
            disabled={isSubmitting}
          >
            Cancel
          </Button>
          <Button
            type="submit"
            variant="primary"
            size="md"
            isLoading={isSubmitting}
            leftIcon={<Save className="w-4 h-4" aria-hidden="true" />}
          >
            Save Changes
          </Button>
        </div>
      </form>
    </div>
  );
}
