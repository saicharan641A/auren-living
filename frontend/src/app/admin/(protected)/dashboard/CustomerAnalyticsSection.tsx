"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { AlertCircle, RefreshCw, UserCheck, Users } from "lucide-react";
import { Button } from "@/components/ui/Button";
import {
  getAdminDashboardCustomers,
  type DashboardCustomersQuery,
  type DashboardCustomersResponse,
} from "@/lib/admin-api";
import { ApiClientError } from "@/lib/api";
import { cn } from "@/lib/utils";

const MAX_DATE_RANGE_DAYS = 366;
const MS_PER_DAY = 24 * 60 * 60 * 1000;

function formatDateTime(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return new Intl.DateTimeFormat("en-IN", {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(date);
}

function validateCustomerDateRange(fromDate: string, toDate: string): string | null {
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

export function CustomerAnalyticsSection() {
  const [fromDate, setFromDate] = useState("");
  const [toDate, setToDate] = useState("");
  const [validationError, setValidationError] = useState<string | null>(null);
  const [appliedQuery, setAppliedQuery] = useState<DashboardCustomersQuery>({});

  const [data, setData] = useState<DashboardCustomersResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [apiError, setApiError] = useState<string | null>(null);

  const abortControllerRef = useRef<AbortController | null>(null);
  const requestSeqRef = useRef(0);

  const loadCustomers = useCallback(async (query: DashboardCustomersQuery) => {
    abortControllerRef.current?.abort();
    const controller = new AbortController();
    abortControllerRef.current = controller;
    const seq = ++requestSeqRef.current;

    try {
      const response = await getAdminDashboardCustomers(query, controller.signal);
      if (controller.signal.aborted || seq !== requestSeqRef.current) return;
      setData(response);
      setApiError(null);
    } catch (err) {
      if (controller.signal.aborted || seq !== requestSeqRef.current) return;
      const message =
        err instanceof ApiClientError
          ? err.message
          : "Unable to load customer analytics. Please try again.";
      setApiError(message);
    } finally {
      if (!controller.signal.aborted && seq === requestSeqRef.current) {
        setLoading(false);
      }
    }
  }, []);

  useEffect(() => {
    async function init() {
      await loadCustomers({});
    }
    void init();
    return () => {
      abortControllerRef.current?.abort();
    };
  }, [loadCustomers]);

  const handleApply = (e: React.FormEvent) => {
    e.preventDefault();
    const err = validateCustomerDateRange(fromDate, toDate);
    if (err) {
      setValidationError(err);
      return;
    }

    setValidationError(null);
    const nextQuery: DashboardCustomersQuery = {
      ...(fromDate ? { fromDate } : {}),
      ...(toDate ? { toDate } : {}),
    };
    setAppliedQuery(nextQuery);
    setLoading(true);
    setApiError(null);
    void loadCustomers(nextQuery);
  };

  const handleRetry = () => {
    setLoading(true);
    setApiError(null);
    void loadCustomers(appliedQuery);
  };

  const visibleRegistrations = data
    ? data.recentRegistrations.filter((c) => c.role !== "admin")
    : [];

  return (
    <section
      aria-labelledby="customer-analytics-heading"
      className="bg-surface border border-border rounded-[var(--radius-card)] shadow-[var(--shadow-subtle)] p-6 space-y-6"
    >
      <div className="flex flex-col xl:flex-row xl:items-end xl:justify-between gap-4">
        <div>
          <p className="text-[11px] uppercase tracking-[0.22em] text-secondary font-medium mb-1">
            Account & Registration Metrics
          </p>
          <h3
            id="customer-analytics-heading"
            className="font-heading text-xl sm:text-2xl text-primary"
          >
            Customer Analytics
          </h3>
          <p className="mt-1 text-xs text-text-muted">
            Includes registered customer and trade accounts only (administrator accounts excluded).
          </p>
        </div>

        <div className="flex flex-wrap items-end gap-3">
          <form onSubmit={handleApply} className="flex flex-wrap items-end gap-3" noValidate>
            <div>
              <label
                htmlFor="cust-from-date"
                className="block text-[11px] uppercase tracking-widest text-text-muted font-medium mb-1"
              >
                From Date
              </label>
              <input
                id="cust-from-date"
                type="date"
                value={fromDate}
                onChange={(e) => setFromDate(e.target.value)}
                className="h-9 px-3 bg-surface border border-border rounded-[var(--radius-input)] text-xs text-text-main focus:outline-none focus:border-primary focus:ring-2 focus:ring-accent/40"
              />
            </div>

            <div>
              <label
                htmlFor="cust-to-date"
                className="block text-[11px] uppercase tracking-widest text-text-muted font-medium mb-1"
              >
                To Date
              </label>
              <input
                id="cust-to-date"
                type="date"
                value={toDate}
                onChange={(e) => setToDate(e.target.value)}
                className="h-9 px-3 bg-surface border border-border rounded-[var(--radius-input)] text-xs text-text-main focus:outline-none focus:border-primary focus:ring-2 focus:ring-accent/40"
              />
            </div>

            <Button type="submit" variant="primary" size="sm" isLoading={loading}>
              Apply Filters
            </Button>
          </form>

          <Link
            href="/admin/customers"
            className="inline-flex items-center justify-center h-9 px-4 text-[11px] uppercase tracking-widest font-medium border border-border rounded-[var(--radius-btn)] text-primary hover:bg-surface-subtle transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
          >
            Manage Customers
          </Link>
        </div>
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
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-3">
            {Array.from({ length: 6 }).map((_, idx) => (
              <div
                key={idx}
                className="h-22 bg-surface-subtle rounded-[var(--radius-card)]"
              />
            ))}
          </div>
          <div className="h-44 bg-surface-subtle rounded-[var(--radius-card)]" />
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

          {/* Summary Cards */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-3">
            <div className="p-4 bg-surface-subtle/40 border border-border-subtle rounded-[var(--radius-card)]">
              <div className="flex items-center justify-between gap-2">
                <p className="text-[11px] uppercase tracking-widest text-text-muted">
                  Total Accounts
                </p>
                <Users className="w-3.5 h-3.5 text-secondary" aria-hidden="true" />
              </div>
              <p className="mt-1.5 font-heading text-2xl text-primary tabular-nums">
                {data.totalCustomers}
              </p>
            </div>

            <div className="p-4 bg-surface-subtle/40 border border-border-subtle rounded-[var(--radius-card)]">
              <div className="flex items-center justify-between gap-2">
                <p className="text-[11px] uppercase tracking-widest text-text-muted">
                  Active
                </p>
                <UserCheck className="w-3.5 h-3.5 text-success" aria-hidden="true" />
              </div>
              <p className="mt-1.5 font-heading text-2xl text-primary tabular-nums">
                {data.activeCustomers}
              </p>
            </div>

            <div className="p-4 bg-surface-subtle/40 border border-border-subtle rounded-[var(--radius-card)]">
              <p className="text-[11px] uppercase tracking-widest text-text-muted">
                Inactive
              </p>
              <p className="mt-1.5 font-heading text-2xl text-primary tabular-nums">
                {data.inactiveCustomers}
              </p>
            </div>

            <div className="p-4 bg-surface-subtle/40 border border-border-subtle rounded-[var(--radius-card)]">
              <p className="text-[11px] uppercase tracking-widest text-text-muted">
                Customer
              </p>
              <p className="mt-1.5 font-heading text-2xl text-primary tabular-nums">
                {data.byClassification.customer}
              </p>
            </div>

            <div className="p-4 bg-surface-subtle/40 border border-border-subtle rounded-[var(--radius-card)]">
              <p className="text-[11px] uppercase tracking-widest text-text-muted">
                Trade
              </p>
              <p className="mt-1.5 font-heading text-2xl text-primary tabular-nums">
                {data.byClassification.trade}
              </p>
            </div>

            <div className="p-4 bg-surface-subtle/40 border border-border-subtle rounded-[var(--radius-card)]">
              <p className="text-[11px] uppercase tracking-widest text-text-muted">
                In Selected Range
              </p>
              <p className="mt-1.5 font-heading text-2xl text-primary tabular-nums">
                {data.newRegistrationsInRange}
              </p>
            </div>
          </div>

          {/* Recent Registrations */}
          <div className="border border-border-subtle rounded-[var(--radius-card)] overflow-hidden">
            <div className="px-4 py-3 bg-surface-subtle/40 border-b border-border-subtle flex items-center justify-between">
              <h4 className="text-xs uppercase tracking-widest font-medium text-primary">
                Recent Registrations
              </h4>
              <span className="text-xs text-text-muted tabular-nums">
                {visibleRegistrations.length} shown
              </span>
            </div>

            {visibleRegistrations.length === 0 ? (
              <div className="p-8 text-center text-sm text-text-muted">
                No customer registrations found for the selected range.
              </div>
            ) : (
              <>
                <div className="hidden md:block overflow-x-auto">
                  <table className="w-full text-left border-collapse">
                    <thead>
                      <tr className="border-b border-border-subtle text-[11px] uppercase tracking-widest text-text-muted">
                        <th scope="col" className="py-3 px-4 font-medium">
                          Name
                        </th>
                        <th scope="col" className="py-3 px-4 font-medium">
                          Email
                        </th>
                        <th scope="col" className="py-3 px-4 font-medium">
                          Studio
                        </th>
                        <th scope="col" className="py-3 px-4 font-medium">
                          Type
                        </th>
                        <th scope="col" className="py-3 px-4 font-medium">
                          Status
                        </th>
                        <th scope="col" className="py-3 px-4 font-medium text-right">
                          Registered
                        </th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-border-subtle text-sm">
                      {visibleRegistrations.map((customer) => (
                        <tr key={customer.id} className="hover:bg-surface-subtle/30">
                          <td className="py-3 px-4 font-medium text-primary whitespace-nowrap">
                            {customer.firstName} {customer.lastName}
                          </td>
                          <td className="py-3 px-4 text-text-muted">
                            {customer.email}
                          </td>
                          <td className="py-3 px-4 text-text-main">
                            {customer.studioName || "—"}
                          </td>
                          <td className="py-3 px-4">
                            <span className="inline-flex items-center px-2.5 py-0.5 text-[11px] uppercase tracking-wider font-medium bg-surface-subtle text-primary border border-border rounded-[var(--radius-badge)]">
                              {customer.role}
                            </span>
                          </td>
                          <td className="py-3 px-4">
                            <span
                              className={cn(
                                "inline-flex items-center px-2.5 py-0.5 text-xs font-medium border rounded-[var(--radius-badge)]",
                                customer.isActive
                                  ? "bg-success/10 text-success border-success/25"
                                  : "bg-surface-subtle text-text-muted border-border"
                              )}
                            >
                              {customer.isActive ? "Active" : "Inactive"}
                            </span>
                          </td>
                          <td className="py-3 px-4 text-right text-xs text-text-muted whitespace-nowrap">
                            {formatDateTime(customer.createdAt)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                <ul className="md:hidden divide-y divide-border-subtle">
                  {visibleRegistrations.map((customer) => (
                    <li key={customer.id} className="p-4 space-y-1.5 text-sm">
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-medium text-primary">
                          {customer.firstName} {customer.lastName}
                        </span>
                        <span className="inline-flex items-center px-2 py-0.5 text-[11px] uppercase tracking-wider font-medium bg-surface-subtle text-primary border border-border rounded-[var(--radius-badge)]">
                          {customer.role}
                        </span>
                      </div>
                      <p className="text-xs text-text-muted">{customer.email}</p>
                      {customer.studioName && (
                        <p className="text-xs text-secondary">{customer.studioName}</p>
                      )}
                      <div className="flex items-center justify-between pt-1 text-xs">
                        <span
                          className={cn(
                            customer.isActive ? "text-success" : "text-text-muted"
                          )}
                        >
                          {customer.isActive ? "Active" : "Inactive"}
                        </span>
                        <span className="text-text-muted">
                          {formatDateTime(customer.createdAt)}
                        </span>
                      </div>
                    </li>
                  ))}
                </ul>
              </>
            )}
          </div>
        </>
      ) : null}
    </section>
  );
}
