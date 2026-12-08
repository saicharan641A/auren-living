"use client";

import { useMemo, useRef, useState } from "react";
import Link from "next/link";
import {
  AlertCircle,
  ArrowLeft,
  CheckCircle2,
  Download,
  FileSpreadsheet,
  History,
  Loader2,
  Play,
  Settings,
  ShieldCheck,
  Upload,
} from "lucide-react";
import { Button } from "@/components/ui/Button";
import { cn } from "@/lib/utils";
import { ApiClientError } from "@/lib/api";
import {
  confirmAdminProductImport,
  getProductImportErrorsCsvUrl,
  getProductImportTemplateUrl,
  parseAdminProductCsv,
  previewAdminProductImport,
  type ImportColumnMapping,
  type ImportTargetField,
  type ProductImportJobDTO,
  type ProductImportOptions,
  type ProductImportParseResponse,
  type ProductImportPreviewResponse,
} from "@/lib/admin-api";

type WizardStep = 1 | 2 | 3 | 4 | 5 | 6 | 7;

const STEPS: Array<{ step: WizardStep; title: string }> = [
  { step: 1, title: "1. Template" },
  { step: 2, title: "2. Upload CSV" },
  { step: 3, title: "3. Map Columns" },
  { step: 4, title: "4. Options" },
  { step: 5, title: "5. Validate" },
  { step: 6, title: "6. Confirm" },
  { step: 7, title: "7. Results" },
];

const FIELD_DEFINITIONS: Array<{
  field: ImportTargetField;
  label: string;
  required: boolean;
  hint: string;
}> = [
  { field: "productName", label: "Product Name", required: true, hint: "Display title (repeat for multiple variants)" },
  { field: "slug", label: "Slug", required: false, hint: "URL handle (auto-generated if omitted)" },
  { field: "description", label: "Description", required: true, hint: "Min 10 characters" },
  { field: "category", label: "Category", required: true, hint: "Category name, slug, or ID" },
  { field: "brand", label: "Brand", required: false, hint: "Optional brand or studio line" },
  { field: "productStatus", label: "Product Status", required: false, hint: "draft | published | archived" },
  { field: "primaryImage", label: "Primary Image", required: false, hint: "Hero image URL" },
  { field: "productImages", label: "Product Images", required: true, hint: "Pipe-separated (|) image URLs" },
  { field: "variantName", label: "Variant Name", required: true, hint: "Finish or size name" },
  { field: "sku", label: "SKU", required: true, hint: "Unique variant SKU" },
  { field: "variantAttributes", label: "Variant Attributes", required: false, hint: "e.g. color:Teak; hex:#B08D57; material:Teak" },
  { field: "sellingPrice", label: "Selling Price (INR)", required: false, hint: "Rupees (converted to integer paise)" },
  { field: "originalPrice", label: "Original Price (INR)", required: false, hint: "Compare-at rupees (> selling price)" },
  { field: "priceApproved", label: "Price Approved", required: false, hint: "true | false" },
  { field: "stockQuantity", label: "Stock Quantity", required: true, hint: "Whole number >= 0" },
  { field: "productSpecifications", label: "Specifications", required: false, hint: "e.g. Dimensions:...; Weight:...; Origin:..." },
  { field: "seoTitle", label: "SEO Title", required: false, hint: "Meta title (max 160 chars)" },
  { field: "seoDescription", label: "SEO Description", required: false, hint: "Meta description (max 320 chars)" },
];

function createIdempotencyKey(): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return `imp-${crypto.randomUUID()}`;
  }
  return `imp-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
}

export function AdminProductImportClient() {
  const [step, setStep] = useState<WizardStep>(1);
  const [filename, setFilename] = useState<string>("");
  const [csvText, setCsvText] = useState<string>("");
  const [parsed, setParsed] = useState<ProductImportParseResponse | null>(null);
  const [mapping, setMapping] = useState<ImportColumnMapping>({});
  const [options, setOptions] = useState<ProductImportOptions>({
    publishMode: "draft",
    duplicateSkuPolicy: "skip",
    existingProductPolicy: "keep",
    priceApproval: false,
    continueOnError: true,
    imageHandling: "require_valid",
  });
  const [preview, setPreview] = useState<ProductImportPreviewResponse | null>(null);
  const [resultJob, setResultJob] = useState<ProductImportJobDTO | null>(null);
  const [idempotentReplay, setIdempotentReplay] = useState(false);
  const [idempotencyKey, setIdempotencyKey] = useState<string>(() => createIdempotencyKey());
  const [busy, setBusy] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const missingRequiredMappings = useMemo(() => {
    return FIELD_DEFINITIONS.filter((def) => {
      if (!def.required) return false;
      if (def.field === "productImages" && mapping.primaryImage) return false;
      return !mapping[def.field];
    });
  }, [mapping]);

  const handleFileSelect = async (file: File | null) => {
    if (!file) return;
    setErrorMsg(null);

    if (!file.name.toLowerCase().endsWith(".csv") && !file.type.includes("csv")) {
      setErrorMsg("Please select a valid .csv file.");
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      setErrorMsg("CSV file exceeds the 5 MB limit.");
      return;
    }

    setBusy(true);
    try {
      const text = await file.text();
      const parseRes = await parseAdminProductCsv(text);
      setFilename(file.name);
      setCsvText(text);
      setParsed(parseRes);
      setMapping(parseRes.suggestedMapping);
      setPreview(null);
      setResultJob(null);
      setIdempotencyKey(createIdempotencyKey());
      setStep(3);
    } catch (err) {
      setErrorMsg(
        err instanceof ApiClientError
          ? err.message
          : "Unable to parse CSV file. Check formatting and quotes."
      );
    } finally {
      setBusy(false);
      if (fileInputRef.current) fileInputRef.current.value = "";
    }
  };

  const handleRunPreview = async () => {
    setErrorMsg(null);
    setBusy(true);
    try {
      const res = await previewAdminProductImport({
        csvText,
        filename: filename || "import.csv",
        mapping,
        options,
      });
      setPreview(res);
      setStep(5);
    } catch (err) {
      setErrorMsg(
        err instanceof ApiClientError
          ? err.message
          : "Validation preview failed."
      );
    } finally {
      setBusy(false);
    }
  };

  const handleConfirmImport = async () => {
    setErrorMsg(null);
    setBusy(true);
    try {
      const res = await confirmAdminProductImport({
        csvText,
        filename: filename || "import.csv",
        mapping,
        options,
        idempotencyKey,
      });
      setResultJob(res.job);
      setIdempotentReplay(res.idempotentReplay);
      setStep(7);
    } catch (err) {
      setErrorMsg(
        err instanceof ApiClientError
          ? err.message
          : "Bulk import failed. Review errors and try again."
      );
    } finally {
      setBusy(false);
    }
  };

  const handleStartOver = () => {
    setStep(1);
    setFilename("");
    setCsvText("");
    setParsed(null);
    setMapping({});
    setPreview(null);
    setResultJob(null);
    setIdempotentReplay(false);
    setIdempotencyKey(createIdempotencyKey());
    setErrorMsg(null);
  };

  return (
    <div className="space-y-6">
      {/* Header */}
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
            Bulk Catalog Operations
          </p>
          <h2 className="font-heading text-2xl sm:text-3xl text-primary">
            Import Products via CSV
          </h2>
          <p className="mt-1 text-sm text-text-muted">
            Guided 7-step bulk upload with column mapping, INR-to-paise conversion, and pre-import validation.
          </p>
        </div>

        <Link
          href="/admin/products/import/history"
          className="inline-flex items-center gap-1.5 h-9 px-4 text-[11px] uppercase tracking-widest font-medium border border-border rounded-[var(--radius-btn)] text-primary hover:bg-surface-subtle transition-colors"
        >
          <History className="w-3.5 h-3.5" aria-hidden="true" />
          Import History
        </Link>
      </div>

      {/* Stepper */}
      <nav
        aria-label="Import workflow steps"
        className="bg-surface border border-border rounded-[var(--radius-card)] p-2 flex flex-wrap gap-1.5 shadow-[var(--shadow-subtle)]"
      >
        {STEPS.map((s) => {
          const isCurrent = step === s.step;
          const isDone = step > s.step;
          return (
            <div
              key={s.step}
              className={cn(
                "px-3 py-1.5 text-xs uppercase tracking-widest font-medium rounded-[var(--radius-btn)]",
                isCurrent
                  ? "bg-primary text-primary-foreground"
                  : isDone
                  ? "bg-success/10 text-success"
                  : "text-text-muted"
              )}
            >
              {s.title}
            </div>
          );
        })}
      </nav>

      {errorMsg && (
        <div
          role="alert"
          className="flex items-start gap-2.5 p-4 bg-error/10 border border-error/30 rounded-[var(--radius-card)] text-sm text-error"
        >
          <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
          <span>{errorMsg}</span>
        </div>
      )}

      {/* STEP 1: Download CSV Template */}
      {step === 1 && (
        <section className="bg-surface border border-border rounded-[var(--radius-card)] shadow-[var(--shadow-subtle)] p-6 space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
            <div>
              <h3 className="font-heading text-lg text-primary">
                Step 1: Download CSV Template
              </h3>
              <p className="text-sm text-text-muted mt-1">
                Start with the documented AUREN LIVING template containing sample products, multi-variant rows, and image formatting.
              </p>
            </div>
            <a
              href={getProductImportTemplateUrl()}
              download="auren-living-product-import-template.csv"
              className="inline-flex items-center gap-2 h-10 px-5 text-xs uppercase tracking-widest font-medium bg-primary text-primary-foreground rounded-[var(--radius-btn)] hover:bg-primary-hover transition-colors"
            >
              <Download className="w-4 h-4" aria-hidden="true" />
              Download CSV Template
            </a>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs bg-surface-subtle/50 border border-border-subtle rounded-[var(--radius-card)] p-4">
            <div className="space-y-1.5">
              <p className="uppercase tracking-widest font-medium text-primary">
                Multiple Variants per Product
              </p>
              <p className="text-text-muted leading-relaxed">
                Repeat the same <code className="font-mono text-primary">slug</code> (or <code className="font-mono text-primary">product_name</code>) across consecutive or separate rows, giving each row its own unique <code className="font-mono text-primary">sku</code>, <code className="font-mono text-primary">variant_name</code>, price, and stock.
              </p>
            </div>
            <div className="space-y-1.5">
              <p className="uppercase tracking-widest font-medium text-primary">
                Multiple Images & Specifications
              </p>
              <p className="text-text-muted leading-relaxed">
                Separate gallery URLs with a pipe (<code className="font-mono text-primary">|</code>) in <code className="font-mono text-primary">product_images</code>. Use <code className="font-mono text-primary">Key:Value; Key:Value</code> for <code className="font-mono text-primary">variant_attributes</code> and <code className="font-mono text-primary">product_specifications</code>.
              </p>
            </div>
          </div>

          <div className="flex justify-end">
            <Button type="button" variant="primary" size="md" onClick={() => setStep(2)}>
              Continue to Upload CSV
            </Button>
          </div>
        </section>
      )}

      {/* STEP 2: Upload CSV */}
      {step === 2 && (
        <section className="bg-surface border border-border rounded-[var(--radius-card)] shadow-[var(--shadow-subtle)] p-6 space-y-5">
          <div>
            <h3 className="font-heading text-lg text-primary">
              Step 2: Upload CSV File
            </h3>
            <p className="text-sm text-text-muted mt-1">
              Upload a UTF-8 CSV file up to 5 MB (max 5,000 rows). Nothing is written to the database yet.
            </p>
          </div>

          <div className="border-2 border-dashed border-border rounded-[var(--radius-card)] p-10 text-center space-y-4 bg-surface-subtle/30">
            <FileSpreadsheet className="w-10 h-10 text-secondary mx-auto" aria-hidden="true" />
            <div>
              <p className="text-sm font-medium text-primary">
                Select your product catalog CSV file
              </p>
              <p className="text-xs text-text-muted mt-1">
                Format: .csv · Max size: 5 MB
              </p>
            </div>
            <input
              ref={fileInputRef}
              type="file"
              accept=".csv,text/csv"
              className="hidden"
              onChange={(e) => void handleFileSelect(e.target.files?.[0] ?? null)}
            />
            <Button
              type="button"
              variant="primary"
              size="md"
              disabled={busy}
              onClick={() => fileInputRef.current?.click()}
              leftIcon={
                busy ? (
                  <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                ) : (
                  <Upload className="w-4 h-4" aria-hidden="true" />
                )
              }
            >
              {busy ? "Parsing CSV…" : "Choose CSV File"}
            </Button>
          </div>

          <div className="flex justify-between">
            <Button type="button" variant="outline" size="sm" onClick={() => setStep(1)}>
              Back
            </Button>
          </div>
        </section>
      )}

      {/* STEP 3: Map CSV Columns */}
      {step === 3 && parsed && (
        <section className="bg-surface border border-border rounded-[var(--radius-card)] shadow-[var(--shadow-subtle)] p-6 space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
            <div>
              <h3 className="font-heading text-lg text-primary">
                Step 3: Map CSV Columns
              </h3>
              <p className="text-xs text-text-muted mt-0.5">
                File: <span className="font-mono text-primary">{filename}</span> · {parsed.totalRows} data rows · {parsed.headers.length} columns detected.
              </p>
            </div>
          </div>

          {missingRequiredMappings.length > 0 && (
            <div className="p-3.5 bg-warning/10 border border-warning/30 rounded-[var(--radius-card)] text-xs text-primary">
              Missing required mappings:{" "}
              <span className="font-medium">
                {missingRequiredMappings.map((m) => m.label).join(", ")}
              </span>
            </div>
          )}

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {FIELD_DEFINITIONS.map((def) => {
              const current = mapping[def.field] ?? "";
              const isMissingRequired =
                def.required &&
                !current &&
                !(def.field === "productImages" && mapping.primaryImage);
              return (
                <div
                  key={def.field}
                  className={cn(
                    "p-3 border rounded-[var(--radius-input)] flex flex-col gap-1.5",
                    isMissingRequired
                      ? "border-error/40 bg-error/5"
                      : "border-border-subtle bg-surface-subtle/20"
                  )}
                >
                  <div className="flex items-center justify-between gap-2">
                    <label
                      htmlFor={`map-${def.field}`}
                      className="text-xs font-medium text-primary"
                    >
                      {def.label}{" "}
                      {def.required && <span className="text-error">*</span>}
                    </label>
                    <span className="text-[11px] text-text-muted">{def.hint}</span>
                  </div>
                  <select
                    id={`map-${def.field}`}
                    value={current}
                    onChange={(e) =>
                      setMapping((prev) => ({
                        ...prev,
                        [def.field]: e.target.value || undefined,
                      }))
                    }
                    className="h-9 px-2.5 bg-surface border border-border rounded text-sm text-text-main"
                  >
                    <option value="">— Unmapped —</option>
                    {parsed.headers.map((h) => (
                      <option key={h} value={h}>
                        {h}
                      </option>
                    ))}
                  </select>
                </div>
              );
            })}
          </div>

          <div className="flex justify-between pt-2">
            <Button type="button" variant="outline" size="sm" onClick={() => setStep(2)}>
              Back
            </Button>
            <Button
              type="button"
              variant="primary"
              size="sm"
              disabled={missingRequiredMappings.length > 0}
              onClick={() => setStep(4)}
            >
              Continue to Import Options
            </Button>
          </div>
        </section>
      )}

      {/* STEP 4: Configure Import Options */}
      {step === 4 && (
        <section className="bg-surface border border-border rounded-[var(--radius-card)] shadow-[var(--shadow-subtle)] p-6 space-y-5">
          <div className="flex items-center gap-2">
            <Settings className="w-4 h-4 text-secondary" aria-hidden="true" />
            <h3 className="font-heading text-lg text-primary">
              Step 4: Configure Import Options
            </h3>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-sm">
            <div>
              <label className="block text-[11px] uppercase tracking-widest text-text-muted mb-1.5">
                Default Publication Status
              </label>
              <select
                value={options.publishMode}
                onChange={(e) =>
                  setOptions((o) => ({
                    ...o,
                    publishMode: e.target.value as "draft" | "published",
                  }))
                }
                className="w-full h-10 px-3 bg-surface border border-border rounded-[var(--radius-input)]"
              >
                <option value="draft">Import as Draft (Hidden from Storefront)</option>
                <option value="published">Import as Published</option>
              </select>
            </div>

            <div>
              <label className="block text-[11px] uppercase tracking-widest text-text-muted mb-1.5">
                Duplicate SKU Handling
              </label>
              <select
                value={options.duplicateSkuPolicy}
                onChange={(e) =>
                  setOptions((o) => ({
                    ...o,
                    duplicateSkuPolicy: e.target.value as "skip" | "update" | "stop",
                  }))
                }
                className="w-full h-10 px-3 bg-surface border border-border rounded-[var(--radius-input)]"
              >
                <option value="skip">Skip existing SKUs</option>
                <option value="update">Update existing SKU variants</option>
                <option value="stop">Stop import on duplicate SKU</option>
              </select>
            </div>

            <div>
              <label className="block text-[11px] uppercase tracking-widest text-text-muted mb-1.5">
                Existing Product Handling
              </label>
              <select
                value={options.existingProductPolicy}
                onChange={(e) =>
                  setOptions((o) => ({
                    ...o,
                    existingProductPolicy: e.target.value as "keep" | "update",
                  }))
                }
                className="w-full h-10 px-3 bg-surface border border-border rounded-[var(--radius-input)]"
              >
                <option value="keep">Keep existing product data (Skip)</option>
                <option value="update">Update mapped fields on existing products</option>
              </select>
            </div>

            <div>
              <label className="block text-[11px] uppercase tracking-widest text-text-muted mb-1.5">
                Image URL Handling
              </label>
              <select
                value={options.imageHandling}
                onChange={(e) =>
                  setOptions((o) => ({
                    ...o,
                    imageHandling: e.target.value as "require_valid" | "skip_invalid",
                  }))
                }
                className="w-full h-10 px-3 bg-surface border border-border rounded-[var(--radius-input)]"
              >
                <option value="require_valid">Require all image URLs to be valid</option>
                <option value="skip_invalid">Skip invalid image URLs if ≥ 1 valid remains</option>
              </select>
            </div>
          </div>

          <div className="space-y-3 pt-2 border-t border-border-subtle text-sm">
            <label className="flex items-center gap-2.5 cursor-pointer text-primary">
              <input
                type="checkbox"
                checked={options.priceApproval}
                onChange={(e) =>
                  setOptions((o) => ({ ...o, priceApproval: e.target.checked }))
                }
                className="w-4 h-4 accent-primary"
              />
              Approve valid INR prices by default (requires positive selling price; CSV{" "}
              <code className="font-mono text-xs">price_approved</code> column overrides per row)
            </label>

            <label className="flex items-center gap-2.5 cursor-pointer text-primary">
              <input
                type="checkbox"
                checked={options.continueOnError}
                onChange={(e) =>
                  setOptions((o) => ({ ...o, continueOnError: e.target.checked }))
                }
                className="w-4 h-4 accent-primary"
              />
              Continue importing valid products when other rows contain validation errors
            </label>
          </div>

          <div className="flex justify-between pt-2">
            <Button type="button" variant="outline" size="sm" onClick={() => setStep(3)}>
              Back
            </Button>
            <Button
              type="button"
              variant="primary"
              size="sm"
              disabled={busy}
              onClick={() => void handleRunPreview()}
              leftIcon={
                busy ? (
                  <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                ) : (
                  <ShieldCheck className="w-4 h-4" aria-hidden="true" />
                )
              }
            >
              {busy ? "Validating…" : "Validate & Preview"}
            </Button>
          </div>
        </section>
      )}

      {/* STEP 5: Preview & Validate */}
      {step === 5 && preview && (
        <section className="bg-surface border border-border rounded-[var(--radius-card)] shadow-[var(--shadow-subtle)] p-6 space-y-5">
          <div>
            <h3 className="font-heading text-lg text-primary">
              Step 5: Validation Summary & Preview
            </h3>
            <p className="text-xs text-text-muted mt-0.5">
              Dry-run validation complete. No changes have been written to the database.
            </p>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3 text-sm">
            <StatCard label="Total CSV Rows" value={preview.summary.totalRows} />
            <StatCard label="Products Detected" value={preview.summary.productsDetected} />
            <StatCard label="Variants Detected" value={preview.summary.variantsDetected} />
            <StatCard label="Valid Rows" value={preview.summary.validRows} tone="success" />
            <StatCard
              label="Invalid Rows"
              value={preview.summary.invalidRows}
              tone={preview.summary.invalidRows > 0 ? "error" : "neutral"}
            />
            <StatCard label="Duplicate SKUs (CSV)" value={preview.summary.duplicateSkusInCsv} />
            <StatCard label="Duplicate SKUs (DB)" value={preview.summary.duplicateSkusInDb} />
            <StatCard label="Missing Required" value={preview.summary.missingRequiredFieldsCount} />
            <StatCard label="Invalid Price / Stock" value={preview.summary.invalidPricesOrStockCount} />
            <StatCard
              label="Invalid Category / Image"
              value={
                preview.summary.invalidCategoriesCount +
                preview.summary.invalidImageUrlsCount
              }
            />
          </div>

          {preview.errors.length > 0 && (
            <div className="space-y-2">
              <h4 className="text-xs uppercase tracking-widest font-medium text-error">
                Row-Level Validation Errors ({preview.errors.length})
              </h4>
              <div className="max-h-64 overflow-y-auto border border-error/25 rounded-[var(--radius-card)]">
                <table className="w-full text-left text-xs border-collapse">
                  <thead className="bg-error/10 text-error sticky top-0">
                    <tr>
                      <th className="py-2 px-3">Row #</th>
                      <th className="py-2 px-3">SKU</th>
                      <th className="py-2 px-3">Field</th>
                      <th className="py-2 px-3">Reason</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border-subtle">
                    {preview.errors.slice(0, 100).map((err, i) => (
                      <tr key={`${err.rowNumber}-${i}`}>
                        <td className="py-2 px-3 font-mono">{err.rowNumber}</td>
                        <td className="py-2 px-3 font-mono">{err.sku || "—"}</td>
                        <td className="py-2 px-3 font-mono">{err.field || "—"}</td>
                        <td className="py-2 px-3 text-error">{err.message}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          <div className="flex justify-between pt-2">
            <Button type="button" variant="outline" size="sm" onClick={() => setStep(4)}>
              Back to Options
            </Button>
            <Button
              type="button"
              variant="primary"
              size="sm"
              disabled={!preview.canConfirm}
              onClick={() => setStep(6)}
            >
              Proceed to Confirm Import
            </Button>
          </div>
        </section>
      )}

      {/* STEP 6: Confirm Import */}
      {step === 6 && preview && (
        <section className="bg-surface border border-border rounded-[var(--radius-card)] shadow-[var(--shadow-subtle)] p-6 space-y-5">
          <div>
            <h3 className="font-heading text-lg text-primary">
              Step 6: Confirm Bulk Import
            </h3>
            <p className="text-sm text-text-muted mt-1">
              Review the final execution plan below before committing changes to the catalog.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 text-sm">
            <StatCard label="Products to Create" value={preview.summary.createdCount} tone="success" />
            <StatCard label="Products to Update" value={preview.summary.updatedCount} />
            <StatCard label="Products to Skip" value={preview.summary.skippedCount} />
          </div>

          <div className="p-4 bg-surface-subtle/50 border border-border-subtle rounded-[var(--radius-card)] text-xs text-text-muted space-y-1">
            <p>
              File: <span className="font-mono text-primary">{filename}</span>
            </p>
            <p>
              Publish Mode: <span className="font-medium text-primary uppercase">{options.publishMode}</span> · Duplicate SKU Policy:{" "}
              <span className="font-medium text-primary uppercase">{options.duplicateSkuPolicy}</span>
            </p>
            <p>
              Idempotency Key: <span className="font-mono">{idempotencyKey}</span>
            </p>
          </div>

          <div className="flex justify-between pt-2">
            <Button type="button" variant="outline" size="sm" onClick={() => setStep(5)}>
              Back to Preview
            </Button>
            <Button
              type="button"
              variant="primary"
              size="md"
              disabled={busy}
              onClick={() => void handleConfirmImport()}
              leftIcon={
                busy ? (
                  <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                ) : (
                  <Play className="w-4 h-4" aria-hidden="true" />
                )
              }
            >
              {busy ? "Importing Products…" : "Confirm & Run Import"}
            </Button>
          </div>
        </section>
      )}

      {/* STEP 7: View Import Results */}
      {step === 7 && resultJob && (
        <section className="bg-surface border border-border rounded-[var(--radius-card)] shadow-[var(--shadow-subtle)] p-6 space-y-5">
          <div className="flex items-start gap-3">
            <CheckCircle2 className="w-6 h-6 text-success shrink-0 mt-0.5" aria-hidden="true" />
            <div>
              <h3 className="font-heading text-lg text-primary">
                Step 7: Import Complete
              </h3>
              <p className="text-sm text-text-muted mt-0.5">
                {idempotentReplay
                  ? "Idempotent replay returned existing import job result."
                  : `Import job recorded with status "${resultJob.status}".`}
              </p>
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-sm">
            <StatCard label="Created" value={resultJob.summary.createdCount} tone="success" />
            <StatCard label="Updated" value={resultJob.summary.updatedCount} />
            <StatCard label="Skipped" value={resultJob.summary.skippedCount} />
            <StatCard
              label="Errors"
              value={resultJob.summary.errorCount}
              tone={resultJob.summary.errorCount > 0 ? "error" : "neutral"}
            />
          </div>

          <div className="flex flex-wrap items-center gap-3 pt-2">
            <Link
              href="/admin/products"
              className="inline-flex items-center justify-center h-10 px-5 text-xs uppercase tracking-widest font-medium bg-primary text-primary-foreground rounded-[var(--radius-btn)] hover:bg-primary-hover transition-colors"
            >
              View Products
            </Link>
            <Link
              href="/admin/products/import/history"
              className="inline-flex items-center justify-center h-10 px-5 text-xs uppercase tracking-widest font-medium border border-border rounded-[var(--radius-btn)] text-primary hover:bg-surface-subtle transition-colors"
            >
              View Import History
            </Link>
            {resultJob.summary.errorCount > 0 && (
              <a
                href={getProductImportErrorsCsvUrl(resultJob.id)}
                className="inline-flex items-center gap-1.5 h-10 px-5 text-xs uppercase tracking-widest font-medium border border-error/40 text-error rounded-[var(--radius-btn)] hover:bg-error/5 transition-colors"
              >
                <Download className="w-3.5 h-3.5" aria-hidden="true" />
                Download Error Report CSV
              </a>
            )}
            <Button type="button" variant="outline" size="sm" onClick={handleStartOver}>
              Import Another File
            </Button>
          </div>
        </section>
      )}
    </div>
  );
}

function StatCard({
  label,
  value,
  tone = "neutral",
}: {
  label: string;
  value: number;
  tone?: "neutral" | "success" | "error";
}) {
  return (
    <div className="p-3.5 border border-border-subtle rounded-[var(--radius-card)] bg-surface-subtle/30">
      <p className="text-[11px] uppercase tracking-widest text-text-muted">{label}</p>
      <p
        className={cn(
          "mt-1 text-xl font-heading tabular-nums",
          tone === "success"
            ? "text-success"
            : tone === "error"
            ? "text-error"
            : "text-primary"
        )}
      >
        {value}
      </p>
    </div>
  );
}
