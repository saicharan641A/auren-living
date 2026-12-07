"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  AlertCircle,
  AlertTriangle,
  Boxes,
  CheckCircle2,
  Package,
  RefreshCw,
  ShoppingBag,
  Users,
} from "lucide-react";
import { Button } from "@/components/ui/Button";
import {
  getAdminDashboardOverview,
  type DashboardOverviewResponse,
  type OrderStatus,
  type PaymentStatus,
} from "@/lib/admin-api";
import { ApiClientError, paiseToRupees } from "@/lib/api";
import { formatCurrency } from "@/lib/currency";
import { cn } from "@/lib/utils";
import { RevenueAnalyticsSection } from "./RevenueAnalyticsSection";
import { OrderAnalyticsSection } from "./OrderAnalyticsSection";
import { InventoryAnalyticsSection } from "./InventoryAnalyticsSection";
import { CustomerAnalyticsSection } from "./CustomerAnalyticsSection";
import { AnalyticsExportSection } from "./AnalyticsExportSection";

const ORDER_STATUS_LABELS: Record<OrderStatus, string> = {
  awaiting_payment: "Awaiting Payment",
  placed: "Placed",
  confirmed: "Confirmed",
  processing: "Processing",
  shipped: "Shipped",
  delivered: "Delivered",
  cancelled: "Cancelled",
  expired: "Expired",
  manual_review: "Manual Review",
};

const PAYMENT_STATUS_LABELS: Record<PaymentStatus, string> = {
  awaiting_initiation: "Awaiting Initiation",
  cod_pending: "COD Pending",
  paid: "Paid",
  failed: "Failed",
  expired: "Expired",
  paid_after_expiry: "Paid After Expiry",
};

const PAYMENT_METHOD_LABELS: Record<string, string> = {
  card: "Card",
  upi: "UPI",
  cod: "COD",
};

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
    case "cod_pending":
    case "awaiting_initiation":
      return "bg-surface-subtle text-text-muted border-border";
    case "paid_after_expiry":
      return "bg-warning/15 text-warning border-warning/30";
    case "failed":
    case "expired":
      return "bg-error/10 text-error border-error/25";
    default:
      return "bg-surface-subtle text-text-muted border-border";
  }
}

function OverviewSkeleton() {
  return (
    <div className="space-y-8" aria-busy="true" aria-label="Loading dashboard overview">
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-5 gap-4">
        {Array.from({ length: 5 }).map((_, idx) => (
          <div
            key={idx}
            className="bg-surface border border-border rounded-[var(--radius-card)] p-5 animate-pulse"
          >
            <div className="h-3 w-24 bg-surface-subtle rounded mb-4" />
            <div className="h-8 w-16 bg-surface-subtle rounded mb-2" />
            <div className="h-3 w-32 bg-surface-subtle rounded" />
          </div>
        ))}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {Array.from({ length: 2 }).map((_, idx) => (
          <div
            key={idx}
            className="bg-surface border border-border rounded-[var(--radius-card)] p-6 animate-pulse space-y-3"
          >
            <div className="h-5 w-44 bg-surface-subtle rounded mb-4" />
            {Array.from({ length: 5 }).map((__, rowIdx) => (
              <div key={rowIdx} className="h-4 w-full bg-surface-subtle rounded" />
            ))}
          </div>
        ))}
      </div>

      <div className="bg-surface border border-border rounded-[var(--radius-card)] p-6 animate-pulse space-y-3">
        <div className="h-5 w-40 bg-surface-subtle rounded mb-4" />
        {Array.from({ length: 4 }).map((_, idx) => (
          <div key={idx} className="h-10 w-full bg-surface-subtle rounded" />
        ))}
      </div>
    </div>
  );
}

export function AdminDashboardOverviewClient() {
  const [data, setData] = useState<DashboardOverviewResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const fetchOverview = useCallback(async (signal?: AbortSignal) => {
    try {
      const overview = await getAdminDashboardOverview(undefined, signal);
      if (signal?.aborted) return;
      setData(overview);
      setError(null);
    } catch (err) {
      if (signal?.aborted) return;
      const message =
        err instanceof ApiClientError
          ? err.message
          : "Unable to load dashboard overview. Please try again.";
      setError(message);
    } finally {
      if (!signal?.aborted) {
        setLoading(false);
      }
    }
  }, []);

  useEffect(() => {
    const controller = new AbortController();

    async function loadInitial() {
      await fetchOverview(controller.signal);
    }

    void loadInitial();
    return () => controller.abort();
  }, [fetchOverview]);

  const handleRetry = () => {
    setLoading(true);
    setError(null);
    void fetchOverview();
  };

  return (
    <div className="space-y-8">
      <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-4">
        <div>
          <p className="text-[11px] uppercase tracking-[0.22em] text-secondary font-medium mb-1">
            Operations Overview
          </p>
          <h2 className="font-heading text-2xl sm:text-3xl text-primary">
            Dashboard
          </h2>
          <p className="mt-1 text-sm text-text-muted">
            Live store snapshot across customers, orders, payment states, and catalog inventory.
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

      <AnalyticsExportSection />

      {loading && !data ? (
        <OverviewSkeleton />
      ) : error && !data ? (
        <div
          role="alert"
          className="bg-surface border border-error/30 rounded-[var(--radius-card)] shadow-[var(--shadow-card)] p-8 text-center max-w-lg"
        >
          <AlertCircle className="w-8 h-8 text-error mx-auto mb-3" aria-hidden="true" />
          <h3 className="font-heading text-xl text-primary mb-2">
            Failed to Load Dashboard
          </h3>
          <p className="text-sm text-text-muted mb-6">{error}</p>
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
        <>
          {error && (
            <div
              role="alert"
              className="flex items-center justify-between gap-4 p-4 text-sm text-error bg-error/5 border border-error/25 rounded-[var(--radius-input)]"
            >
              <div className="flex items-center gap-2.5">
                <AlertCircle className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span>{error}</span>
              </div>
              <Button type="button" variant="outline" size="sm" onClick={handleRetry}>
                Retry
              </Button>
            </div>
          )}

          {/* KPI Cards */}
          <section aria-label="Key store metrics">
            <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-5 gap-4">
              <div className="bg-surface border border-border rounded-[var(--radius-card)] shadow-[var(--shadow-subtle)] p-5">
                <div className="flex items-center justify-between gap-2 mb-3">
                  <span className="text-xs uppercase tracking-widest text-text-muted font-medium">
                    Total Customers
                  </span>
                  <Users className="w-4 h-4 text-secondary" aria-hidden="true" />
                </div>
                <p className="font-heading text-3xl text-primary">
                  {data.customers.total}
                </p>
                <p className="mt-2 text-xs text-text-muted">
                  {data.customers.active} active · {data.customers.inactive} inactive
                </p>
                <p className="mt-0.5 text-xs text-text-muted">
                  {data.customers.customerCount} customer · {data.customers.tradeCount} trade
                </p>
              </div>

              <div className="bg-surface border border-border rounded-[var(--radius-card)] shadow-[var(--shadow-subtle)] p-5">
                <div className="flex items-center justify-between gap-2 mb-3">
                  <span className="text-xs uppercase tracking-widest text-text-muted font-medium">
                    Total Orders
                  </span>
                  <ShoppingBag className="w-4 h-4 text-secondary" aria-hidden="true" />
                </div>
                <p className="font-heading text-3xl text-primary">
                  {data.orders.total}
                </p>
                <p className="mt-2 text-xs text-text-muted">
                  {data.orders.byPaymentStatus.paid} paid · {data.orders.byOrderStatus.delivered} delivered
                </p>
              </div>

              <div className="bg-surface border border-border rounded-[var(--radius-card)] shadow-[var(--shadow-subtle)] p-5">
                <div className="flex items-center justify-between gap-2 mb-3">
                  <span className="text-xs uppercase tracking-widest text-text-muted font-medium">
                    Published Products
                  </span>
                  <Package className="w-4 h-4 text-secondary" aria-hidden="true" />
                </div>
                <p className="font-heading text-3xl text-primary">
                  {data.catalog.publishedProducts}
                </p>
                <p className="mt-2 text-xs text-text-muted">
                  Active published catalog items
                </p>
              </div>

              <div className="bg-surface border border-border rounded-[var(--radius-card)] shadow-[var(--shadow-subtle)] p-5">
                <div className="flex items-center justify-between gap-2 mb-3">
                  <span className="text-xs uppercase tracking-widest text-text-muted font-medium">
                    Low-Stock Variants
                  </span>
                  <AlertTriangle
                    className={cn(
                      "w-4 h-4",
                      data.catalog.lowStockVariants > 0 ? "text-warning" : "text-secondary"
                    )}
                    aria-hidden="true"
                  />
                </div>
                <p className="font-heading text-3xl text-primary">
                  {data.catalog.lowStockVariants}
                </p>
                <p className="mt-2 text-xs text-text-muted">
                  Below {data.catalog.lowStockThreshold} units in stock
                </p>
              </div>

              <div className="bg-surface border border-border rounded-[var(--radius-card)] shadow-[var(--shadow-subtle)] p-5">
                <div className="flex items-center justify-between gap-2 mb-3">
                  <span className="text-xs uppercase tracking-widest text-text-muted font-medium">
                    Out-of-Stock Variants
                  </span>
                  <Boxes
                    className={cn(
                      "w-4 h-4",
                      data.catalog.outOfStockVariants > 0 ? "text-error" : "text-secondary"
                    )}
                    aria-hidden="true"
                  />
                </div>
                <p className="font-heading text-3xl text-primary">
                  {data.catalog.outOfStockVariants}
                </p>
                <p className="mt-2 text-xs text-text-muted">
                  Zero units available
                </p>
              </div>
            </div>
          </section>

          {/* Inventory Alert Summary */}
          <section
            aria-labelledby="inventory-alert-heading"
            className="bg-surface border border-border rounded-[var(--radius-card)] shadow-[var(--shadow-subtle)] p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4"
          >
            <div className="flex items-start gap-3">
              {data.catalog.lowStockVariants > 0 || data.catalog.outOfStockVariants > 0 ? (
                <AlertTriangle
                  className="w-5 h-5 text-warning shrink-0 mt-0.5"
                  aria-hidden="true"
                />
              ) : (
                <CheckCircle2
                  className="w-5 h-5 text-success shrink-0 mt-0.5"
                  aria-hidden="true"
                />
              )}
              <div>
                <h3
                  id="inventory-alert-heading"
                  className="font-heading text-lg text-primary"
                >
                  Inventory Stock Summary
                </h3>
                <p className="text-sm text-text-muted mt-0.5">
                  {data.catalog.outOfStockVariants} out-of-stock variants and{" "}
                  {data.catalog.lowStockVariants} low-stock variants (threshold:{" "}
                  {data.catalog.lowStockThreshold} units).
                </p>
              </div>
            </div>
            <Link
              href="/admin/inventory"
              className="inline-flex items-center justify-center shrink-0 h-9 px-4 text-[11px] uppercase tracking-widest font-medium border border-border rounded-[var(--radius-btn)] text-primary hover:bg-surface-subtle transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
            >
              View Inventory
            </Link>
          </section>

          {/* Revenue Analytics */}
          <RevenueAnalyticsSection />

          {/* Order Analytics */}
          <OrderAnalyticsSection />

          {/* Inventory Analytics */}
          <InventoryAnalyticsSection />

          {/* Customer Analytics */}
          <CustomerAnalyticsSection />

          {/* Status Breakdowns */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <section
              aria-labelledby="order-status-heading"
              className="bg-surface border border-border rounded-[var(--radius-card)] shadow-[var(--shadow-subtle)] p-6"
            >
              <h3
                id="order-status-heading"
                className="font-heading text-lg text-primary mb-4"
              >
                Orders by Fulfilment Status
              </h3>
              <dl className="divide-y divide-border-subtle">
                {(Object.keys(data.orders.byOrderStatus) as OrderStatus[]).map(
                  (statusKey) => (
                    <div
                      key={statusKey}
                      className="py-2.5 flex items-center justify-between gap-4 text-sm"
                    >
                      <dt className="text-text-main">
                        {ORDER_STATUS_LABELS[statusKey] ?? statusKey}
                      </dt>
                      <dd className="font-medium text-primary tabular-nums">
                        {data.orders.byOrderStatus[statusKey]}
                      </dd>
                    </div>
                  )
                )}
              </dl>
            </section>

            <section
              aria-labelledby="payment-status-heading"
              className="bg-surface border border-border rounded-[var(--radius-card)] shadow-[var(--shadow-subtle)] p-6"
            >
              <h3
                id="payment-status-heading"
                className="font-heading text-lg text-primary mb-4"
              >
                Orders by Payment Status
              </h3>
              <dl className="divide-y divide-border-subtle">
                {(Object.keys(data.orders.byPaymentStatus) as PaymentStatus[]).map(
                  (paymentKey) => (
                    <div
                      key={paymentKey}
                      className="py-2.5 flex items-center justify-between gap-4 text-sm"
                    >
                      <dt className="text-text-main">
                        {PAYMENT_STATUS_LABELS[paymentKey] ?? paymentKey}
                      </dt>
                      <dd className="font-medium text-primary tabular-nums">
                        {data.orders.byPaymentStatus[paymentKey]}
                      </dd>
                    </div>
                  )
                )}
              </dl>
            </section>
          </div>

          {/* Recent Orders & Recent Customers */}
          <div className="grid grid-cols-1 xl:grid-cols-3 gap-6">
            <section
              aria-labelledby="recent-orders-heading"
              className="xl:col-span-2 bg-surface border border-border rounded-[var(--radius-card)] shadow-[var(--shadow-subtle)] overflow-hidden"
            >
              <div className="px-6 py-4 border-b border-border-subtle flex items-center justify-between gap-4">
                <h3
                  id="recent-orders-heading"
                  className="font-heading text-lg text-primary"
                >
                  Recent Orders
                </h3>
                <Link
                  href="/admin/orders"
                  className="text-xs uppercase tracking-widest text-secondary hover:text-primary transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
                >
                  All Orders
                </Link>
              </div>

              {data.recentOrders.length === 0 ? (
                <div className="p-8 text-center text-sm text-text-muted">
                  No orders have been placed yet.
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse">
                    <thead>
                      <tr className="border-b border-border-subtle bg-surface-subtle/50 text-[11px] uppercase tracking-widest text-text-muted">
                        <th scope="col" className="py-3 px-6 font-medium">
                          Reference
                        </th>
                        <th scope="col" className="py-3 px-4 font-medium">
                          Customer
                        </th>
                        <th scope="col" className="py-3 px-4 font-medium">
                          Fulfilment
                        </th>
                        <th scope="col" className="py-3 px-4 font-medium">
                          Payment
                        </th>
                        <th scope="col" className="py-3 px-4 font-medium text-right">
                          Total
                        </th>
                        <th scope="col" className="py-3 px-6 font-medium text-right">
                          Placed
                        </th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-border-subtle text-sm">
                      {data.recentOrders.map((order) => (
                        <tr key={order.id} className="hover:bg-surface-subtle/30">
                          <td className="py-3.5 px-6 font-medium text-primary whitespace-nowrap">
                            {order.orderReference}
                          </td>
                          <td className="py-3.5 px-4">
                            <p className="text-text-main font-medium">
                              {order.customerName}
                            </p>
                            <p className="text-xs text-text-muted">
                              {order.customerEmail}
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
                            <span className="ml-2 text-xs text-text-muted">
                              {PAYMENT_METHOD_LABELS[order.paymentMethod] ??
                                order.paymentMethod}
                            </span>
                          </td>
                          <td className="py-3.5 px-4 text-right font-medium text-primary whitespace-nowrap tabular-nums">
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
              )}
            </section>

            <section
              aria-labelledby="recent-customers-heading"
              className="bg-surface border border-border rounded-[var(--radius-card)] shadow-[var(--shadow-subtle)] overflow-hidden"
            >
              <div className="px-6 py-4 border-b border-border-subtle flex items-center justify-between gap-4">
                <h3
                  id="recent-customers-heading"
                  className="font-heading text-lg text-primary"
                >
                  Recent Customers
                </h3>
                <Link
                  href="/admin/customers"
                  className="text-xs uppercase tracking-widest text-secondary hover:text-primary transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
                >
                  All Customers
                </Link>
              </div>

              {data.recentCustomers.length === 0 ? (
                <div className="p-8 text-center text-sm text-text-muted">
                  No registered customers yet.
                </div>
              ) : (
                <ul className="divide-y divide-border-subtle">
                  {data.recentCustomers.map((customer) => (
                    <li key={customer.id} className="px-6 py-4">
                      <div className="flex items-start justify-between gap-3">
                        <div className="min-w-0">
                          <p className="text-sm font-medium text-primary truncate">
                            {customer.firstName} {customer.lastName}
                          </p>
                          <p className="text-xs text-text-muted truncate">
                            {customer.email}
                          </p>
                          {customer.studioName && (
                            <p className="text-xs text-secondary truncate mt-0.5">
                              {customer.studioName}
                            </p>
                          )}
                        </div>
                        <div className="flex flex-col items-end gap-1 shrink-0">
                          <span className="inline-flex items-center px-2 py-0.5 text-[11px] uppercase tracking-wider font-medium bg-surface-subtle text-primary border border-border rounded-[var(--radius-badge)]">
                            {customer.role}
                          </span>
                          <span
                            className={cn(
                              "text-[11px]",
                              customer.isActive ? "text-success" : "text-text-muted"
                            )}
                          >
                            {customer.isActive ? "Active" : "Inactive"}
                          </span>
                        </div>
                      </div>
                      <p className="mt-2 text-[11px] text-text-muted">
                        Joined {formatDateTime(customer.createdAt)}
                      </p>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          </div>
        </>
      ) : null}
    </div>
  );
}
