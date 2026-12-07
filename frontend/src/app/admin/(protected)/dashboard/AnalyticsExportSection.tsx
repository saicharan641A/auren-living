"use client";

import React, { useState } from "react";
import {
  AlertCircle,
  CheckCircle2,
  Download,
  FileSpreadsheet,
} from "lucide-react";
import { Button } from "@/components/ui/Button";
import {
  downloadAdminDashboardExport,
  type DashboardExportKind,
} from "@/lib/admin-api";
import { ApiClientError } from "@/lib/api";
import { cn } from "@/lib/utils";

type DatePreset =
  | "all"
  | "today"
  | "last7"
  | "last30"
  | "last90"
  | "custom";

const PRESET_OPTIONS: Array<{ id: DatePreset; label: string }> = [
  { id: "today", label: "Today" },
  { id: "last7", label: "Last 7 days" },
  { id: "last30", label: "Last 30 days" },
  { id: "last90", label: "Last 90 days" },
  { id: "custom", label: "Custom date range" },
  { id: "all", label: "All time" },
];

function computeDateRange(
  preset: DatePreset,
  customFrom: string,
  customTo: string
): { fromDate?: string; toDate?: string; error?: string } {
  const now = new Date();

  if (preset === "all") {
    return {};
  }

  if (preset === "today") {
    const start = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 0, 0, 0, 0);
    const end = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 23, 59, 59, 999);
    return {
      fromDate: start.toISOString(),
      toDate: end.toISOString(),
    };
  }

  if (preset === "last7" || preset === "last30" || preset === "last90") {
    const days = preset === "last7" ? 7 : preset === "last30" ? 30 : 90;
    const start = new Date(now.getTime() - days * 24 * 60 * 60 * 1000);
    return {
      fromDate: start.toISOString(),
      toDate: now.toISOString(),
    };
  }

  if (!customFrom && !customTo) {
    return { error: "Please select a start date, end date, or switch to All time." };
  }

  if (customFrom && customTo && new Date(customFrom) > new Date(customTo)) {
    return { error: "From date cannot be later than To date." };
  }

  return {
    ...(customFrom ? { fromDate: new Date(`${customFrom}T00:00:00.000Z`).toISOString() } : {}),
    ...(customTo ? { toDate: new Date(`${customTo}T23:59:59.999Z`).toISOString() } : {}),
  };
}

export function AnalyticsExportSection() {
  const [preset, setPreset] = useState<DatePreset>("all");
  const [customFrom, setCustomFrom] = useState("");
  const [customTo, setCustomTo] = useState("");
  const [includeNonPaid, setIncludeNonPaid] = useState(false);

  const [activeExport, setActiveExport] = useState<DashboardExportKind | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const handleExport = async (kind: DashboardExportKind) => {
    if (activeExport) return;
    setSuccessMessage(null);
    setErrorMessage(null);

    const range =
      kind === "inventory"
        ? {}
        : computeDateRange(preset, customFrom, customTo);

    if (range.error) {
      setErrorMessage(range.error);
      return;
    }

    setActiveExport(kind);
    try {
      const { filename } = await downloadAdminDashboardExport(kind, {
        fromDate: range.fromDate,
        toDate: range.toDate,
        includeNonPaid,
      });
      setSuccessMessage(`Downloaded ${filename}`);
    } catch (err) {
      if (err instanceof ApiClientError) {
        setErrorMessage(err.message);
      } else {
        setErrorMessage("Unable to download analytics report right now.");
      }
    } finally {
      setActiveExport(null);
    }
  };

  return (
    <section
      aria-labelledby="analytics-export-heading"
      className="bg-surface border border-border rounded-[var(--radius-card)] shadow-[var(--shadow-card)] p-6 space-y-5"
    >
      <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
        <div>
          <p className="text-[11px] uppercase tracking-[0.22em] text-secondary font-medium mb-1">
            Reporting &amp; Downloads
          </p>
          <h3
            id="analytics-export-heading"
            className="font-heading text-xl text-primary"
          >
            Analytics Exports
          </h3>
          <p className="mt-1 text-xs text-text-muted">
            Download verified CSV datasets or a multi-sheet XLSX workbook generated directly from MongoDB.
          </p>
        </div>

        {/* Date Filter Presets */}
        <div
          className="flex flex-wrap gap-2"
          role="group"
          aria-label="Export date range filter"
        >
          {PRESET_OPTIONS.map((opt) => {
            const active = preset === opt.id;
            return (
              <button
                key={opt.id}
                type="button"
                onClick={() => {
                  setPreset(opt.id);
                  setErrorMessage(null);
                }}
                aria-pressed={active}
                className={cn(
                  "px-3 py-1.5 text-xs rounded-[var(--radius-btn)] border transition-colors cursor-pointer",
                  active
                    ? "bg-primary text-primary-foreground border-primary font-medium"
                    : "bg-background text-text-muted border-border hover:border-border-hover hover:text-primary"
                )}
              >
                {opt.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Custom Date Inputs */}
      {preset === "custom" && (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-1 max-w-lg">
          <div className="space-y-1">
            <label
              htmlFor="export-from-date"
              className="block text-[11px] uppercase tracking-wider text-text-muted font-medium"
            >
              From Date
            </label>
            <input
              id="export-from-date"
              type="date"
              value={customFrom}
              onChange={(e) => setCustomFrom(e.target.value)}
              className="w-full h-10 px-3 rounded-[var(--radius-input)] bg-background border border-border text-xs text-primary focus:outline-none focus:ring-2 focus:ring-accent"
            />
          </div>
          <div className="space-y-1">
            <label
              htmlFor="export-to-date"
              className="block text-[11px] uppercase tracking-wider text-text-muted font-medium"
            >
              To Date
            </label>
            <input
              id="export-to-date"
              type="date"
              value={customTo}
              onChange={(e) => setCustomTo(e.target.value)}
              className="w-full h-10 px-3 rounded-[var(--radius-input)] bg-background border border-border text-xs text-primary focus:outline-none focus:ring-2 focus:ring-accent"
            />
          </div>
        </div>
      )}

      {/* Sales Status Option */}
      <label className="inline-flex items-center gap-2.5 text-xs text-text-muted cursor-pointer select-none">
        <input
          type="checkbox"
          checked={includeNonPaid}
          onChange={(e) => setIncludeNonPaid(e.target.checked)}
          className="accent-primary rounded cursor-pointer"
        />
        <span>
          Include non-paid, cancelled, and manual-review orders in Sales export (paid revenue totals remain strictly paid-only)
        </span>
      </label>

      {/* Export Action Buttons */}
      <div className="flex flex-wrap items-center gap-3 pt-1">
        <Button
          type="button"
          variant="outline"
          size="sm"
          disabled={activeExport !== null}
          isLoading={activeExport === "sales"}
          onClick={() => void handleExport("sales")}
          leftIcon={<Download className="w-3.5 h-3.5" aria-hidden="true" />}
        >
          Export Sales CSV
        </Button>

        <Button
          type="button"
          variant="outline"
          size="sm"
          disabled={activeExport !== null}
          isLoading={activeExport === "customers"}
          onClick={() => void handleExport("customers")}
          leftIcon={<Download className="w-3.5 h-3.5" aria-hidden="true" />}
        >
          Export Customers CSV
        </Button>

        <Button
          type="button"
          variant="outline"
          size="sm"
          disabled={activeExport !== null}
          isLoading={activeExport === "inventory"}
          onClick={() => void handleExport("inventory")}
          leftIcon={<Download className="w-3.5 h-3.5" aria-hidden="true" />}
        >
          Export Inventory CSV
        </Button>

        <Button
          type="button"
          variant="primary"
          size="sm"
          disabled={activeExport !== null}
          isLoading={activeExport === "complete"}
          onClick={() => void handleExport("complete")}
          leftIcon={<FileSpreadsheet className="w-3.5 h-3.5" aria-hidden="true" />}
        >
          Download Complete Report (.xlsx)
        </Button>
      </div>

      {/* Feedback Banners */}
      {successMessage && (
        <div
          role="status"
          className="p-3 rounded-[var(--radius-btn)] bg-success/10 border border-success/25 text-success text-xs flex items-center gap-2"
        >
          <CheckCircle2 className="w-4 h-4 shrink-0" aria-hidden="true" />
          <span>{successMessage}</span>
        </div>
      )}

      {errorMessage && (
        <div
          role="alert"
          className="p-3 rounded-[var(--radius-btn)] bg-error/10 border border-error/25 text-error text-xs flex items-center gap-2"
        >
          <AlertCircle className="w-4 h-4 shrink-0" aria-hidden="true" />
          <span>{errorMessage}</span>
        </div>
      )}
    </section>
  );
}
