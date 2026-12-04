"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import { AlertCircle, CreditCard, RefreshCw, ShoppingBag } from "lucide-react";
import { Button } from "@/components/ui/Button";
import {
  getAdminDashboardOrders,
  type DashboardOrdersQuery,
  type DashboardOrdersResponse,
  type OrderStatus,
  type PaymentStatus,
} from "@/lib/admin-api";
import { ApiClientError, paiseToRupees } from "@/lib/api";
import { formatCurrency } from "@/lib/currency";
import { cn } from "@/lib/utils";

const MAX_DATE_RANGE_DAYS = 366;
const MS_PER_DAY = 24 * 60 * 60 * 1000;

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

function formatDateTime(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return new Intl.DateTimeFormat("en-IN", {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(date);
}

function validateOrderDateRange(fromDate: string, toDate: string): string | null {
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

export function OrderAnalyticsSection() {
  const [fromDate, setFromDate] = useState("");
  const [toDate, setToDate] = useState("");
  const [orderStatus, setOrderStatus] = useState<OrderStatus | "">("");
  const [paymentStatus, setPaymentStatus] = useState<PaymentStatus | "">("");
  const [validationError, setValidationError] = useState<string | null>(null);

  const [appliedQuery, setAppliedQuery] = useState<DashboardOrdersQuery>({});
  const [data, setData] = useState<DashboardOrdersResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [apiError, setApiError] = useState<string | null>(null);

  const abortControllerRef = useRef<AbortController | null>(null);
  const requestSeqRef = useRef(0);

  const loadOrderAnalytics = useCallback(async (query: DashboardOrdersQuery) => {
    abortControllerRef.current?.abort();
    const controller = new AbortController();
    abortControllerRef.current = controller;
    const seq = ++requestSeqRef.current;

    try {
      const response = await getAdminDashboardOrders(query, controller.signal);
      if (controller.signal.aborted || seq !== requestSeqRef.current) return;
      setData(response);
      setApiError(null);
    } catch (err) {
      if (controller.signal.aborted || seq !== requestSeqRef.current) return;
      const message =
        err instanceof ApiClientError
          ? err.message
          : "Unable to load order analytics. Please try again.";
      setApiError(message);
    } finally {
      if (!controller.signal.aborted && seq === requestSeqRef.current) {
        setLoading(false);
      }
    }
  }, []);

  useEffect(() => {
    async function init() {
      await loadOrderAnalytics({});
    }
    void init();
    return () => {
      abortControllerRef.current?.abort();
    };
  }, [loadOrderAnalytics]);

  const handleApply = (e: React.FormEvent) => {
    e.preventDefault();
    const err = validateOrderDateRange(fromDate, toDate);
    if (err) {
      setValidationError(err);
      return;
    }

    setValidationError(null);
    const nextQuery: DashboardOrdersQuery = {
      ...(fromDate ? { fromDate } : {}),
      ...(toDate ? { toDate } : {}),
      ...(orderStatus ? { orderStatus } : {}),
      ...(paymentStatus ? { paymentStatus } : {}),
    };
    setAppliedQuery(nextQuery);
    setLoading(true);
    setApiError(null);
    void loadOrderAnalytics(nextQuery);
  };

  const handleRetry = () => {
    setLoading(true);
    setApiError(null);
    void loadOrderAnalytics(appliedQuery);
  };

  return (
    <section
      aria-labelledby="order-analytics-heading"
      className="bg-surface border border-border rounded-[var(--radius-card)] shadow-[var(--shadow-subtle)] p-6 space-y-6"
    >
      <div className="flex flex-col xl:flex-row xl:items-end xl:justify-between gap-4">
        <div>
          <p className="text-[11px] uppercase tracking-[0.22em] text-secondary font-medium mb-1">
            Order & Payment Breakdown
          </p>
          <h3
            id="order-analytics-heading"
            className="font-heading text-xl sm:text-2xl text-primary"
          >
            Order Analytics
          </h3>
          <p className="mt-1 text-xs text-text-muted">
            Average order value is calculated strictly from eligible paid orders.
          </p>
        </div>

        <form
          onSubmit={handleApply}
          className="flex flex-wrap items-end gap-3"
          noValidate
        >
          <div>
            <label
              htmlFor="ord-from-date"
              className="block text-[11px] uppercase tracking-widest text-text-muted font-medium mb-1"
            >
              From Date
            </label>
            <input
              id="ord-from-date"
              type="date"
              value={fromDate}
              onChange={(e) => setFromDate(e.target.value)}
              className="h-9 px-3 bg-surface border border-border rounded-[var(--radius-input)] text-xs text-text-main focus:outline-none focus:border-primary focus:ring-2 focus:ring-accent/40"
            />
          </div>

          <div>
            <label
              htmlFor="ord-to-date"
              className="block text-[11px] uppercase tracking-widest text-text-muted font-medium mb-1"
            >
              To Date
            </label>
            <input
              id="ord-to-date"
              type="date"
              value={toDate}
              onChange={(e) => setToDate(e.target.value)}
              className="h-9 px-3 bg-surface border border-border rounded-[var(--radius-input)] text-xs text-text-main focus:outline-none focus:border-primary focus:ring-2 focus:ring-accent/40"
            />
          </div>

          <div>
            <label
              htmlFor="ord-status-filter"
              className="block text-[11px] uppercase tracking-widest text-text-muted font-medium mb-1"
            >
              Order Status
            </label>
            <select
              id="ord-status-filter"
              value={orderStatus}
              onChange={(e) => setOrderStatus(e.target.value as OrderStatus | "")}
              className="h-9 px-3 bg-surface border border-border rounded-[var(--radius-input)] text-xs text-text-main focus:outline-none focus:border-primary focus:ring-2 focus:ring-accent/40"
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
              htmlFor="ord-payment-filter"
              className="block text-[11px] uppercase tracking-widest text-text-muted font-medium mb-1"
            >
              Payment Status
            </label>
            <select
              id="ord-payment-filter"
              value={paymentStatus}
              onChange={(e) => setPaymentStatus(e.target.value as PaymentStatus | "")}
              className="h-9 px-3 bg-surface border border-border rounded-[var(--radius-input)] text-xs text-text-main focus:outline-none focus:border-primary focus:ring-2 focus:ring-accent/40"
            >
              <option value="">All Payment States</option>
              {PAYMENT_STATUS_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>
          </div>

          <Button type="submit" variant="primary" size="sm" isLoading={loading}>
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
                className="h-24 bg-surface-subtle rounded-[var(--radius-card)]"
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
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
            <div className="p-4 bg-surface-subtle/40 border border-border-subtle rounded-[var(--radius-card)]">
              <div className="flex items-center justify-between gap-2">
                <p className="text-[11px] uppercase tracking-widest text-text-muted">
                  Total Orders
                </p>
                <ShoppingBag className="w-3.5 h-3.5 text-secondary" aria-hidden="true" />
              </div>
              <p className="mt-1.5 font-heading text-2xl text-primary tabular-nums">
                {data.totalOrders}
              </p>
            </div>

            <div className="p-4 bg-surface-subtle/40 border border-border-subtle rounded-[var(--radius-card)]">
              <p className="text-[11px] uppercase tracking-widest text-text-muted">
                Paid vs Unpaid
              </p>
              <p className="mt-1.5 font-heading text-2xl text-primary tabular-nums">
                {data.paidVsUnpaid.paid} / {data.paidVsUnpaid.unpaid}
              </p>
              <p className="mt-1 text-xs text-text-muted">
                {data.paidVsUnpaid.paid} paid · {data.paidVsUnpaid.unpaid} unpaid
              </p>
            </div>

            <div className="p-4 bg-surface-subtle/40 border border-border-subtle rounded-[var(--radius-card)]">
              <div className="flex items-center justify-between gap-2">
                <p className="text-[11px] uppercase tracking-widest text-text-muted">
                  Online vs COD
                </p>
                <CreditCard className="w-3.5 h-3.5 text-secondary" aria-hidden="true" />
              </div>
              <p className="mt-1.5 font-heading text-2xl text-primary tabular-nums">
                {data.byPaymentMethod.online} / {data.byPaymentMethod.cod}
              </p>
              <p className="mt-1 text-xs text-text-muted">
                Card {data.byPaymentMethod.breakdown.card} · UPI{" "}
                {data.byPaymentMethod.breakdown.upi} · COD{" "}
                {data.byPaymentMethod.breakdown.cod}
              </p>
            </div>

            <div className="p-4 bg-surface-subtle/40 border border-border-subtle rounded-[var(--radius-card)]">
              <p className="text-[11px] uppercase tracking-widest text-text-muted">
                Eligible Paid Orders
              </p>
              <p className="mt-1.5 font-heading text-2xl text-primary tabular-nums">
                {data.eligiblePaidOrderCount}
              </p>
            </div>

            <div className="p-4 bg-surface-subtle/40 border border-border-subtle rounded-[var(--radius-card)]">
              <p className="text-[11px] uppercase tracking-widest text-text-muted">
                Avg Order Value (Paid)
              </p>
              <p className="mt-1.5 font-heading text-2xl text-primary tabular-nums">
                {formatCurrency(
                  paiseToRupees(data.averageOrderValuePaise),
                  "INR"
                )}
              </p>
            </div>
          </div>

          {/* Filtered Recent Orders */}
          <div className="border border-border-subtle rounded-[var(--radius-card)] overflow-hidden">
            <div className="px-4 py-3 bg-surface-subtle/40 border-b border-border-subtle flex items-center justify-between">
              <h4 className="text-xs uppercase tracking-widest font-medium text-primary">
                Filtered Order Summaries
              </h4>
              <span className="text-xs text-text-muted tabular-nums">
                Showing {data.recentOrders.length} of {data.totalOrders}
              </span>
            </div>

            {data.recentOrders.length === 0 ? (
              <div className="p-8 text-center text-sm text-text-muted">
                No orders match the selected filters.
              </div>
            ) : (
              <>
                {/* Desktop/Tablet Table */}
                <div className="hidden md:block overflow-x-auto">
                  <table className="w-full text-left border-collapse">
                    <thead>
                      <tr className="border-b border-border-subtle text-[11px] uppercase tracking-widest text-text-muted">
                        <th scope="col" className="py-3 px-4 font-medium">
                          Reference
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
                        <th scope="col" className="py-3 px-4 font-medium text-right">
                          Created
                        </th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-border-subtle text-sm">
                      {data.recentOrders.map((order) => (
                        <tr key={order.id} className="hover:bg-surface-subtle/30">
                          <td className="py-3 px-4 font-medium text-primary whitespace-nowrap">
                            {order.orderReference}
                          </td>
                          <td className="py-3 px-4">
                            <p className="text-text-main font-medium">
                              {order.customerName}
                            </p>
                            <p className="text-xs text-text-muted">
                              {order.customerEmail}
                            </p>
                          </td>
                          <td className="py-3 px-4 whitespace-nowrap text-xs text-text-main">
                            {ORDER_STATUS_LABELS[order.orderStatus] ?? order.orderStatus}
                          </td>
                          <td className="py-3 px-4 whitespace-nowrap text-xs text-text-main">
                            {PAYMENT_STATUS_LABELS[order.paymentStatus] ??
                              order.paymentStatus}
                          </td>
                          <td className="py-3 px-4 whitespace-nowrap text-xs uppercase text-text-muted">
                            {order.paymentMethod}
                          </td>
                          <td className="py-3 px-4 text-right font-medium text-primary tabular-nums whitespace-nowrap">
                            {formatCurrency(
                              paiseToRupees(order.totalPaise),
                              order.currency
                            )}
                          </td>
                          <td className="py-3 px-4 text-right text-xs text-text-muted whitespace-nowrap">
                            {formatDateTime(order.createdAt)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                {/* Mobile Cards */}
                <ul className="md:hidden divide-y divide-border-subtle">
                  {data.recentOrders.map((order) => (
                    <li key={order.id} className="p-4 space-y-2 text-sm">
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-medium text-primary">
                          {order.orderReference}
                        </span>
                        <span className="font-medium text-primary tabular-nums">
                          {formatCurrency(
                            paiseToRupees(order.totalPaise),
                            order.currency
                          )}
                        </span>
                      </div>
                      <p className="text-xs text-text-muted">
                        {order.customerName} · {order.customerEmail}
                      </p>
                      <div className="flex flex-wrap items-center gap-2 text-xs text-text-main">
                        <span className={cn("px-2 py-0.5 bg-surface-subtle rounded")}>
                          {ORDER_STATUS_LABELS[order.orderStatus] ?? order.orderStatus}
                        </span>
                        <span className={cn("px-2 py-0.5 bg-surface-subtle rounded")}>
                          {PAYMENT_STATUS_LABELS[order.paymentStatus] ??
                            order.paymentStatus}
                        </span>
                        <span className="uppercase text-text-muted">
                          {order.paymentMethod}
                        </span>
                      </div>
                      <p className="text-[11px] text-text-muted">
                        {formatDateTime(order.createdAt)}
                      </p>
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
