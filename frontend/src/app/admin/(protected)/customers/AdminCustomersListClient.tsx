"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import {
  AlertCircle,
  ChevronLeft,
  ChevronRight,
  RefreshCw,
  Search,
} from "lucide-react";
import { Button } from "@/components/ui/Button";
import {
  getAdminCustomers,
  type AdminListCustomersQuery,
  type AdminListCustomersResponse,
  type CustomerClassification,
} from "@/lib/admin-api";
import { ApiClientError } from "@/lib/api";
import { cn } from "@/lib/utils";

const DEFAULT_LIMIT = 20;

function formatDateTime(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return new Intl.DateTimeFormat("en-IN", {
    dateStyle: "medium",
  }).format(date);
}

export function AdminCustomersListClient() {
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<"" | "active" | "inactive">("");
  const [roleFilter, setRoleFilter] = useState<"" | CustomerClassification>("");
  const [fromDate, setFromDate] = useState("");
  const [toDate, setToDate] = useState("");
  const [sortBy, setSortBy] = useState<
    "createdAt" | "updatedAt" | "firstName" | "lastName" | "email"
  >("createdAt");
  const [sortOrder, setSortOrder] = useState<"asc" | "desc">("desc");
  const [validationError, setValidationError] = useState<string | null>(null);

  const [appliedQuery, setAppliedQuery] = useState<AdminListCustomersQuery>({
    page: 1,
    limit: DEFAULT_LIMIT,
    sortBy: "createdAt",
    sortOrder: "desc",
  });

  const [data, setData] = useState<AdminListCustomersResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [apiError, setApiError] = useState<string | null>(null);

  const abortControllerRef = useRef<AbortController | null>(null);
  const requestSeqRef = useRef(0);

  const fetchCustomers = useCallback(async (query: AdminListCustomersQuery) => {
    abortControllerRef.current?.abort();
    const controller = new AbortController();
    abortControllerRef.current = controller;
    const seq = ++requestSeqRef.current;

    try {
      const response = await getAdminCustomers(query, controller.signal);
      if (controller.signal.aborted || seq !== requestSeqRef.current) return;
      setData(response);
      setApiError(null);
    } catch (err) {
      if (controller.signal.aborted || seq !== requestSeqRef.current) return;
      setApiError(
        err instanceof ApiClientError
          ? err.message
          : "Unable to load customers. Please try again."
      );
    } finally {
      if (!controller.signal.aborted && seq === requestSeqRef.current) {
        setLoading(false);
      }
    }
  }, []);

  useEffect(() => {
    async function init() {
      await fetchCustomers({
        page: 1,
        limit: DEFAULT_LIMIT,
        sortBy: "createdAt",
        sortOrder: "desc",
      });
    }
    void init();
    return () => abortControllerRef.current?.abort();
  }, [fetchCustomers]);

  const handleApplyFilters = (e: React.FormEvent) => {
    e.preventDefault();
    if (fromDate && toDate && new Date(fromDate) > new Date(toDate)) {
      setValidationError("From date cannot be later than To date.");
      return;
    }

    setValidationError(null);
    const nextQuery: AdminListCustomersQuery = {
      ...(search.trim() ? { search: search.trim() } : {}),
      ...(statusFilter ? { status: statusFilter } : {}),
      ...(roleFilter ? { role: roleFilter } : {}),
      ...(fromDate ? { fromDate } : {}),
      ...(toDate ? { toDate } : {}),
      sortBy,
      sortOrder,
      page: 1,
      limit: DEFAULT_LIMIT,
    };
    setAppliedQuery(nextQuery);
    setLoading(true);
    setApiError(null);
    void fetchCustomers(nextQuery);
  };

  const handleResetFilters = () => {
    setSearch("");
    setStatusFilter("");
    setRoleFilter("");
    setFromDate("");
    setToDate("");
    setSortBy("createdAt");
    setSortOrder("desc");
    setValidationError(null);

    const resetQuery: AdminListCustomersQuery = {
      page: 1,
      limit: DEFAULT_LIMIT,
      sortBy: "createdAt",
      sortOrder: "desc",
    };
    setAppliedQuery(resetQuery);
    setLoading(true);
    setApiError(null);
    void fetchCustomers(resetQuery);
  };

  const handlePageChange = (nextPage: number) => {
    const nextQuery: AdminListCustomersQuery = {
      ...appliedQuery,
      page: nextPage,
    };
    setAppliedQuery(nextQuery);
    setLoading(true);
    setApiError(null);
    void fetchCustomers(nextQuery);
  };

  const handleRetry = () => {
    setLoading(true);
    setApiError(null);
    void fetchCustomers(appliedQuery);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-4">
        <div>
          <p className="text-[11px] uppercase tracking-[0.22em] text-secondary font-medium mb-1">
            Account Directory
          </p>
          <h2 className="font-heading text-2xl sm:text-3xl text-primary">
            Customers
          </h2>
          <p className="mt-1 text-sm text-text-muted">
            Manage registered customer and trade accounts (administrator accounts excluded).
          </p>
        </div>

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

      {/* Filters */}
      <section
        aria-label="Customer filters"
        className="bg-surface border border-border rounded-[var(--radius-card)] shadow-[var(--shadow-subtle)] p-5"
      >
        <form onSubmit={handleApplyFilters} className="space-y-4" noValidate>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="lg:col-span-2">
              <label
                htmlFor="filter-cust-search"
                className="block text-[11px] uppercase tracking-widest text-text-muted font-medium mb-1.5"
              >
                Search (Name or Email)
              </label>
              <div className="relative">
                <Search
                  className="w-3.5 h-3.5 text-text-muted absolute left-3 top-1/2 -translate-y-1/2"
                  aria-hidden="true"
                />
                <input
                  id="filter-cust-search"
                  type="text"
                  maxLength={100}
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Search by name or email…"
                  className="w-full h-10 pl-8 pr-3 bg-surface border border-border rounded-[var(--radius-input)] text-sm text-text-main focus:outline-none focus:border-primary focus:ring-2 focus:ring-accent/40"
                />
              </div>
            </div>

            <div>
              <label
                htmlFor="filter-cust-status"
                className="block text-[11px] uppercase tracking-widest text-text-muted font-medium mb-1.5"
              >
                Account Status
              </label>
              <select
                id="filter-cust-status"
                value={statusFilter}
                onChange={(e) =>
                  setStatusFilter(e.target.value as "" | "active" | "inactive")
                }
                className="w-full h-10 px-3 bg-surface border border-border rounded-[var(--radius-input)] text-sm text-text-main focus:outline-none focus:border-primary focus:ring-2 focus:ring-accent/40"
              >
                <option value="">All Statuses</option>
                <option value="active">Active</option>
                <option value="inactive">Inactive</option>
              </select>
            </div>

            <div>
              <label
                htmlFor="filter-cust-role"
                className="block text-[11px] uppercase tracking-widest text-text-muted font-medium mb-1.5"
              >
                Account Type
              </label>
              <select
                id="filter-cust-role"
                value={roleFilter}
                onChange={(e) =>
                  setRoleFilter(e.target.value as "" | CustomerClassification)
                }
                className="w-full h-10 px-3 bg-surface border border-border rounded-[var(--radius-input)] text-sm text-text-main focus:outline-none focus:border-primary focus:ring-2 focus:ring-accent/40"
              >
                <option value="">All Types</option>
                <option value="customer">Customer</option>
                <option value="trade">Trade</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 items-end">
            <div>
              <label
                htmlFor="filter-cust-from"
                className="block text-[11px] uppercase tracking-widest text-text-muted font-medium mb-1.5"
              >
                Registered From
              </label>
              <input
                id="filter-cust-from"
                type="date"
                value={fromDate}
                onChange={(e) => setFromDate(e.target.value)}
                className="w-full h-10 px-3 bg-surface border border-border rounded-[var(--radius-input)] text-sm text-text-main focus:outline-none focus:border-primary focus:ring-2 focus:ring-accent/40"
              />
            </div>

            <div>
              <label
                htmlFor="filter-cust-to"
                className="block text-[11px] uppercase tracking-widest text-text-muted font-medium mb-1.5"
              >
                Registered To
              </label>
              <input
                id="filter-cust-to"
                type="date"
                value={toDate}
                onChange={(e) => setToDate(e.target.value)}
                className="w-full h-10 px-3 bg-surface border border-border rounded-[var(--radius-input)] text-sm text-text-main focus:outline-none focus:border-primary focus:ring-2 focus:ring-accent/40"
              />
            </div>

            <div>
              <label
                htmlFor="filter-cust-sort"
                className="block text-[11px] uppercase tracking-widest text-text-muted font-medium mb-1.5"
              >
                Sort By
              </label>
              <div className="flex gap-2">
                <select
                  id="filter-cust-sort"
                  value={sortBy}
                  onChange={(e) =>
                    setSortBy(
                      e.target.value as
                        | "createdAt"
                        | "updatedAt"
                        | "firstName"
                        | "lastName"
                        | "email"
                    )
                  }
                  className="flex-1 h-10 px-3 bg-surface border border-border rounded-[var(--radius-input)] text-sm text-text-main"
                >
                  <option value="createdAt">Registered</option>
                  <option value="updatedAt">Updated</option>
                  <option value="firstName">First Name</option>
                  <option value="lastName">Last Name</option>
                  <option value="email">Email</option>
                </select>
                <select
                  aria-label="Sort order"
                  value={sortOrder}
                  onChange={(e) => setSortOrder(e.target.value as "asc" | "desc")}
                  className="w-24 h-10 px-2 bg-surface border border-border rounded-[var(--radius-input)] text-sm text-text-main"
                >
                  <option value="desc">Desc</option>
                  <option value="asc">Asc</option>
                </select>
              </div>
            </div>

            <div className="flex gap-2">
              <Button
                type="submit"
                variant="primary"
                size="md"
                isLoading={loading}
                className="flex-1"
              >
                Apply Filters
              </Button>
              <Button
                type="button"
                variant="outline"
                size="md"
                onClick={handleResetFilters}
                disabled={loading}
              >
                Reset
              </Button>
            </div>
          </div>

          {validationError && (
            <p role="alert" className="text-xs text-error">
              {validationError}
            </p>
          )}
        </form>
      </section>

      {/* Results */}
      {loading && !data ? (
        <div
          className="bg-surface border border-border rounded-[var(--radius-card)] p-6 space-y-3 animate-pulse"
          aria-busy="true"
        >
          {Array.from({ length: 6 }).map((_, idx) => (
            <div key={idx} className="h-10 w-full bg-surface-subtle rounded" />
          ))}
        </div>
      ) : apiError && !data ? (
        <div
          role="alert"
          className="bg-surface border border-error/30 rounded-[var(--radius-card)] p-8 text-center max-w-lg"
        >
          <AlertCircle className="w-8 h-8 text-error mx-auto mb-3" aria-hidden="true" />
          <h3 className="font-heading text-xl text-primary mb-2">
            Failed to Load Customers
          </h3>
          <p className="text-sm text-text-muted mb-6">{apiError}</p>
          <Button type="button" variant="primary" size="md" onClick={handleRetry}>
            Retry
          </Button>
        </div>
      ) : data ? (
        <section
          aria-label="Customers list"
          className="bg-surface border border-border rounded-[var(--radius-card)] shadow-[var(--shadow-subtle)] overflow-hidden"
        >
          <div className="px-6 py-3.5 border-b border-border-subtle flex items-center justify-between text-xs text-text-muted">
            <span>
              Total matching accounts:{" "}
              <strong className="text-primary font-medium tabular-nums">
                {data.pagination.total}
              </strong>
            </span>
            <span className="tabular-nums">
              Page {data.pagination.page} of {data.pagination.totalPages}
            </span>
          </div>

          {data.items.length === 0 ? (
            <div className="p-10 text-center text-sm text-text-muted">
              No customers match your current filters.
            </div>
          ) : (
            <>
              <div className="hidden lg:block overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-border-subtle bg-surface-subtle/40 text-[11px] uppercase tracking-widest text-text-muted">
                      <th scope="col" className="py-3 px-6 font-medium">
                        Customer
                      </th>
                      <th scope="col" className="py-3 px-4 font-medium">
                        Contact
                      </th>
                      <th scope="col" className="py-3 px-4 font-medium">
                        Studio / Company
                      </th>
                      <th scope="col" className="py-3 px-4 font-medium">
                        Type
                      </th>
                      <th scope="col" className="py-3 px-4 font-medium">
                        Status
                      </th>
                      <th scope="col" className="py-3 px-4 font-medium text-right">
                        Orders
                      </th>
                      <th scope="col" className="py-3 px-6 font-medium text-right">
                        Registered
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border-subtle text-sm">
                    {data.items.map((cust) => (
                      <tr key={cust.id} className="hover:bg-surface-subtle/30">
                        <td className="py-3.5 px-6">
                          <Link
                            href={`/admin/customers/${encodeURIComponent(cust.id)}`}
                            className="font-medium text-primary underline underline-offset-4 decoration-border hover:decoration-primary"
                          >
                            {cust.firstName} {cust.lastName}
                          </Link>
                        </td>
                        <td className="py-3.5 px-4">
                          <p className="text-text-main">{cust.email}</p>
                          {cust.phone && (
                            <p className="text-xs text-text-muted">{cust.phone}</p>
                          )}
                        </td>
                        <td className="py-3.5 px-4 text-text-main">
                          {cust.studioName || "—"}
                        </td>
                        <td className="py-3.5 px-4">
                          <span className="inline-flex items-center px-2.5 py-0.5 text-[11px] uppercase tracking-wider font-medium bg-surface-subtle text-primary border border-border rounded-[var(--radius-badge)]">
                            {cust.role}
                          </span>
                        </td>
                        <td className="py-3.5 px-4">
                          <span
                            className={cn(
                              "inline-flex items-center px-2.5 py-0.5 text-xs font-medium border rounded-[var(--radius-badge)]",
                              cust.isActive
                                ? "bg-success/10 text-success border-success/25"
                                : "bg-surface-subtle text-text-muted border-border"
                            )}
                          >
                            {cust.isActive ? "Active" : "Inactive"}
                          </span>
                        </td>
                        <td className="py-3.5 px-4 text-right font-medium text-primary tabular-nums">
                          {cust.orderCount}
                        </td>
                        <td className="py-3.5 px-6 text-right text-xs text-text-muted whitespace-nowrap">
                          {formatDateTime(cust.createdAt)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              <ul className="lg:hidden divide-y divide-border-subtle">
                {data.items.map((cust) => (
                  <li key={cust.id} className="p-4 space-y-2 text-sm">
                    <div className="flex items-start justify-between gap-2">
                      <Link
                        href={`/admin/customers/${encodeURIComponent(cust.id)}`}
                        className="font-medium text-primary underline underline-offset-4 decoration-border"
                      >
                        {cust.firstName} {cust.lastName}
                      </Link>
                      <span className="text-xs font-medium text-primary tabular-nums">
                        {cust.orderCount} orders
                      </span>
                    </div>
                    <p className="text-xs text-text-muted">{cust.email}</p>
                    {cust.studioName && (
                      <p className="text-xs text-secondary">{cust.studioName}</p>
                    )}
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="inline-flex items-center px-2 py-0.5 text-[11px] uppercase tracking-wider font-medium bg-surface-subtle text-primary border border-border rounded-[var(--radius-badge)]">
                        {cust.role}
                      </span>
                      <span
                        className={cn(
                          "inline-flex items-center px-2 py-0.5 text-[11px] font-medium border rounded-[var(--radius-badge)]",
                          cust.isActive
                            ? "bg-success/10 text-success border-success/25"
                            : "bg-surface-subtle text-text-muted border-border"
                        )}
                      >
                        {cust.isActive ? "Active" : "Inactive"}
                      </span>
                    </div>
                  </li>
                ))}
              </ul>

              <div className="px-6 py-4 border-t border-border-subtle flex items-center justify-between gap-4">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  disabled={loading || data.pagination.page <= 1}
                  onClick={() => handlePageChange(data.pagination.page - 1)}
                  leftIcon={<ChevronLeft className="w-4 h-4" aria-hidden="true" />}
                >
                  Previous
                </Button>
                <span className="text-xs text-text-muted tabular-nums">
                  Page {data.pagination.page} of {data.pagination.totalPages}
                </span>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  disabled={
                    loading || data.pagination.page >= data.pagination.totalPages
                  }
                  onClick={() => handlePageChange(data.pagination.page + 1)}
                  rightIcon={<ChevronRight className="w-4 h-4" aria-hidden="true" />}
                >
                  Next
                </Button>
              </div>
            </>
          )}
        </section>
      ) : null}
    </div>
  );
}
