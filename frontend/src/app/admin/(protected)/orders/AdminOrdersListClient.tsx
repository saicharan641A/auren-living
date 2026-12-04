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
  getAdminOrders,
  type AdminListOrdersQuery,
  type AdminListOrdersResponse,
  type OrderStatus,
  type PaymentStatus,
} from "@/lib/admin-api";
import { ApiClientError, paiseToRupees } from "@/lib/api";
import { formatCurrency } from "@/lib/currency";
import { cn } from "@/lib/utils";

const ORDER_STATUS_OPTIONS: Array<{ value: OrderStatus; label: string }> = [
  { value: "awaiting_payment", label: "Awaiting Payment" },
  { value: "placed", label: "Placed" },
  { value: "confirmed", label: "Confirmed" },
  { value: "processing", label: "Processing" },
  { value: "shipped", label: "Shipped" },
  { value: "delivered", label: "Delivered" },
  { value: "cancelled", label: "Cancelled" },
  { value: "expired", label: "Expired" },
  { value: "manual_review", label: "Manual Review" },
];

const PAYMENT_STATUS_OPTIONS: Array<{ value: PaymentStatus; label: string }> = [
  { value: "awaiting_initiation", label: "Awaiting Initiation" },
  { value: "cod_pending", label: "COD Pending" },
  { value: "paid", label: "Paid" },
  { value: "failed", label: "Failed" },
  { value: "expired", label: "Expired" },
  { value: "paid_after_expiry", label: "Paid After Expiry" },
];

const ORDER_STATUS_LABELS: Record<OrderStatus, string> = Object.fromEntries(
  ORDER_STATUS_OPTIONS.map((o) => [o.value, o.label])
) as Record<OrderStatus, string>;

const PAYMENT_STATUS_LABELS: Record<PaymentStatus, string> = Object.fromEntries(
  PAYMENT_STATUS_OPTIONS.map((o) => [o.value, o.label])
) as Record<PaymentStatus, string>;

const DEFAULT_LIMIT = 20;

function formatDateTime(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return new Intl.DateTimeFormat("en-IN", {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(date);
}

function getOrderStatusBadgeClass(status: OrderStatus): string {
  switch (status) {
    case "delivered":
    case "confirmed":
      return "bg-success/10 text-success border-success/25";
    case "placed":
    case "processing":
    case "shipped":
      return "bg-accent/15 text-primary border-accent/30";
    case "manual_review":
      return "bg-warning/15 text-warning border-warning/30";
    case "cancelled":
    case "expired":
      return "bg-error/10 text-error border-error/25";
    default:
      return "bg-surface-subtle text-text-muted border-border";
  }
}

function getPaymentStatusBadgeClass(status: PaymentStatus): string {
  switch (status) {
    case "paid":
      return "bg-success/10 text-success border-success/25";
    case "paid_after_expiry":
      return "bg-warning/15 text-warning border-warning/30";
    case "failed":
    case "expired":
      return "bg-error/10 text-error border-error/25";
    default:
      return "bg-surface-subtle text-text-muted border-border";
  }
}

export function AdminOrdersListClient() {
  const [orderReference, setOrderReference] = useState("");
  const [customerEmail, setCustomerEmail] = useState("");
  const [orderStatus, setOrderStatus] = useState<OrderStatus | "">("");
  const [paymentStatus, setPaymentStatus] = useState<PaymentStatus | "">("");
  const [fromDate, setFromDate] = useState("");
  const [toDate, setToDate] = useState("");
  const [sortBy, setSortBy] = useState<"createdAt" | "totalPaise">("createdAt");
  const [sortOrder, setSortOrder] = useState<"asc" | "desc">("desc");
  const [validationError, setValidationError] = useState<string | null>(null);

  const [appliedQuery, setAppliedQuery] = useState<AdminListOrdersQuery>({
    page: 1,
    limit: DEFAULT_LIMIT,
    sortBy: "createdAt",
    sortOrder: "desc",
  });

  const [data, setData] = useState<AdminListOrdersResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [apiError, setApiError] = useState<string | null>(null);

  const abortControllerRef = useRef<AbortController | null>(null);
  const requestSeqRef = useRef(0);

  const fetchOrders = useCallback(async (query: AdminListOrdersQuery) => {
    abortControllerRef.current?.abort();
    const controller = new AbortController();
    abortControllerRef.current = controller;
    const seq = ++requestSeqRef.current;

    try {
      const response = await getAdminOrders(query, controller.signal);
      if (controller.signal.aborted || seq !== requestSeqRef.current) return;
      setData(response);
      setApiError(null);
    } catch (err) {
      if (controller.signal.aborted || seq !== requestSeqRef.current) return;
      const message =
        err instanceof ApiClientError
          ? err.message
          : "Unable to load orders. Please try again.";
      setApiError(message);
    } finally {
      if (!controller.signal.aborted && seq === requestSeqRef.current) {
        setLoading(false);
      }
    }
  }, []);

  useEffect(() => {
    async function init() {
      await fetchOrders({
        page: 1,
        limit: DEFAULT_LIMIT,
        sortBy: "createdAt",
        sortOrder: "desc",
      });
    }
    void init();
    return () => {
      abortControllerRef.current?.abort();
    };
  }, [fetchOrders]);

  const handleApplyFilters = (e: React.FormEvent) => {
    e.preventDefault();
    if (fromDate && toDate && new Date(fromDate) > new Date(toDate)) {
      setValidationError("From date cannot be later than To date.");
      return;
    }

    setValidationError(null);
    const nextQuery: AdminListOrdersQuery = {
      ...(orderReference.trim() ? { orderReference: orderReference.trim() } : {}),
      ...(customerEmail.trim() ? { customerEmail: customerEmail.trim() } : {}),
      ...(orderStatus ? { orderStatus } : {}),
      ...(paymentStatus ? { paymentStatus } : {}),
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
    void fetchOrders(nextQuery);
  };

  const handleResetFilters = () => {
    setOrderReference("");
    setCustomerEmail("");
    setOrderStatus("");
    setPaymentStatus("");
    setFromDate("");
    setToDate("");
    setSortBy("createdAt");
    setSortOrder("desc");
    setValidationError(null);

    const resetQuery: AdminListOrdersQuery = {
      page: 1,
      limit: DEFAULT_LIMIT,
      sortBy: "createdAt",
      sortOrder: "desc",
    };
    setAppliedQuery(resetQuery);
    setLoading(true);
    setApiError(null);
    void fetchOrders(resetQuery);
  };

  const handlePageChange = (nextPage: number) => {
    const nextQuery: AdminListOrdersQuery = {
      ...appliedQuery,
      page: nextPage,
    };
    setAppliedQuery(nextQuery);
    setLoading(true);
    setApiError(null);
    void fetchOrders(nextQuery);
  };

  const handleRetry = () => {
    setLoading(true);
    setApiError(null);
    void fetchOrders(appliedQuery);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-4">
        <div>
          <p className="text-[11px] uppercase tracking-[0.22em] text-secondary font-medium mb-1">
            Order Management
          </p>
          <h2 className="font-heading text-2xl sm:text-3xl text-primary">Orders</h2>
          <p className="mt-1 text-sm text-text-muted">
            Search, filter, and inspect customer orders.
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
        aria-label="Order filters"
        className="bg-surface border border-border rounded-[var(--radius-card)] shadow-[var(--shadow-subtle)] p-5"
      >
        <form onSubmit={handleApplyFilters} className="space-y-4" noValidate>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div>
              <label
                htmlFor="filter-order-ref"
                className="block text-[11px] uppercase tracking-widest text-text-muted font-medium mb-1.5"
              >
                Order Reference
              </label>
              <div className="relative">
                <Search
                  className="w-3.5 h-3.5 text-text-muted absolute left-3 top-1/2 -translate-y-1/2"
                  aria-hidden="true"
                />
                <input
                  id="filter-order-ref"
                  type="text"
                  maxLength={40}
                  value={orderReference}
                  onChange={(e) => setOrderReference(e.target.value)}
                  placeholder="AUR-2026-..."
                  className="w-full h-10 pl-8 pr-3 bg-surface border border-border rounded-[var(--radius-input)] text-sm text-text-main placeholder:text-text-muted/60 focus:outline-none focus:border-primary focus:ring-2 focus:ring-accent/40"
                />
              </div>
            </div>

            <div>
              <label
                htmlFor="filter-customer-email"
                className="block text-[11px] uppercase tracking-widest text-text-muted font-medium mb-1.5"
              >
                Customer Email
              </label>
              <input
                id="filter-customer-email"
                type="email"
                maxLength={254}
                value={customerEmail}
                onChange={(e) => setCustomerEmail(e.target.value)}
                placeholder="customer@example.com"
                className="w-full h-10 px-3 bg-surface border border-border rounded-[var(--radius-input)] text-sm text-text-main placeholder:text-text-muted/60 focus:outline-none focus:border-primary focus:ring-2 focus:ring-accent/40"
              />
            </div>

            <div>
              <label
                htmlFor="filter-order-status"
                className="block text-[11px] uppercase tracking-widest text-text-muted font-medium mb-1.5"
              >
                Order Status
              </label>
              <select
                id="filter-order-status"
                value={orderStatus}
                onChange={(e) => setOrderStatus(e.target.value as OrderStatus | "")}
                className="w-full h-10 px-3 bg-surface border border-border rounded-[var(--radius-input)] text-sm text-text-main focus:outline-none focus:border-primary focus:ring-2 focus:ring-accent/40"
              >
                <option value="">All Statuses</option>
                {ORDER_STATUS_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label
                htmlFor="filter-payment-status"
                className="block text-[11px] uppercase tracking-widest text-text-muted font-medium mb-1.5"
              >
                Payment Status
              </label>
              <select
                id="filter-payment-status"
                value={paymentStatus}
                onChange={(e) => setPaymentStatus(e.target.value as PaymentStatus | "")}
                className="w-full h-10 px-3 bg-surface border border-border rounded-[var(--radius-input)] text-sm text-text-main focus:outline-none focus:border-primary focus:ring-2 focus:ring-accent/40"
              >
                <option value="">All Payment States</option>
                {PAYMENT_STATUS_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 items-end">
            <div>
              <label
                htmlFor="filter-from-date"
                className="block text-[11px] uppercase tracking-widest text-text-muted font-medium mb-1.5"
              >
                From Date
              </label>
              <input
                id="filter-from-date"
                type="date"
                value={fromDate}
                onChange={(e) => setFromDate(e.target.value)}
                className="w-full h-10 px-3 bg-surface border border-border rounded-[var(--radius-input)] text-sm text-text-main focus:outline-none focus:border-primary focus:ring-2 focus:ring-accent/40"
              />
            </div>

            <div>
              <label
                htmlFor="filter-to-date"
                className="block text-[11px] uppercase tracking-widest text-text-muted font-medium mb-1.5"
              >
                To Date
              </label>
              <input
                id="filter-to-date"
                type="date"
                value={toDate}
                onChange={(e) => setToDate(e.target.value)}
                className="w-full h-10 px-3 bg-surface border border-border rounded-[var(--radius-input)] text-sm text-text-main focus:outline-none focus:border-primary focus:ring-2 focus:ring-accent/40"
              />
            </div>

            <div>
              <label
                htmlFor="filter-sort"
                className="block text-[11px] uppercase tracking-widest text-text-muted font-medium mb-1.5"
              >
                Sort By
              </label>
              <div className="flex gap-2">
                <select
                  id="filter-sort"
                  value={sortBy}
                  onChange={(e) =>
                    setSortBy(e.target.value as "createdAt" | "totalPaise")
                  }
                  className="flex-1 h-10 px-3 bg-surface border border-border rounded-[var(--radius-input)] text-sm text-text-main focus:outline-none focus:border-primary focus:ring-2 focus:ring-accent/40"
                >
                  <option value="createdAt">Created Date</option>
                  <option value="totalPaise">Order Total</option>
                </select>
                <select
                  aria-label="Sort order"
                  value={sortOrder}
                  onChange={(e) => setSortOrder(e.target.value as "asc" | "desc")}
                  className="w-28 h-10 px-3 bg-surface border border-border rounded-[var(--radius-input)] text-sm text-text-main focus:outline-none focus:border-primary focus:ring-2 focus:ring-accent/40"
                >
                  <option value="desc">Desc</option>
                  <option value="asc">Asc</option>
                </select>
              </div>
            </div>

            <div className="flex items-center gap-2">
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
            <div
              role="alert"
              className="flex items-center gap-2 p-3 text-xs text-error bg-error/5 border border-error/25 rounded-[var(--radius-input)]"
            >
              <AlertCircle className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>{validationError}</span>
            </div>
          )}
        </form>
      </section>

      {/* Results */}
      {loading && !data ? (
        <div
          className="bg-surface border border-border rounded-[var(--radius-card)] p-6 space-y-3 animate-pulse"
          aria-busy="true"
          aria-label="Loading orders"
        >
          {Array.from({ length: 6 }).map((_, idx) => (
            <div key={idx} className="h-10 w-full bg-surface-subtle rounded" />
          ))}
        </div>
      ) : apiError && !data ? (
        <div
          role="alert"
          className="bg-surface border border-error/30 rounded-[var(--radius-card)] shadow-[var(--shadow-card)] p-8 text-center max-w-lg"
        >
          <AlertCircle className="w-8 h-8 text-error mx-auto mb-3" aria-hidden="true" />
          <h3 className="font-heading text-xl text-primary mb-2">
            Failed to Load Orders
          </h3>
          <p className="text-sm text-text-muted mb-6">{apiError}</p>
          <Button
            type="button"
            variant="primary"
            size="md"
            onClick={handleRetry}
            leftIcon={<RefreshCw className="w-4 h-4" aria-hidden="true" />}
          >
            Retry
          </Button>
        </div>
      ) : data ? (
        <section
          aria-label="Orders list"
          className="bg-surface border border-border rounded-[var(--radius-card)] shadow-[var(--shadow-subtle)] overflow-hidden"
        >
          {apiError && (
            <div
              role="alert"
              className="m-4 flex items-center justify-between gap-3 p-3 text-xs text-error bg-error/5 border border-error/25 rounded-[var(--radius-input)]"
            >
              <span>{apiError}</span>
              <Button type="button" variant="outline" size="sm" onClick={handleRetry}>
                Retry
              </Button>
            </div>
          )}

          <div className="px-6 py-3.5 border-b border-border-subtle flex items-center justify-between text-xs text-text-muted">
            <span>
              Total matching orders:{" "}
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
              No orders match your current filters.
            </div>
          ) : (
            <>
              {/* Desktop/Tablet Table */}
              <div className="hidden md:block overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-border-subtle bg-surface-subtle/40 text-[11px] uppercase tracking-widest text-text-muted">
                      <th scope="col" className="py-3 px-6 font-medium">
                        Order Reference
                      </th>
                      <th scope="col" className="py-3 px-4 font-medium">
                        Customer
                      </th>
                      <th scope="col" className="py-3 px-4 font-medium">
                        Order Status
                      </th>
                      <th scope="col" className="py-3 px-4 font-medium">
                        Payment Status
                      </th>
                      <th scope="col" className="py-3 px-4 font-medium">
                        Method
                      </th>
                      <th scope="col" className="py-3 px-4 font-medium text-right">
                        Total
                      </th>
                      <th scope="col" className="py-3 px-6 font-medium text-right">
                        Created
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border-subtle text-sm">
                    {data.items.map((order) => (
                      <tr key={order.id} className="hover:bg-surface-subtle/30">
                        <td className="py-3.5 px-6 whitespace-nowrap">
                          <Link
                            href={`/admin/orders/${encodeURIComponent(order.orderReference)}`}
                            className="font-medium text-primary underline underline-offset-4 decoration-border hover:decoration-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
                          >
                            {order.orderReference}
                          </Link>
                        </td>
                        <td className="py-3.5 px-4">
                          <p className="text-text-main font-medium">
                            {order.customer.firstName} {order.customer.lastName}
                          </p>
                          <p className="text-xs text-text-muted">
                            {order.customer.email}
                          </p>
                        </td>
                        <td className="py-3.5 px-4 whitespace-nowrap">
                          <span
                            className={cn(
                              "inline-flex items-center px-2.5 py-0.5 text-xs font-medium border rounded-[var(--radius-badge)]",
                              getOrderStatusBadgeClass(order.orderStatus)
                            )}
                          >
                            {ORDER_STATUS_LABELS[order.orderStatus] ?? order.orderStatus}
                          </span>
                        </td>
                        <td className="py-3.5 px-4 whitespace-nowrap">
                          <span
                            className={cn(
                              "inline-flex items-center px-2.5 py-0.5 text-xs font-medium border rounded-[var(--radius-badge)]",
                              getPaymentStatusBadgeClass(order.paymentStatus)
                            )}
                          >
                            {PAYMENT_STATUS_LABELS[order.paymentStatus] ??
                              order.paymentStatus}
                          </span>
                        </td>
                        <td className="py-3.5 px-4 whitespace-nowrap text-xs uppercase text-text-muted">
                          {order.paymentMethod}
                        </td>
                        <td className="py-3.5 px-4 text-right font-medium text-primary tabular-nums whitespace-nowrap">
                          {formatCurrency(
                            paiseToRupees(order.totalPaise),
                            order.currency
                          )}
                        </td>
                        <td className="py-3.5 px-6 text-right text-xs text-text-muted whitespace-nowrap">
                          {formatDateTime(order.createdAt)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              {/* Mobile Cards */}
              <ul className="md:hidden divide-y divide-border-subtle">
                {data.items.map((order) => (
                  <li key={order.id} className="p-4 space-y-2 text-sm">
                    <div className="flex items-center justify-between gap-2">
                      <Link
                        href={`/admin/orders/${encodeURIComponent(order.orderReference)}`}
                        className="font-medium text-primary underline underline-offset-4 decoration-border"
                      >
                        {order.orderReference}
                      </Link>
                      <span className="font-medium text-primary tabular-nums">
                        {formatCurrency(
                          paiseToRupees(order.totalPaise),
                          order.currency
                        )}
                      </span>
                    </div>
                    <p className="text-xs text-text-muted">
                      {order.customer.firstName} {order.customer.lastName} ·{" "}
                      {order.customer.email}
                    </p>
                    <div className="flex flex-wrap items-center gap-2">
                      <span
                        className={cn(
                          "inline-flex items-center px-2 py-0.5 text-[11px] font-medium border rounded-[var(--radius-badge)]",
                          getOrderStatusBadgeClass(order.orderStatus)
                        )}
                      >
                        {ORDER_STATUS_LABELS[order.orderStatus] ?? order.orderStatus}
                      </span>
                      <span
                        className={cn(
                          "inline-flex items-center px-2 py-0.5 text-[11px] font-medium border rounded-[var(--radius-badge)]",
                          getPaymentStatusBadgeClass(order.paymentStatus)
                        )}
                      >
                        {PAYMENT_STATUS_LABELS[order.paymentStatus] ??
                          order.paymentStatus}
                      </span>
                      <span className="text-xs uppercase text-text-muted">
                        {order.paymentMethod}
                      </span>
                    </div>
                    <p className="text-[11px] text-text-muted">
                      {formatDateTime(order.createdAt)}
                    </p>
                  </li>
                ))}
              </ul>

              {/* Pagination */}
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
