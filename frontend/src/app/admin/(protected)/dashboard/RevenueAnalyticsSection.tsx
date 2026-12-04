"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import { AlertCircle, BarChart3, RefreshCw } from "lucide-react";
import { Button } from "@/components/ui/Button";
import {
  getAdminDashboardRevenue,
  type DashboardRevenueQuery,
  type DashboardRevenueResponse,
  type RevenueGroupBy,
} from "@/lib/admin-api";
import { ApiClientError, paiseToRupees } from "@/lib/api";
import { formatCurrency } from "@/lib/currency";
import { cn } from "@/lib/utils";

const MAX_DATE_RANGE_DAYS = 366;
const MS_PER_DAY = 24 * 60 * 60 * 1000;

const GROUP_BY_OPTIONS: Array<{ value: RevenueGroupBy; label: string }> = [
  { value: "day", label: "Day" },
  { value: "week", label: "Week" },
  { value: "month", label: "Month" },
];

function validateFilters(
  fromDate: string,
  toDate: string
): string | null {
  if (fromDate && toDate) {
    const from = new Date(fromDate);
    const to = new Date(toDate);
    if (Number.isNaN(from.getTime()) || Number.isNaN(to.getTime())) {
      return "Please enter valid dates.";
    }
    if (from > to) {
      return "From date cannot be later than To date.";
    }
    if (to.getTime() - from.getTime() > MAX_DATE_RANGE_DAYS * MS_PER_DAY) {
      return `Date range cannot exceed ${MAX_DATE_RANGE_DAYS} days.`;
    }
  }
  return null;
}

export function RevenueAnalyticsSection() {
  const [fromDate, setFromDate] = useState("");
  const [toDate, setToDate] = useState("");
  const [groupBy, setGroupBy] = useState<RevenueGroupBy>("day");
  const [validationError, setValidationError] = useState<string | null>(null);

  const [appliedQuery, setAppliedQuery] = useState<DashboardRevenueQuery>({
    groupBy: "day",
  });
  const [data, setData] = useState<DashboardRevenueResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [apiError, setApiError] = useState<string | null>(null);
  const [hoveredPeriod, setHoveredPeriod] = useState<string | null>(null);

  const abortControllerRef = useRef<AbortController | null>(null);
  const requestSeqRef = useRef(0);

  const loadRevenue = useCallback(async (query: DashboardRevenueQuery) => {
    abortControllerRef.current?.abort();
    const controller = new AbortController();
    abortControllerRef.current = controller;
    const seq = ++requestSeqRef.current;

    try {
      const response = await getAdminDashboardRevenue(query, controller.signal);
      if (controller.signal.aborted || seq !== requestSeqRef.current) return;
      setData(response);
      setApiError(null);
    } catch (err) {
      if (controller.signal.aborted || seq !== requestSeqRef.current) return;
      const message =
        err instanceof ApiClientError
          ? err.message
          : "Unable to load revenue analytics. Please try again.";
      setApiError(message);
    } finally {
      if (!controller.signal.aborted && seq === requestSeqRef.current) {
        setLoading(false);
      }
    }
  }, []);

  useEffect(() => {
    async function init() {
      await loadRevenue({ groupBy: "day" });
    }
    void init();
    return () => {
      abortControllerRef.current?.abort();
    };
  }, [loadRevenue]);

  const handleApply = (e: React.FormEvent) => {
    e.preventDefault();
    const err = validateFilters(fromDate, toDate);
    if (err) {
      setValidationError(err);
      return;
    }

    setValidationError(null);
    const nextQuery: DashboardRevenueQuery = {
      ...(fromDate ? { fromDate } : {}),
      ...(toDate ? { toDate } : {}),
      groupBy,
    };
    setAppliedQuery(nextQuery);
    setLoading(true);
    setApiError(null);
    void loadRevenue(nextQuery);
  };

  const handleRetry = () => {
    setLoading(true);
    setApiError(null);
    void loadRevenue(appliedQuery);
  };

  const maxBarPaise = data
    ? Math.max(...data.series.map((s) => s.grossPaidOrderValuePaise), 1)
    : 1;

  const activePoint =
    data?.series.find((s) => s.period === hoveredPeriod) ?? null;

  return (
    <section
      aria-labelledby="revenue-analytics-heading"
      className="bg-surface border border-border rounded-[var(--radius-card)] shadow-[var(--shadow-subtle)] p-6 space-y-6"
    >
      <div className="flex flex-col lg:flex-row lg:items-end lg:justify-between gap-4">
        <div>
          <p className="text-[11px] uppercase tracking-[0.22em] text-secondary font-medium mb-1">
            Gross Paid Order Value
          </p>
          <h3
            id="revenue-analytics-heading"
            className="font-heading text-xl sm:text-2xl text-primary"
          >
            Revenue Analytics
          </h3>
          <p className="mt-1 text-xs text-text-muted">
            Based on confirmed paid orders only (excludes unpaid, failed, pending, cancelled, expired, and manual-review orders).
          </p>
        </div>

        <form
          onSubmit={handleApply}
          className="flex flex-wrap items-end gap-3"
          noValidate
        >
          <div>
            <label
              htmlFor="rev-from-date"
              className="block text-[11px] uppercase tracking-widest text-text-muted font-medium mb-1"
            >
              From Date
            </label>
            <input
              id="rev-from-date"
              type="date"
              value={fromDate}
              onChange={(e) => setFromDate(e.target.value)}
              className="h-9 px-3 bg-surface border border-border rounded-[var(--radius-input)] text-xs text-text-main focus:outline-none focus:border-primary focus:ring-2 focus:ring-accent/40"
            />
          </div>

          <div>
            <label
              htmlFor="rev-to-date"
              className="block text-[11px] uppercase tracking-widest text-text-muted font-medium mb-1"
            >
              To Date
            </label>
            <input
              id="rev-to-date"
              type="date"
              value={toDate}
              onChange={(e) => setToDate(e.target.value)}
              className="h-9 px-3 bg-surface border border-border rounded-[var(--radius-input)] text-xs text-text-main focus:outline-none focus:border-primary focus:ring-2 focus:ring-accent/40"
            />
          </div>

          <div>
            <label
              htmlFor="rev-group-by"
              className="block text-[11px] uppercase tracking-widest text-text-muted font-medium mb-1"
            >
              Group By
            </label>
            <select
              id="rev-group-by"
              value={groupBy}
              onChange={(e) => setGroupBy(e.target.value as RevenueGroupBy)}
              className="h-9 px-3 bg-surface border border-border rounded-[var(--radius-input)] text-xs text-text-main focus:outline-none focus:border-primary focus:ring-2 focus:ring-accent/40"
            >
              {GROUP_BY_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>
          </div>

          <Button
            type="submit"
            variant="primary"
            size="sm"
            isLoading={loading}
          >
            Apply Filters
          </Button>
        </form>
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
                className="h-20 bg-surface-subtle rounded-[var(--radius-card)]"
              />
            ))}
          </div>
          <div className="h-56 bg-surface-subtle rounded-[var(--radius-card)]" />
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

          {/* Summary KPIs */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
            <div className="p-4 bg-surface-subtle/40 border border-border-subtle rounded-[var(--radius-card)]">
              <p className="text-[11px] uppercase tracking-widest text-text-muted">
                Gross Paid Order Value
              </p>
              <p className="mt-1.5 font-heading text-2xl text-primary tabular-nums">
                {formatCurrency(
                  paiseToRupees(data.summary.grossPaidOrderValuePaise),
                  data.currency
                )}
              </p>
            </div>

            <div className="p-4 bg-surface-subtle/40 border border-border-subtle rounded-[var(--radius-card)]">
              <p className="text-[11px] uppercase tracking-widest text-text-muted">
                Eligible Paid Orders
              </p>
              <p className="mt-1.5 font-heading text-2xl text-primary tabular-nums">
                {data.summary.paidOrderCount}
              </p>
            </div>

            <div className="p-4 bg-surface-subtle/40 border border-border-subtle rounded-[var(--radius-card)]">
              <p className="text-[11px] uppercase tracking-widest text-text-muted">
                Merchandise Subtotal
              </p>
              <p className="mt-1.5 font-heading text-2xl text-primary tabular-nums">
                {formatCurrency(
                  paiseToRupees(data.summary.merchandiseSubtotalPaise),
                  data.currency
                )}
              </p>
            </div>

            <div className="p-4 bg-surface-subtle/40 border border-border-subtle rounded-[var(--radius-card)]">
              <p className="text-[11px] uppercase tracking-widest text-text-muted">
                Shipping Fees
              </p>
              <p className="mt-1.5 font-heading text-2xl text-primary tabular-nums">
                {formatCurrency(
                  paiseToRupees(data.summary.shippingFeePaise),
                  data.currency
                )}
              </p>
            </div>

            <div className="p-4 bg-surface-subtle/40 border border-border-subtle rounded-[var(--radius-card)]">
              <p className="text-[11px] uppercase tracking-widest text-text-muted">
                Tax Collected
              </p>
              <p className="mt-1.5 font-heading text-2xl text-primary tabular-nums">
                {formatCurrency(paiseToRupees(data.summary.taxPaise), data.currency)}
              </p>
            </div>
          </div>

          {/* Trend Chart */}
          <div className="border border-border-subtle rounded-[var(--radius-card)] p-4 sm:p-5">
            <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
              <div className="flex items-center gap-2 text-xs uppercase tracking-widest text-text-muted font-medium">
                <BarChart3 className="w-4 h-4 text-secondary" aria-hidden="true" />
                <span>Trend by {data.groupBy} (UTC)</span>
              </div>
              {activePoint ? (
                <p className="text-xs text-primary font-medium tabular-nums">
                  {activePoint.period}:{" "}
                  {formatCurrency(
                    paiseToRupees(activePoint.grossPaidOrderValuePaise),
                    data.currency
                  )}{" "}
                  ({activePoint.paidOrderCount}{" "}
                  {activePoint.paidOrderCount === 1 ? "order" : "orders"})
                </p>
              ) : (
                <p className="text-xs text-text-muted">
                  Hover or focus a bar to inspect period totals
                </p>
              )}
            </div>

            {data.series.length === 0 ? (
              <div className="py-12 text-center text-sm text-text-muted">
                No eligible paid orders found for the selected date range.
              </div>
            ) : (
              <div className="overflow-x-auto pb-2">
                <div
                  className="flex items-end gap-3 h-52 min-w-max px-1 pt-6 border-b border-border"
                  role="list"
                  aria-label="Gross paid order value trend"
                >
                  {data.series.map((point) => {
                    const heightPct =
                      point.grossPaidOrderValuePaise > 0
                        ? Math.max(
                            6,
                            Math.round(
                              (point.grossPaidOrderValuePaise / maxBarPaise) * 100
                            )
                          )
                        : 2;
                    const formattedValue = formatCurrency(
                      paiseToRupees(point.grossPaidOrderValuePaise),
                      data.currency
                    );

                    return (
                      <div
                        key={point.period}
                        role="listitem"
                        className="flex flex-col items-center justify-end h-full min-w-[56px] group"
                      >
                        <button
                          type="button"
                          onMouseEnter={() => setHoveredPeriod(point.period)}
                          onMouseLeave={() => setHoveredPeriod(null)}
                          onFocus={() => setHoveredPeriod(point.period)}
                          onBlur={() => setHoveredPeriod(null)}
                          title={`${point.period}: ${formattedValue} (${point.paidOrderCount} orders)`}
                          aria-label={`${point.period}: ${formattedValue}, ${point.paidOrderCount} paid orders`}
                          className={cn(
                            "w-8 sm:w-10 rounded-t-[var(--radius-btn)] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent",
                            hoveredPeriod === point.period
                              ? "bg-accent"
                              : "bg-primary hover:bg-primary-hover"
                          )}
                          style={{ height: `${heightPct}%` }}
                        />
                      </div>
                    );
                  })}
                </div>
                <div className="flex items-start gap-3 min-w-max px-1 pt-2">
                  {data.series.map((point) => (
                    <div
                      key={point.period}
                      className="min-w-[56px] text-center text-[11px] text-text-muted tabular-nums"
                    >
                      {point.period}
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        </>
      ) : null}
    </section>
  );
}
