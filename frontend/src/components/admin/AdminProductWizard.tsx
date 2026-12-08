"use client";

import { useCallback, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { z } from "zod";
import { useFieldArray, useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import {
  AlertCircle,
  ArrowDown,
  ArrowLeft,
  ArrowUp,
  CheckCircle2,
  Eye,
  ImagePlus,
  Layers,
  Loader2,
  Plus,
  Save,
  Search,
  Sparkles,
  Star,
  Trash2,
  Upload,
} from "lucide-react";
import { Button } from "@/components/ui/Button";
import { cn } from "@/lib/utils";
import { ApiClientError } from "@/lib/api";
import {
  createAdminProduct,
  updateAdminProduct,
  uploadAdminProductImage,
  type AdminCategoryDTO,
  type AdminProductDTO,
} from "@/lib/admin-api";

type SectionKey =
  | "basic"
  | "images"
  | "variants"
  | "specs"
  | "seo"
  | "review";

const SECTIONS: Array<{ key: SectionKey; label: string; short: string }> = [
  { key: "basic", label: "A. Basic Info", short: "Basic" },
  { key: "images", label: "B. Images", short: "Images" },
  { key: "variants", label: "C. Variants & Pricing", short: "Variants" },
  { key: "specs", label: "D. Specifications", short: "Specs" },
  { key: "seo", label: "E. SEO", short: "SEO" },
  { key: "review", label: "F. Review & Publish", short: "Review" },
];

const variantSchema = z
  .object({
    variantId: z
      .string()
      .trim()
      .min(1, "Variant ID is required.")
      .max(60)
      .regex(/^[a-z0-9-]+$/, "Use lowercase letters, numbers, and hyphens."),
    sku: z
      .string()
      .trim()
      .min(2, "SKU is required.")
      .max(60)
      .regex(/^[A-Za-z0-9-]+$/, "Use letters, numbers, and hyphens."),
    name: z.string().trim().min(1, "Variant name is required.").max(80),
    colorName: z.string().trim().max(80).optional(),
    hex: z
      .string()
      .trim()
      .regex(/^#[0-9A-Fa-f]{6}$/, "Valid 6-digit hex required (e.g. #8B6F4E)."),
    image: z.string().trim().optional(),
    priceRupees: z.string().trim(),
    originalPriceRupees: z.string().trim(),
    isPriceApproved: z.boolean(),
    stockQuantity: z
      .string()
      .trim()
      .refine((v) => /^\d+$/.test(v), "Stock must be a whole number >= 0."),
    isActive: z.boolean(),
  })
  .superRefine((v, ctx) => {
    const priceNum = v.priceRupees === "" ? null : Number(v.priceRupees);
    const origNum =
      v.originalPriceRupees === "" ? null : Number(v.originalPriceRupees);

    if (priceNum !== null && (!Number.isFinite(priceNum) || priceNum <= 0)) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["priceRupees"],
        message: "Price in INR must be greater than 0.",
      });
    }

    if (v.isPriceApproved && (priceNum === null || priceNum <= 0)) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["priceRupees"],
        message: "Approved variants require a valid INR price > 0.",
      });
    }

    if (origNum !== null) {
      if (!Number.isFinite(origNum) || origNum <= 0) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ["originalPriceRupees"],
          message: "Original price must be > 0.",
        });
      } else if (priceNum !== null && origNum <= priceNum) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ["originalPriceRupees"],
          message: "Original price must exceed selling price.",
        });
      }
    }
  });

const wizardSchema = z
  .object({
    name: z.string().trim().min(2, "Product name is required.").max(140),
    slug: z
      .string()
      .trim()
      .min(2, "Slug is required.")
      .max(160)
      .regex(
        /^[a-z0-9]+(?:-[a-z0-9]+)*$/,
        "Slug must be lowercase alphanumeric with hyphens."
      ),
    subtitle: z.string().trim().max(240),
    description: z
      .string()
      .trim()
      .min(10, "Description must be at least 10 characters.")
      .max(4000),
    category: z.string().trim().min(1, "Category is required."),
    subCategorySlug: z.string().trim().max(80),
    images: z
      .array(
        z.object({
          url: z.string().trim().min(1, "Image URL is required."),
        })
      )
      .min(1, "At least one product image is required.")
      .max(12),
    materialsText: z.string().trim().max(500),
    dimensions: z.string().trim().max(240),
    weight: z.string().trim().max(120),
    origin: z.string().trim().max(120),
    leadTime: z.string().trim().max(120),
    careInstructions: z.string().trim().max(1000),
    specs: z.array(
      z.object({
        key: z.string().trim().max(60),
        value: z.string().trim().max(240),
      })
    ),
    seoMetaTitle: z.string().trim().max(160),
    seoMetaDescription: z.string().trim().max(320),
    seoOgImage: z.string().trim().max(500),
    isNewArrival: z.boolean(),
    isBestseller: z.boolean(),
    isPublished: z.boolean(),
    isActive: z.boolean(),
    variants: z.array(variantSchema).min(1, "At least one variant is required."),
  })
  .superRefine((data, ctx) => {
    const seenSkus = new Set<string>();
    const seenIds = new Set<string>();
    data.variants.forEach((v, idx) => {
      const skuKey = v.sku.trim().toUpperCase();
      if (seenSkus.has(skuKey)) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ["variants", idx, "sku"],
          message: `Duplicate SKU "${skuKey}" in variants.`,
        });
      }
      seenSkus.add(skuKey);

      const idKey = v.variantId.trim().toLowerCase();
      if (seenIds.has(idKey)) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ["variants", idx, "variantId"],
          message: `Duplicate variant ID "${idKey}".`,
        });
      }
      seenIds.add(idKey);
    });
  });

type WizardFormValues = z.infer<typeof wizardSchema>;

function slugify(value: string): string {
  return value
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 140);
}

function paiseToRupeesInput(paise: number | null | undefined): string {
  if (paise === null || paise === undefined) return "";
  return String(paise / 100);
}

function rupeesInputToPaise(input: string): number | null {
  const trimmed = input.trim();
  if (!trimmed) return null;
  const num = Number(trimmed);
  if (!Number.isFinite(num) || num <= 0) return null;
  return Math.round(num * 100);
}

function buildDefaultValues(product?: AdminProductDTO | null): WizardFormValues {
  if (!product) {
    return {
      name: "",
      slug: "",
      subtitle: "",
      description: "",
      category: "",
      subCategorySlug: "",
      images: [],
      materialsText: "",
      dimensions: "",
      weight: "",
      origin: "Jodhpur, Rajasthan",
      leadTime: "2–3 weeks",
      careInstructions: "",
      specs: [{ key: "Finish", value: "" }],
      seoMetaTitle: "",
      seoMetaDescription: "",
      seoOgImage: "",
      isNewArrival: false,
      isBestseller: false,
      isPublished: false,
      isActive: true,
      variants: [
        {
          variantId: "natural-oak",
          sku: "",
          name: "Natural Oak",
          colorName: "Natural Oak",
          hex: "#B08D57",
          image: "",
          priceRupees: "",
          originalPriceRupees: "",
          isPriceApproved: false,
          stockQuantity: "10",
          isActive: true,
        },
      ],
    };
  }

  return {
    name: product.name ?? "",
    slug: product.slug ?? "",
    subtitle: product.subtitle ?? "",
    description: product.description ?? "",
    category: product.category?.id ?? "",
    subCategorySlug: product.subCategorySlug ?? "",
    images: (product.images ?? []).map((url) => ({ url })),
    materialsText: (product.materials ?? []).join(", "),
    dimensions: product.dimensions ?? "",
    weight: product.weight ?? "",
    origin: product.origin ?? "",
    leadTime: product.leadTime ?? "",
    careInstructions: product.careInstructions ?? "",
    specs: Object.entries(product.specs ?? {}).map(([key, value]) => ({
      key,
      value,
    })),
    seoMetaTitle: product.seo?.metaTitle ?? "",
    seoMetaDescription: product.seo?.metaDescription ?? "",
    seoOgImage: product.seo?.ogImage ?? "",
    isNewArrival: Boolean(product.isNewArrival),
    isBestseller: Boolean(product.isBestseller),
    isPublished: Boolean(product.isPublished),
    isActive: product.isActive !== undefined ? Boolean(product.isActive) : true,
    variants:
      product.variants && product.variants.length > 0
        ? product.variants.map((v) => ({
            variantId: v.variantId,
            sku: v.sku,
            name: v.name,
            colorName: v.colorName ?? v.name,
            hex: v.hex || "#8B6F4E",
            image: v.image ?? "",
            priceRupees: paiseToRupeesInput(v.pricePaise),
            originalPriceRupees: paiseToRupeesInput(v.originalPricePaise),
            isPriceApproved: Boolean(v.isPriceApproved),
            stockQuantity: String(v.stockQuantity ?? 0),
            isActive: v.isActive !== undefined ? Boolean(v.isActive) : true,
          }))
        : [
            {
              variantId: "default-variant",
              sku: "",
              name: "Standard",
              colorName: "Standard",
              hex: "#8B6F4E",
              image: "",
              priceRupees: "",
              originalPriceRupees: "",
              isPriceApproved: false,
              stockQuantity: "0",
              isActive: true,
            },
          ],
  };
}

interface AdminProductWizardProps {
  mode: "create" | "edit";
  categories: AdminCategoryDTO[];
  initialProduct?: AdminProductDTO | null;
}

export function AdminProductWizard({
  mode,
  categories,
  initialProduct,
}: AdminProductWizardProps) {
  const router = useRouter();
  const [activeSection, setActiveSection] = useState<SectionKey>("basic");
  const [slugTouched, setSlugTouched] = useState(mode === "edit");
  const [newImageUrl, setNewImageUrl] = useState("");
  const [uploadingImage, setUploadingImage] = useState(false);
  const [imageUploadError, setImageUploadError] = useState<string | null>(null);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [submitSuccess, setSubmitSuccess] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const defaultValues = useMemo(
    () => buildDefaultValues(initialProduct),
    [initialProduct]
  );

  const {
    register,
    control,
    handleSubmit,
    watch,
    setValue,
    getValues,
    formState: { errors, isSubmitting },
  } = useForm<WizardFormValues>({
    resolver: zodResolver(wizardSchema),
    defaultValues,
  });

  const {
    fields: imageFields,
    append: appendImage,
    remove: removeImage,
    move: moveImage,
  } = useFieldArray({ control, name: "images" });

  const {
    fields: variantFields,
    append: appendVariant,
    remove: removeVariant,
  } = useFieldArray({ control, name: "variants" });

  const {
    fields: specFields,
    append: appendSpec,
    remove: removeSpec,
  } = useFieldArray({ control, name: "specs" });

  const watched = watch();

  const handleNameChange = useCallback(
    (nextName: string) => {
      setValue("name", nextName, { shouldDirty: true, shouldValidate: true });
      if (!slugTouched && mode === "create") {
        setValue("slug", slugify(nextName), {
          shouldDirty: true,
          shouldValidate: false,
        });
      }
    },
    [mode, setValue, slugTouched]
  );

  const handleUploadFiles = async (files: FileList | null) => {
    if (!files || files.length === 0) return;
    setImageUploadError(null);
    setUploadingImage(true);
    try {
      for (const file of Array.from(files)) {
        const res = await uploadAdminProductImage(file);
        appendImage({ url: res.url });
      }
    } catch (err) {
      setImageUploadError(
        err instanceof ApiClientError
          ? err.message
          : "Image upload failed. Check format (JPG/PNG/WebP) and size (<= 5 MB)."
      );
    } finally {
      setUploadingImage(false);
      if (fileInputRef.current) {
        fileInputRef.current.value = "";
      }
    }
  };

  const handleAddImageUrl = () => {
    const trimmed = newImageUrl.trim();
    if (!trimmed) return;
    setImageUploadError(null);
    appendImage({ url: trimmed });
    setNewImageUrl("");
  };

  const handleAddVariant = () => {
    const index = variantFields.length + 1;
    appendVariant({
      variantId: `variant-${index}`,
      sku: "",
      name: `Finish ${index}`,
      colorName: `Finish ${index}`,
      hex: "#8B6F4E",
      image: "",
      priceRupees: "",
      originalPriceRupees: "",
      isPriceApproved: false,
      stockQuantity: "0",
      isActive: true,
    });
  };

  const submitWithPublishState = (publishOverride?: boolean) =>
    handleSubmit(
      async (values) => {
        setSubmitError(null);
        setSubmitSuccess(null);

        const specsRecord: Record<string, string> = {};
        for (const row of values.specs) {
          const k = row.key.trim();
          if (k) specsRecord[k] = row.value.trim();
        }

        const materials = values.materialsText
          .split(",")
          .map((m) => m.trim())
          .filter(Boolean);

        const seoPayload =
          values.seoMetaTitle || values.seoMetaDescription || values.seoOgImage
            ? {
                ...(values.seoMetaTitle ? { metaTitle: values.seoMetaTitle } : {}),
                ...(values.seoMetaDescription
                  ? { metaDescription: values.seoMetaDescription }
                  : {}),
                ...(values.seoOgImage ? { ogImage: values.seoOgImage } : {}),
              }
            : undefined;

        const isPublished =
          publishOverride !== undefined ? publishOverride : values.isPublished;

        const variantsPayload = values.variants.map((v) => ({
          variantId: v.variantId.trim(),
          sku: v.sku.trim().toUpperCase(),
          name: v.name.trim(),
          ...(v.colorName?.trim() ? { colorName: v.colorName.trim() } : {}),
          hex: v.hex.trim(),
          ...(v.image?.trim() ? { image: v.image.trim() } : {}),
          pricePaise: rupeesInputToPaise(v.priceRupees),
          originalPricePaise: rupeesInputToPaise(v.originalPriceRupees),
          isPriceApproved: v.isPriceApproved,
          stockQuantity: Number.parseInt(v.stockQuantity, 10) || 0,
          isActive: v.isActive,
        }));

        try {
          if (mode === "create") {
            const created = await createAdminProduct({
              name: values.name.trim(),
              slug: values.slug.trim(),
              subtitle: values.subtitle.trim(),
              description: values.description.trim(),
              category: values.category,
              ...(values.subCategorySlug.trim()
                ? { subCategorySlug: values.subCategorySlug.trim() }
                : {}),
              images: values.images.map((i) => i.url.trim()),
              materials,
              dimensions: values.dimensions.trim(),
              ...(values.weight.trim() ? { weight: values.weight.trim() } : {}),
              specs: specsRecord,
              ...(seoPayload ? { seo: seoPayload } : {}),
              careInstructions: values.careInstructions.trim(),
              origin: values.origin.trim(),
              leadTime: values.leadTime.trim(),
              isNewArrival: values.isNewArrival,
              isBestseller: values.isBestseller,
              isPublished,
              isActive: values.isActive,
              variants: variantsPayload,
            });
            setSubmitSuccess(
              isPublished
                ? "Product published successfully."
                : "Product saved as draft."
            );
            router.push(`/admin/products/${encodeURIComponent(created.product.id)}`);
          } else if (initialProduct) {
            const updated = await updateAdminProduct(initialProduct.id, {
              name: values.name.trim(),
              slug: values.slug.trim(),
              subtitle: values.subtitle.trim(),
              description: values.description.trim(),
              category: values.category,
              ...(values.subCategorySlug.trim()
                ? { subCategorySlug: values.subCategorySlug.trim() }
                : {}),
              images: values.images.map((i) => i.url.trim()),
              materials,
              dimensions: values.dimensions.trim(),
              ...(values.weight.trim() ? { weight: values.weight.trim() } : {}),
              specs: specsRecord,
              ...(seoPayload ? { seo: seoPayload } : {}),
              careInstructions: values.careInstructions.trim(),
              origin: values.origin.trim(),
              leadTime: values.leadTime.trim(),
              isNewArrival: values.isNewArrival,
              isBestseller: values.isBestseller,
              isPublished,
              isActive: values.isActive,
              variants: variantsPayload,
            });
            setSubmitSuccess("Product changes saved.");
            router.push(`/admin/products/${encodeURIComponent(updated.product.id)}`);
          }
        } catch (err) {
          setSubmitError(
            err instanceof ApiClientError
              ? err.message
              : "Failed to save product. Please review your fields and try again."
          );
        }
      },
      (fieldErrors) => {
        if (
          fieldErrors.name ||
          fieldErrors.slug ||
          fieldErrors.description ||
          fieldErrors.category
        ) {
          setActiveSection("basic");
        } else if (fieldErrors.images) {
          setActiveSection("images");
        } else if (fieldErrors.variants) {
          setActiveSection("variants");
        } else if (fieldErrors.seoMetaTitle || fieldErrors.seoMetaDescription) {
          setActiveSection("seo");
        }
        setSubmitError(
          "Please resolve the highlighted validation errors before saving."
        );
      }
    );

  const selectedCategoryName =
    categories.find((c) => c.id === watched.category)?.name ?? "—";
  const currentSectionIndex = SECTIONS.findIndex((s) => s.key === activeSection);
  const goNext = () => {
    if (currentSectionIndex < SECTIONS.length - 1) {
      setActiveSection(SECTIONS[currentSectionIndex + 1].key);
    }
  };
  const goPrev = () => {
    if (currentSectionIndex > 0) {
      setActiveSection(SECTIONS[currentSectionIndex - 1].key);
    }
  };

  return (
    <form className="space-y-6" onSubmit={submitWithPublishState()} noValidate>
      {/* Top Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <Link
            href={
              mode === "edit" && initialProduct
                ? `/admin/products/${encodeURIComponent(initialProduct.id)}`
                : "/admin/products"
            }
            className="inline-flex items-center gap-1.5 text-xs uppercase tracking-widest text-secondary hover:text-primary mb-2"
          >
            <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
            {mode === "edit" ? "Back to Product" : "Back to Products"}
          </Link>
          <p className="text-[11px] uppercase tracking-[0.22em] text-secondary font-medium">
            {mode === "create" ? "Catalog Creation Wizard" : "Catalog Editor"}
          </p>
          <h2 className="font-heading text-2xl sm:text-3xl text-primary">
            {mode === "create"
              ? "Add New Product"
              : `Edit ${initialProduct?.name ?? "Product"}`}
          </h2>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Link
            href="/admin/products"
            className="inline-flex items-center justify-center h-9 px-4 text-xs uppercase tracking-widest font-medium border border-border rounded-[var(--radius-btn)] text-primary hover:bg-surface-subtle transition-colors"
          >
            Cancel
          </Link>
          {mode === "create" ? (
            <>
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={isSubmitting}
                onClick={submitWithPublishState(false)}
                leftIcon={<Save className="w-3.5 h-3.5" aria-hidden="true" />}
              >
                Save Draft
              </Button>
              <Button
                type="button"
                variant="primary"
                size="sm"
                disabled={isSubmitting}
                onClick={submitWithPublishState(true)}
                leftIcon={
                  isSubmitting ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />
                  ) : (
                    <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />
                  )
                }
              >
                Publish Product
              </Button>
            </>
          ) : (
            <Button
              type="submit"
              variant="primary"
              size="sm"
              disabled={isSubmitting}
              leftIcon={
                isSubmitting ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />
                ) : (
                  <Save className="w-3.5 h-3.5" aria-hidden="true" />
                )
              }
            >
              Save Changes
            </Button>
          )}
        </div>
      </div>

      {/* Feedback banners */}
      {submitError && (
        <div
          role="alert"
          className="flex items-start gap-2.5 p-4 bg-error/10 border border-error/30 rounded-[var(--radius-card)] text-sm text-error"
        >
          <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
          <span>{submitError}</span>
        </div>
      )}
      {submitSuccess && (
        <div
          role="status"
          className="flex items-start gap-2.5 p-4 bg-success/10 border border-success/30 rounded-[var(--radius-card)] text-sm text-success"
        >
          <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
          <span>{submitSuccess}</span>
        </div>
      )}

      {/* Step Navigation */}
      <nav
        aria-label="Product setup sections"
        className="bg-surface border border-border rounded-[var(--radius-card)] p-2 flex flex-wrap gap-1.5 shadow-[var(--shadow-subtle)]"
      >
        {SECTIONS.map((section) => {
          const isActive = activeSection === section.key;
          return (
            <button
              key={section.key}
              type="button"
              onClick={() => setActiveSection(section.key)}
              className={cn(
                "px-3.5 py-2 text-xs uppercase tracking-widest font-medium rounded-[var(--radius-btn)] transition-colors",
                isActive
                  ? "bg-primary text-primary-foreground"
                  : "text-text-muted hover:text-primary hover:bg-surface-subtle"
              )}
            >
              {section.label}
            </button>
          );
        })}
      </nav>

      {/* SECTION A: Basic Info */}
      {activeSection === "basic" && (
        <section className="bg-surface border border-border rounded-[var(--radius-card)] shadow-[var(--shadow-subtle)] p-6 space-y-5">
          <div>
            <h3 className="font-heading text-lg text-primary">
              Basic Product Information
            </h3>
            <p className="text-xs text-text-muted mt-0.5">
              Define the core catalog identity, category placement, and narrative description.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label
                htmlFor="wiz-name"
                className="block text-[11px] uppercase tracking-widest text-text-muted font-medium mb-1.5"
              >
                Product Name *
              </label>
              <input
                id="wiz-name"
                type="text"
                value={watched.name}
                onChange={(e) => handleNameChange(e.target.value)}
                placeholder="e.g. Aarav Solid Teak Lounge Chair"
                className="w-full h-10 px-3 bg-surface border border-border rounded-[var(--radius-input)] text-sm text-text-main focus:outline-none focus:border-primary"
              />
              {errors.name && (
                <p className="mt-1 text-xs text-error">{errors.name.message}</p>
              )}
            </div>

            <div>
              <label
                htmlFor="wiz-slug"
                className="block text-[11px] uppercase tracking-widest text-text-muted font-medium mb-1.5"
              >
                URL Slug *
              </label>
              <input
                id="wiz-slug"
                type="text"
                {...register("slug", {
                  onChange: () => setSlugTouched(true),
                })}
                placeholder="aarav-solid-teak-lounge-chair"
                className="w-full h-10 px-3 bg-surface border border-border rounded-[var(--radius-input)] text-sm font-mono text-text-main focus:outline-none focus:border-primary"
              />
              {errors.slug && (
                <p className="mt-1 text-xs text-error">{errors.slug.message}</p>
              )}
            </div>

            <div>
              <label
                htmlFor="wiz-subtitle"
                className="block text-[11px] uppercase tracking-widest text-text-muted font-medium mb-1.5"
              >
                Subtitle
              </label>
              <input
                id="wiz-subtitle"
                type="text"
                {...register("subtitle")}
                placeholder="Hand-rubbed Jodhpur teak with natural cane webbing"
                className="w-full h-10 px-3 bg-surface border border-border rounded-[var(--radius-input)] text-sm text-text-main focus:outline-none focus:border-primary"
              />
            </div>

            <div>
              <label
                htmlFor="wiz-category"
                className="block text-[11px] uppercase tracking-widest text-text-muted font-medium mb-1.5"
              >
                Category *
              </label>
              <select
                id="wiz-category"
                {...register("category")}
                className="w-full h-10 px-3 bg-surface border border-border rounded-[var(--radius-input)] text-sm text-text-main focus:outline-none focus:border-primary"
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
                htmlFor="wiz-subcategory"
                className="block text-[11px] uppercase tracking-widest text-text-muted font-medium mb-1.5"
              >
                Sub-category Slug (Optional)
              </label>
              <input
                id="wiz-subcategory"
                type="text"
                {...register("subCategorySlug")}
                placeholder="lounge-chairs"
                className="w-full h-10 px-3 bg-surface border border-border rounded-[var(--radius-input)] text-sm font-mono text-text-main focus:outline-none focus:border-primary"
              />
            </div>

            <div className="flex items-center gap-6 pt-5">
              <label className="inline-flex items-center gap-2 text-sm text-primary cursor-pointer">
                <input
                  type="checkbox"
                  {...register("isNewArrival")}
                  className="w-4 h-4 accent-primary"
                />
                New Arrival
              </label>
              <label className="inline-flex items-center gap-2 text-sm text-primary cursor-pointer">
                <input
                  type="checkbox"
                  {...register("isBestseller")}
                  className="w-4 h-4 accent-primary"
                />
                Bestseller
              </label>
            </div>
          </div>

          <div>
            <label
              htmlFor="wiz-description"
              className="block text-[11px] uppercase tracking-widest text-text-muted font-medium mb-1.5"
            >
              Description *
            </label>
            <textarea
              id="wiz-description"
              rows={4}
              {...register("description")}
              placeholder="Describe craftsmanship, joinery, ergonomics, and room placement…"
              className="w-full p-3 bg-surface border border-border rounded-[var(--radius-input)] text-sm text-text-main focus:outline-none focus:border-primary"
            />
            {errors.description && (
              <p className="mt-1 text-xs text-error">
                {errors.description.message}
              </p>
            )}
          </div>
        </section>
      )}

      {/* SECTION B: Images */}
      {activeSection === "images" && (
        <section className="bg-surface border border-border rounded-[var(--radius-card)] shadow-[var(--shadow-subtle)] p-6 space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
            <div>
              <h3 className="font-heading text-lg text-primary">
                Product Gallery
              </h3>
              <p className="text-xs text-text-muted mt-0.5">
                Upload JPG/PNG/WebP images (max 5 MB) or add hosted image URLs. The first image is the primary card photo.
              </p>
            </div>

            <div>
              <input
                ref={fileInputRef}
                type="file"
                accept="image/jpeg,image/png,image/webp"
                multiple
                className="hidden"
                onChange={(e) => void handleUploadFiles(e.target.files)}
              />
              <Button
                type="button"
                variant="primary"
                size="sm"
                disabled={uploadingImage}
                onClick={() => fileInputRef.current?.click()}
                leftIcon={
                  uploadingImage ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />
                  ) : (
                    <Upload className="w-3.5 h-3.5" aria-hidden="true" />
                  )
                }
              >
                {uploadingImage ? "Uploading…" : "Upload Images"}
              </Button>
            </div>
          </div>

          {imageUploadError && (
            <p role="alert" className="text-xs text-error">
              {imageUploadError}
            </p>
          )}

          <div className="flex flex-col sm:flex-row gap-2">
            <input
              type="url"
              value={newImageUrl}
              onChange={(e) => setNewImageUrl(e.target.value)}
              placeholder="Or paste an image URL (https://…)"
              className="flex-1 h-10 px-3 bg-surface border border-border rounded-[var(--radius-input)] text-sm text-text-main focus:outline-none focus:border-primary"
            />
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={handleAddImageUrl}
              leftIcon={<ImagePlus className="w-3.5 h-3.5" aria-hidden="true" />}
            >
              Add URL
            </Button>
          </div>

          {errors.images && (
            <p className="text-xs text-error">{errors.images.message}</p>
          )}

          {imageFields.length === 0 ? (
            <div className="border border-dashed border-border rounded-[var(--radius-card)] p-8 text-center text-sm text-text-muted">
              No product images added yet. Upload a file or paste an image URL above.
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {imageFields.map((field, index) => {
                const url = watched.images?.[index]?.url ?? field.url;
                return (
                  <div
                    key={field.id}
                    className="border border-border rounded-[var(--radius-card)] overflow-hidden bg-surface-subtle/40 flex flex-col"
                  >
                    <div className="relative aspect-[4/3] bg-surface-subtle flex items-center justify-center overflow-hidden">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={url}
                        alt={`Product preview ${index + 1}`}
                        className="w-full h-full object-cover"
                      />
                      {index === 0 && (
                        <span className="absolute top-2 left-2 inline-flex items-center gap-1 px-2 py-0.5 text-[10px] uppercase tracking-widest font-medium bg-primary text-primary-foreground rounded-[var(--radius-badge)]">
                          <Star className="w-3 h-3" aria-hidden="true" />
                          Primary
                        </span>
                      )}
                    </div>
                    <div className="p-3 space-y-2">
                      <input
                        type="text"
                        {...register(`images.${index}.url` as const)}
                        className="w-full h-8 px-2 bg-surface border border-border rounded text-xs font-mono text-text-muted"
                      />
                      <div className="flex items-center justify-between gap-1">
                        <div className="flex items-center gap-1">
                          {index > 0 && (
                            <button
                              type="button"
                              onClick={() => moveImage(index, 0)}
                              className="px-2 py-1 text-[11px] border border-border rounded hover:bg-surface text-primary"
                            >
                              Set Primary
                            </button>
                          )}
                          <button
                            type="button"
                            disabled={index === 0}
                            onClick={() => moveImage(index, index - 1)}
                            aria-label="Move image up"
                            className="p-1 border border-border rounded disabled:opacity-40 hover:bg-surface"
                          >
                            <ArrowUp className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            disabled={index === imageFields.length - 1}
                            onClick={() => moveImage(index, index + 1)}
                            aria-label="Move image down"
                            className="p-1 border border-border rounded disabled:opacity-40 hover:bg-surface"
                          >
                            <ArrowDown className="w-3.5 h-3.5" />
                          </button>
                        </div>
                        <button
                          type="button"
                          onClick={() => removeImage(index)}
                          aria-label="Remove image"
                          className="p-1 text-error hover:bg-error/10 rounded"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>
      )}

      {/* SECTION C: Variants & Pricing */}
      {activeSection === "variants" && (
        <section className="bg-surface border border-border rounded-[var(--radius-card)] shadow-[var(--shadow-subtle)] p-6 space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
            <div>
              <h3 className="font-heading text-lg text-primary">
                Variants, SKUs & INR Pricing
              </h3>
              <p className="text-xs text-text-muted mt-0.5">
                Each variant requires a unique SKU. Prices are stored in exact integer paise on save. Unapproved prices cannot be added to customer carts.
              </p>
            </div>

            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={handleAddVariant}
              leftIcon={<Plus className="w-3.5 h-3.5" aria-hidden="true" />}
            >
              Add Variant
            </Button>
          </div>

          <div className="space-y-4">
            {variantFields.map((field, idx) => {
              const vErrors = errors.variants?.[idx];
              const hexValue = watched.variants?.[idx]?.hex || "#8B6F4E";
              return (
                <div
                  key={field.id}
                  className="border border-border rounded-[var(--radius-card)] p-4 space-y-4 bg-surface-subtle/30"
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <Layers className="w-4 h-4 text-secondary" aria-hidden="true" />
                      <span className="text-xs uppercase tracking-widest font-medium text-primary">
                        Variant #{idx + 1}
                      </span>
                    </div>
                    {variantFields.length > 1 && (
                      <button
                        type="button"
                        onClick={() => removeVariant(idx)}
                        className="inline-flex items-center gap-1 text-xs text-error hover:underline"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                        Remove
                      </button>
                    )}
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                    <div>
                      <label className="block text-[11px] uppercase tracking-widest text-text-muted mb-1">
                        Variant Name *
                      </label>
                      <input
                        type="text"
                        {...register(`variants.${idx}.name` as const)}
                        placeholder="Natural Teak"
                        className="w-full h-9 px-2.5 bg-surface border border-border rounded text-sm"
                      />
                      {vErrors?.name && (
                        <p className="mt-1 text-xs text-error">{vErrors.name.message}</p>
                      )}
                    </div>

                    <div>
                      <label className="block text-[11px] uppercase tracking-widest text-text-muted mb-1">
                        Color / Finish Label
                      </label>
                      <input
                        type="text"
                        {...register(`variants.${idx}.colorName` as const)}
                        placeholder="Warm Honey Teak"
                        className="w-full h-9 px-2.5 bg-surface border border-border rounded text-sm"
                      />
                    </div>

                    <div>
                      <label className="block text-[11px] uppercase tracking-widest text-text-muted mb-1">
                        Variant ID *
                      </label>
                      <input
                        type="text"
                        {...register(`variants.${idx}.variantId` as const)}
                        placeholder="natural-teak"
                        className="w-full h-9 px-2.5 bg-surface border border-border rounded text-sm font-mono"
                      />
                      {vErrors?.variantId && (
                        <p className="mt-1 text-xs text-error">
                          {vErrors.variantId.message}
                        </p>
                      )}
                    </div>

                    <div>
                      <label className="block text-[11px] uppercase tracking-widest text-text-muted mb-1">
                        SKU *
                      </label>
                      <input
                        type="text"
                        {...register(`variants.${idx}.sku` as const)}
                        placeholder="AUR-CHR-001"
                        className="w-full h-9 px-2.5 bg-surface border border-border rounded text-sm font-mono uppercase"
                      />
                      {vErrors?.sku && (
                        <p className="mt-1 text-xs text-error">{vErrors.sku.message}</p>
                      )}
                    </div>

                    <div>
                      <label className="block text-[11px] uppercase tracking-widest text-text-muted mb-1">
                        Swatch Hex *
                      </label>
                      <div className="flex items-center gap-2">
                        <input
                          type="color"
                          value={/^#[0-9A-Fa-f]{6}$/.test(hexValue) ? hexValue : "#8B6F4E"}
                          onChange={(e) =>
                            setValue(`variants.${idx}.hex`, e.target.value, {
                              shouldDirty: true,
                            })
                          }
                          className="h-9 w-10 p-0.5 border border-border rounded bg-surface cursor-pointer"
                        />
                        <input
                          type="text"
                          {...register(`variants.${idx}.hex` as const)}
                          className="flex-1 h-9 px-2.5 bg-surface border border-border rounded text-sm font-mono"
                        />
                      </div>
                      {vErrors?.hex && (
                        <p className="mt-1 text-xs text-error">{vErrors.hex.message}</p>
                      )}
                    </div>

                    <div>
                      <label className="block text-[11px] uppercase tracking-widest text-text-muted mb-1">
                        Selling Price (INR ₹)
                      </label>
                      <input
                        type="number"
                        step="0.01"
                        min="0"
                        {...register(`variants.${idx}.priceRupees` as const)}
                        placeholder="24990"
                        className="w-full h-9 px-2.5 bg-surface border border-border rounded text-sm tabular-nums"
                      />
                      {vErrors?.priceRupees && (
                        <p className="mt-1 text-xs text-error">
                          {vErrors.priceRupees.message}
                        </p>
                      )}
                    </div>

                    <div>
                      <label className="block text-[11px] uppercase tracking-widest text-text-muted mb-1">
                        Compare-at Price (INR ₹)
                      </label>
                      <input
                        type="number"
                        step="0.01"
                        min="0"
                        {...register(`variants.${idx}.originalPriceRupees` as const)}
                        placeholder="29990"
                        className="w-full h-9 px-2.5 bg-surface border border-border rounded text-sm tabular-nums"
                      />
                      {vErrors?.originalPriceRupees && (
                        <p className="mt-1 text-xs text-error">
                          {vErrors.originalPriceRupees.message}
                        </p>
                      )}
                    </div>

                    <div>
                      <label className="block text-[11px] uppercase tracking-widest text-text-muted mb-1">
                        Stock Quantity *
                      </label>
                      <input
                        type="number"
                        min="0"
                        step="1"
                        {...register(`variants.${idx}.stockQuantity` as const)}
                        className="w-full h-9 px-2.5 bg-surface border border-border rounded text-sm tabular-nums"
                      />
                      {vErrors?.stockQuantity && (
                        <p className="mt-1 text-xs text-error">
                          {vErrors.stockQuantity.message}
                        </p>
                      )}
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-4 pt-2 border-t border-border-subtle">
                    <div className="flex flex-wrap items-center gap-6">
                      <label className="inline-flex items-center gap-2 text-xs font-medium text-primary cursor-pointer">
                        <input
                          type="checkbox"
                          {...register(`variants.${idx}.isPriceApproved` as const)}
                          className="w-4 h-4 accent-primary"
                        />
                        Price Approved for Storefront Sale
                      </label>
                      <label className="inline-flex items-center gap-2 text-xs font-medium text-primary cursor-pointer">
                        <input
                          type="checkbox"
                          {...register(`variants.${idx}.isActive` as const)}
                          className="w-4 h-4 accent-primary"
                        />
                        Variant Active
                      </label>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      )}

      {/* SECTION D: Specifications */}
      {activeSection === "specs" && (
        <section className="bg-surface border border-border rounded-[var(--radius-card)] shadow-[var(--shadow-subtle)] p-6 space-y-5">
          <div>
            <h3 className="font-heading text-lg text-primary">
              Craftsmanship & Specifications
            </h3>
            <p className="text-xs text-text-muted mt-0.5">
              Materials, dimensions, weight, origin, and custom technical specification rows.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-[11px] uppercase tracking-widest text-text-muted mb-1.5">
                Materials (comma-separated)
              </label>
              <input
                type="text"
                {...register("materialsText")}
                placeholder="Seasoned Burma Teak, Natural Rattan Cane"
                className="w-full h-10 px-3 bg-surface border border-border rounded-[var(--radius-input)] text-sm"
              />
            </div>

            <div>
              <label className="block text-[11px] uppercase tracking-widest text-text-muted mb-1.5">
                Dimensions
              </label>
              <input
                type="text"
                {...register("dimensions")}
                placeholder="72 cm W × 78 cm D × 76 cm H"
                className="w-full h-10 px-3 bg-surface border border-border rounded-[var(--radius-input)] text-sm"
              />
            </div>

            <div>
              <label className="block text-[11px] uppercase tracking-widest text-text-muted mb-1.5">
                Weight
              </label>
              <input
                type="text"
                {...register("weight")}
                placeholder="14.5 kg"
                className="w-full h-10 px-3 bg-surface border border-border rounded-[var(--radius-input)] text-sm"
              />
            </div>

            <div>
              <label className="block text-[11px] uppercase tracking-widest text-text-muted mb-1.5">
                Origin
              </label>
              <input
                type="text"
                {...register("origin")}
                placeholder="Jodhpur, Rajasthan"
                className="w-full h-10 px-3 bg-surface border border-border rounded-[var(--radius-input)] text-sm"
              />
            </div>

            <div>
              <label className="block text-[11px] uppercase tracking-widest text-text-muted mb-1.5">
                Lead Time
              </label>
              <input
                type="text"
                {...register("leadTime")}
                placeholder="2–3 weeks"
                className="w-full h-10 px-3 bg-surface border border-border rounded-[var(--radius-input)] text-sm"
              />
            </div>
          </div>

          <div>
            <label className="block text-[11px] uppercase tracking-widest text-text-muted mb-1.5">
              Care Instructions
            </label>
            <textarea
              rows={3}
              {...register("careInstructions")}
              placeholder="Wipe gently with a dry lint-free cloth; avoid direct harsh sunlight."
              className="w-full p-3 bg-surface border border-border rounded-[var(--radius-input)] text-sm"
            />
          </div>

          <div className="space-y-3 pt-2 border-t border-border-subtle">
            <div className="flex items-center justify-between">
              <p className="text-xs uppercase tracking-widest font-medium text-primary">
                Specification Rows
              </p>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => appendSpec({ key: "", value: "" })}
                leftIcon={<Plus className="w-3.5 h-3.5" aria-hidden="true" />}
              >
                Add Row
              </Button>
            </div>

            {specFields.map((field, index) => (
              <div key={field.id} className="grid grid-cols-1 sm:grid-cols-12 gap-2">
                <input
                  type="text"
                  {...register(`specs.${index}.key` as const)}
                  placeholder="Key (e.g. Seat Height)"
                  className="sm:col-span-5 h-9 px-3 bg-surface border border-border rounded text-sm"
                />
                <input
                  type="text"
                  {...register(`specs.${index}.value` as const)}
                  placeholder="Value (e.g. 42 cm)"
                  className="sm:col-span-6 h-9 px-3 bg-surface border border-border rounded text-sm"
                />
                <button
                  type="button"
                  onClick={() => removeSpec(index)}
                  aria-label="Remove specification row"
                  className="sm:col-span-1 h-9 flex items-center justify-center text-error hover:bg-error/10 rounded"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* SECTION E: SEO */}
      {activeSection === "seo" && (
        <section className="bg-surface border border-border rounded-[var(--radius-card)] shadow-[var(--shadow-subtle)] p-6 space-y-5">
          <div>
            <h3 className="font-heading text-lg text-primary">
              Search & Social Metadata (SEO)
            </h3>
            <p className="text-xs text-text-muted mt-0.5">
              Customize how this piece appears in search engines and shared links.
            </p>
          </div>

          <div className="space-y-4">
            <div>
              <div className="flex justify-between text-[11px] uppercase tracking-widest text-text-muted mb-1">
                <label htmlFor="wiz-seo-title">Meta Title</label>
                <span>{(watched.seoMetaTitle || "").length} / 160</span>
              </div>
              <input
                id="wiz-seo-title"
                type="text"
                maxLength={160}
                {...register("seoMetaTitle")}
                placeholder={watched.name || "Product Meta Title"}
                className="w-full h-10 px-3 bg-surface border border-border rounded-[var(--radius-input)] text-sm"
              />
            </div>

            <div>
              <div className="flex justify-between text-[11px] uppercase tracking-widest text-text-muted mb-1">
                <label htmlFor="wiz-seo-desc">Meta Description</label>
                <span>{(watched.seoMetaDescription || "").length} / 320</span>
              </div>
              <textarea
                id="wiz-seo-desc"
                rows={3}
                maxLength={320}
                {...register("seoMetaDescription")}
                placeholder={watched.subtitle || "Concise editorial summary for search listings…"}
                className="w-full p-3 bg-surface border border-border rounded-[var(--radius-input)] text-sm"
              />
            </div>

            <div>
              <label
                htmlFor="wiz-seo-og"
                className="block text-[11px] uppercase tracking-widest text-text-muted mb-1"
              >
                OpenGraph Image URL (Optional)
              </label>
              <input
                id="wiz-seo-og"
                type="text"
                {...register("seoOgImage")}
                placeholder="Defaults to primary product image"
                className="w-full h-10 px-3 bg-surface border border-border rounded-[var(--radius-input)] text-sm font-mono"
              />
            </div>
          </div>

          <div className="border border-border rounded-[var(--radius-card)] p-4 bg-surface-subtle/40 space-y-1">
            <div className="flex items-center gap-1.5 text-[11px] uppercase tracking-widest text-text-muted">
              <Search className="w-3.5 h-3.5" aria-hidden="true" />
              Search Snippet Preview
            </div>
            <p className="text-base font-medium text-primary">
              {watched.seoMetaTitle || watched.name || "Untitled Product"} | AUREN LIVING
            </p>
            <p className="text-xs font-mono text-success">
              aurenliving.in/products/{watched.slug || "product-slug"}
            </p>
            <p className="text-xs text-text-muted line-clamp-2">
              {watched.seoMetaDescription ||
                watched.subtitle ||
                watched.description ||
                "Handcrafted solid wood furniture from AUREN LIVING."}
            </p>
          </div>
        </section>
      )}

      {/* SECTION F: Review & Publish */}
      {activeSection === "review" && (
        <section className="bg-surface border border-border rounded-[var(--radius-card)] shadow-[var(--shadow-subtle)] p-6 space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
            <div>
              <h3 className="font-heading text-lg text-primary">
                Review & Publication Status
              </h3>
              <p className="text-xs text-text-muted mt-0.5">
                Confirm all details, visibility flags, and variant pricing before saving.
              </p>
            </div>
            {mode === "edit" && initialProduct && (
              <Link
                href={`/products/${encodeURIComponent(getValues("slug") || initialProduct.slug)}`}
                target="_blank"
                className="inline-flex items-center gap-1.5 text-xs uppercase tracking-widest text-secondary hover:text-primary"
              >
                <Eye className="w-3.5 h-3.5" aria-hidden="true" />
                Storefront Preview
              </Link>
            )}
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-sm">
            <div className="p-4 border border-border rounded-[var(--radius-card)] bg-surface-subtle/30 space-y-1">
              <p className="text-[11px] uppercase tracking-widest text-text-muted">
                Product Identity
              </p>
              <p className="font-medium text-primary">{watched.name || "—"}</p>
              <p className="text-xs font-mono text-text-muted">{watched.slug || "—"}</p>
              <p className="text-xs text-text-muted">Category: {selectedCategoryName}</p>
            </div>

            <div className="p-4 border border-border rounded-[var(--radius-card)] bg-surface-subtle/30 space-y-1">
              <p className="text-[11px] uppercase tracking-widest text-text-muted">
                Gallery & Variants
              </p>
              <p className="text-primary">{watched.images.length} image(s)</p>
              <p className="text-primary">{watched.variants.length} variant(s)</p>
              <p className="text-xs text-text-muted">
                Total Stock:{" "}
                {watched.variants.reduce(
                  (sum, v) => sum + (Number.parseInt(v.stockQuantity, 10) || 0),
                  0
                )}
              </p>
            </div>

            <div className="p-4 border border-border rounded-[var(--radius-card)] bg-surface-subtle/30 space-y-2">
              <p className="text-[11px] uppercase tracking-widest text-text-muted">
                Visibility Controls
              </p>
              <label className="flex items-center gap-2 text-xs text-primary cursor-pointer">
                <input
                  type="checkbox"
                  {...register("isPublished")}
                  className="w-4 h-4 accent-primary"
                />
                Published on Storefront
              </label>
              <label className="flex items-center gap-2 text-xs text-primary cursor-pointer">
                <input
                  type="checkbox"
                  {...register("isActive")}
                  className="w-4 h-4 accent-primary"
                />
                Active in Catalog (uncheck to Archive)
              </label>
            </div>
          </div>
        </section>
      )}

      {/* Bottom Section Navigation */}
      <div className="flex items-center justify-between pt-2">
        <Button
          type="button"
          variant="outline"
          size="sm"
          disabled={currentSectionIndex === 0}
          onClick={goPrev}
        >
          Previous Section
        </Button>
        <div className="flex items-center gap-2">
          {currentSectionIndex < SECTIONS.length - 1 ? (
            <Button type="button" variant="primary" size="sm" onClick={goNext}>
              Next Section
            </Button>
          ) : mode === "create" ? (
            <Button
              type="button"
              variant="primary"
              size="sm"
              disabled={isSubmitting}
              onClick={submitWithPublishState(true)}
            >
              Publish Product
            </Button>
          ) : (
            <Button type="submit" variant="primary" size="sm" disabled={isSubmitting}>
              Save Changes
            </Button>
          )}
        </div>
      </div>
    </form>
  );
}
