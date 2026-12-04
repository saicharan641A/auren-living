"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import {
  AlertCircle,
  ArrowLeft,
  CheckCircle2,
  Clock,
  Package,
  RefreshCw,
  Truck,
} from "lucide-react";
import { Button } from "@/components/ui/Button";
import {
  getAdminOrderActivity,
  getAdminOrderDetail,
  updateAdminOrderShipment,
  updateAdminOrderStatus,
  type AdminFulfilmentTargetStatus,
  type AdminOrderActivityDTO,
  type AdminOrderDetailResponse,
  type AdminOrderDTO,
  type OrderStatus,
  type PaymentStatus,
} from "@/lib/admin-api";
import { ApiClientError, paiseToRupees } from "@/lib/api";
import { formatCurrency } from "@/lib/currency";
import { cn } from "@/lib/utils";

const ALLOWED_ADMIN_ORDER_TRANSITIONS: Record<
  OrderStatus,
  readonly AdminFulfilmentTargetStatus[]
> = {
  awaiting_payment: [],
  placed: ["confirmed", "processing"],
  confirmed: ["processing", "shipped"],
  processing: ["shipped"],
  shipped: ["delivered"],
  delivered: [],
  cancelled: [],
  expired: [],
  manual_review: [],
};

const SHIPMENT_ELIGIBLE_STATUSES = new Set<OrderStatus>([
  "confirmed",
  "processing",
  "shipped",
  "delivered",
]);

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

function isPaymentEligibleForFulfilment(order: AdminOrderDTO): boolean {
  if (order.paymentStatus === "paid") return true;
  return order.paymentMethod === "cod" && order.paymentStatus === "cod_pending";
}

function formatDateTime(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return new Intl.DateTimeFormat("en-IN", {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(date);
}

function formatActivityChange(value: Record<string, unknown>): string {
  if (typeof value.orderStatus === "string") {
    return (
      ORDER_STATUS_LABELS[value.orderStatus as OrderStatus] ?? value.orderStatus
    );
  }
  if (value.shipment === null) {
    return "None";
  }
  if (value.shipment && typeof value.shipment === "object") {
    const s = value.shipment as { carrier?: string; trackingNumber?: string };
    if (s.carrier && s.trackingNumber) {
      return `${s.carrier} (${s.trackingNumber})`;
    }
  }
  return JSON.stringify(value);
}

export function AdminOrderDetailClient({
  orderReference,
}: {
  orderReference: string;
}) {
  const [detail, setDetail] = useState<AdminOrderDetailResponse | null>(null);
  const [activities, setActivities] = useState<AdminOrderActivityDTO[]>([]);
  const [loading, setLoading] = useState(true);
  const [notFound, setNotFound] = useState(false);
  const [apiError, setApiError] = useState<string | null>(null);

  // Status mutation state
  const [targetStatus, setTargetStatus] = useState<AdminFulfilmentTargetStatus | "">("");
  const [statusReason, setStatusReason] = useState("");
  const [statusNote, setStatusNote] = useState("");
  const [confirmingStatus, setConfirmingStatus] = useState(false);
  const [statusSaving, setStatusSaving] = useState(false);
  const [statusFeedback, setStatusFeedback] = useState<{
    type: "success" | "error";
    message: string;
  } | null>(null);

  // Shipment mutation state
  const [carrier, setCarrier] = useState("");
  const [trackingNumber, setTrackingNumber] = useState("");
  const [trackingUrl, setTrackingUrl] = useState("");
  const [estimatedDelivery, setEstimatedDelivery] = useState("");
  const [shipmentNotes, setShipmentNotes] = useState("");
  const [shipmentReason, setShipmentReason] = useState("");
  const [shipmentSaving, setShipmentSaving] = useState(false);
  const [shipmentFeedback, setShipmentFeedback] = useState<{
    type: "success" | "error";
    message: string;
  } | null>(null);

  const abortControllerRef = useRef<AbortController | null>(null);
  const requestSeqRef = useRef(0);

  const loadOrderData = useCallback(async () => {
    abortControllerRef.current?.abort();
    const controller = new AbortController();
    abortControllerRef.current = controller;
    const seq = ++requestSeqRef.current;

    try {
      const [orderRes, activityRes] = await Promise.all([
        getAdminOrderDetail(orderReference, controller.signal),
        getAdminOrderActivity(orderReference, controller.signal),
      ]);
      if (controller.signal.aborted || seq !== requestSeqRef.current) return;

      setDetail(orderRes);
      setActivities(activityRes.activities);
      setNotFound(false);
      setApiError(null);

      // Sync shipment form defaults from backend snapshot
      const s = orderRes.order.shipment;
      setCarrier(s?.carrier ?? "");
      setTrackingNumber(s?.trackingNumber ?? "");
      setTrackingUrl(s?.trackingUrl ?? "");
      setEstimatedDelivery(s?.estimatedDelivery ?? "");
      setShipmentNotes(s?.notes ?? "");
      setTargetStatus("");
      setConfirmingStatus(false);
    } catch (err) {
      if (controller.signal.aborted || seq !== requestSeqRef.current) return;
      if (err instanceof ApiClientError && err.statusCode === 404) {
        setNotFound(true);
        setApiError(err.message);
      } else {
        setApiError(
          err instanceof ApiClientError
            ? err.message
            : "Unable to load order details. Please try again."
        );
      }
    } finally {
      if (!controller.signal.aborted && seq === requestSeqRef.current) {
        setLoading(false);
      }
    }
  }, [orderReference]);

  useEffect(() => {
    async function init() {
      await loadOrderData();
    }
    void init();
    return () => {
      abortControllerRef.current?.abort();
    };
  }, [loadOrderData]);

  const handleRefresh = () => {
    setLoading(true);
    setApiError(null);
    void loadOrderData();
  };

  const handleStatusSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!detail || !targetStatus) return;

    const trimmedReason = statusReason.trim();
    if (trimmedReason.length < 3 || trimmedReason.length > 200) {
      setStatusFeedback({
        type: "error",
        message: "Reason must be between 3 and 200 characters.",
      });
      return;
    }

    if (!confirmingStatus) {
      setStatusFeedback(null);
      setConfirmingStatus(true);
      return;
    }

    setStatusSaving(true);
    setStatusFeedback(null);

    try {
      await updateAdminOrderStatus(detail.order.orderReference, {
        orderStatus: targetStatus,
        expectedCurrentStatus: detail.order.orderStatus,
        reason: trimmedReason,
        ...(statusNote.trim() ? { note: statusNote.trim() } : {}),
      });
      setStatusReason("");
      setStatusNote("");
      setConfirmingStatus(false);
      setStatusFeedback({
        type: "success",
        message: `Order status updated to ${ORDER_STATUS_LABELS[targetStatus]}.`,
      });
      await loadOrderData();
    } catch (err) {
      setConfirmingStatus(false);
      setStatusFeedback({
        type: "error",
        message:
          err instanceof ApiClientError
            ? err.message
            : "Unable to update order status.",
      });
    } finally {
      setStatusSaving(false);
    }
  };

  const handleShipmentSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!detail) return;

    const trimmedCarrier = carrier.trim();
    const trimmedTracking = trackingNumber.trim();
    const trimmedUrl = trackingUrl.trim();
    const trimmedReason = shipmentReason.trim();

    if (trimmedCarrier.length < 2 || trimmedCarrier.length > 100) {
      setShipmentFeedback({
        type: "error",
        message: "Carrier must be between 2 and 100 characters.",
      });
      return;
    }
    if (trimmedTracking.length < 2 || trimmedTracking.length > 120) {
      setShipmentFeedback({
        type: "error",
        message: "Tracking number must be between 2 and 120 characters.",
      });
      return;
    }
    if (
      trimmedUrl &&
      !trimmedUrl.startsWith("http://") &&
      !trimmedUrl.startsWith("https://")
    ) {
      setShipmentFeedback({
        type: "error",
        message: "Tracking URL must start with http:// or https://.",
      });
      return;
    }
    if (trimmedReason && (trimmedReason.length < 3 || trimmedReason.length > 200)) {
      setShipmentFeedback({
        type: "error",
        message: "Reason must be between 3 and 200 characters.",
      });
      return;
    }

    setShipmentSaving(true);
    setShipmentFeedback(null);

    try {
      await updateAdminOrderShipment(detail.order.orderReference, {
        carrier: trimmedCarrier,
        trackingNumber: trimmedTracking,
        ...(trimmedUrl ? { trackingUrl: trimmedUrl } : {}),
        ...(estimatedDelivery.trim()
          ? { estimatedDelivery: estimatedDelivery.trim() }
          : {}),
        ...(shipmentNotes.trim() ? { notes: shipmentNotes.trim() } : {}),
        ...(trimmedReason ? { reason: trimmedReason } : {}),
      });
      setShipmentReason("");
      setShipmentFeedback({
        type: "success",
        message: "Shipment details updated.",
      });
      await loadOrderData();
    } catch (err) {
      setShipmentFeedback({
        type: "error",
        message:
          err instanceof ApiClientError
            ? err.message
            : "Unable to update shipment details.",
      });
    } finally {
      setShipmentSaving(false);
    }
  };

  if (loading && !detail) {
    return (
      <div className="space-y-6 animate-pulse" aria-busy="true">
        <div className="h-8 w-56 bg-surface-subtle rounded" />
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <div className="lg:col-span-2 h-80 bg-surface-subtle rounded-[var(--radius-card)]" />
          <div className="h-80 bg-surface-subtle rounded-[var(--radius-card)]" />
        </div>
      </div>
    );
  }

  if (notFound) {
    return (
      <div className="bg-surface border border-border rounded-[var(--radius-card)] shadow-[var(--shadow-card)] p-8 max-w-lg">
        <AlertCircle className="w-8 h-8 text-error mb-3" aria-hidden="true" />
        <h2 className="font-heading text-2xl text-primary mb-2">Order Not Found</h2>
        <p className="text-sm text-text-muted mb-6">
          No order was found for reference{" "}
          <span className="font-medium text-primary">{orderReference}</span>.
        </p>
        <Link
          href="/admin/orders"
          className="inline-flex items-center gap-2 h-10 px-5 text-xs uppercase tracking-widest font-medium bg-primary text-primary-foreground rounded-[var(--radius-btn)] hover:bg-primary-hover transition-colors"
        >
          <ArrowLeft className="w-4 h-4" aria-hidden="true" />
          Back to Orders
        </Link>
      </div>
    );
  }

  if (apiError && !detail) {
    return (
      <div
        role="alert"
        className="bg-surface border border-error/30 rounded-[var(--radius-card)] shadow-[var(--shadow-card)] p-8 max-w-lg"
      >
        <AlertCircle className="w-8 h-8 text-error mb-3" aria-hidden="true" />
        <h2 className="font-heading text-xl text-primary mb-2">
          Unable to Load Order
        </h2>
        <p className="text-sm text-text-muted mb-6">{apiError}</p>
        <div className="flex flex-wrap gap-3">
          <Button
            type="button"
            variant="primary"
            size="md"
            onClick={handleRefresh}
            leftIcon={<RefreshCw className="w-4 h-4" aria-hidden="true" />}
          >
            Retry
          </Button>
          <Link
            href="/admin/orders"
            className="inline-flex items-center gap-2 h-11 px-5 text-xs uppercase tracking-widest font-medium border border-border rounded-[var(--radius-btn)] text-primary hover:bg-surface-subtle transition-colors"
          >
            Back to Orders
          </Link>
        </div>
      </div>
    );
  }

  if (!detail) return null;

  const { order, payments } = detail;
  const paymentEligible = isPaymentEligibleForFulfilment(order);
  const allowedTargets = paymentEligible
    ? ALLOWED_ADMIN_ORDER_TRANSITIONS[order.orderStatus] ?? []
    : [];
  const shipmentEditable =
    paymentEligible && SHIPMENT_ELIGIBLE_STATUSES.has(order.orderStatus);

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <Link
            href="/admin/orders"
            className="inline-flex items-center gap-1.5 text-xs uppercase tracking-widest text-secondary hover:text-primary mb-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
          >
            <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
            Back to Orders
          </Link>
          <h2 className="font-heading text-2xl sm:text-3xl text-primary">
            {order.orderReference}
          </h2>
          <p className="mt-1 text-xs text-text-muted">
            Placed on {formatDateTime(order.createdAt)}
          </p>
        </div>

        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={handleRefresh}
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

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Left 2 Columns: Snapshot, Items, Totals, Payments, Activity */}
        <div className="lg:col-span-2 space-y-6">
          {/* Status & Customer Summary */}
          <section className="bg-surface border border-border rounded-[var(--radius-card)] shadow-[var(--shadow-subtle)] p-6 space-y-5">
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 pb-5 border-b border-border-subtle">
              <div>
                <p className="text-[11px] uppercase tracking-widest text-text-muted">
                  Order Status
                </p>
                <p className="mt-1 text-sm font-medium text-primary">
                  {ORDER_STATUS_LABELS[order.orderStatus] ?? order.orderStatus}
                </p>
              </div>
              <div>
                <p className="text-[11px] uppercase tracking-widest text-text-muted">
                  Payment Status
                </p>
                <p className="mt-1 text-sm font-medium text-primary">
                  {PAYMENT_STATUS_LABELS[order.paymentStatus] ?? order.paymentStatus}
                </p>
              </div>
              <div>
                <p className="text-[11px] uppercase tracking-widest text-text-muted">
                  Payment Method
                </p>
                <p className="mt-1 text-sm font-medium uppercase text-primary">
                  {order.paymentMethod}
                </p>
              </div>
              <div>
                <p className="text-[11px] uppercase tracking-widest text-text-muted">
                  Order Total
                </p>
                <p className="mt-1 text-sm font-medium text-primary tabular-nums">
                  {formatCurrency(paiseToRupees(order.totalPaise), order.currency)}
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-6 text-sm">
              <div>
                <h3 className="text-xs uppercase tracking-widest text-text-muted font-medium mb-2">
                  Customer
                </h3>
                <p className="font-medium text-primary">
                  {order.customer.firstName} {order.customer.lastName}
                </p>
                {order.customer.studioName && (
                  <p className="text-secondary">{order.customer.studioName}</p>
                )}
                <p className="text-text-muted">{order.customer.email}</p>
                <p className="text-text-muted">{order.customer.phone}</p>
                {order.poReference && (
                  <p className="mt-2 text-xs text-text-muted">
                    PO Reference:{" "}
                    <span className="text-primary font-medium">
                      {order.poReference}
                    </span>
                  </p>
                )}
              </div>

              <div>
                <h3 className="text-xs uppercase tracking-widest text-text-muted font-medium mb-2">
                  Shipping & Delivery
                </h3>
                <p className="text-text-main">{order.shippingAddress.addressLine1}</p>
                {order.shippingAddress.addressLine2 && (
                  <p className="text-text-main">{order.shippingAddress.addressLine2}</p>
                )}
                <p className="text-text-main">
                  {order.shippingAddress.city}, {order.shippingAddress.state}{" "}
                  {order.shippingAddress.postalCode}
                </p>
                <p className="text-text-muted">{order.shippingAddress.country}</p>
                <p className="mt-2 text-xs text-text-muted">
                  Delivery:{" "}
                  <span className="text-primary font-medium">
                    {order.delivery.label}
                  </span>
                  {order.delivery.window ? ` (${order.delivery.window})` : ""}
                </p>
                {order.delivery.notes && (
                  <p className="text-xs text-text-muted mt-1">
                    Notes: {order.delivery.notes}
                  </p>
                )}
              </div>
            </div>
          </section>

          {/* Items & Totals */}
          <section className="bg-surface border border-border rounded-[var(--radius-card)] shadow-[var(--shadow-subtle)] overflow-hidden">
            <div className="px-6 py-4 border-b border-border-subtle flex items-center gap-2">
              <Package className="w-4 h-4 text-secondary" aria-hidden="true" />
              <h3 className="font-heading text-lg text-primary">Order Items</h3>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-border-subtle bg-surface-subtle/40 text-[11px] uppercase tracking-widest text-text-muted">
                    <th scope="col" className="py-3 px-6 font-medium">
                      Product / Variant
                    </th>
                    <th scope="col" className="py-3 px-4 font-medium">
                      SKU
                    </th>
                    <th scope="col" className="py-3 px-4 font-medium text-right">
                      Qty
                    </th>
                    <th scope="col" className="py-3 px-4 font-medium text-right">
                      Unit Price
                    </th>
                    <th scope="col" className="py-3 px-6 font-medium text-right">
                      Line Total
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border-subtle text-sm">
                  {order.items.map((item) => (
                    <tr key={`${item.productId}-${item.variantId}`}>
                      <td className="py-3.5 px-6">
                        <p className="font-medium text-primary">{item.productName}</p>
                        <p className="text-xs text-text-muted">{item.variantName}</p>
                      </td>
                      <td className="py-3.5 px-4 font-mono text-xs text-text-muted">
                        {item.sku}
                      </td>
                      <td className="py-3.5 px-4 text-right tabular-nums">
                        {item.quantity}
                      </td>
                      <td className="py-3.5 px-4 text-right tabular-nums whitespace-nowrap">
                        {formatCurrency(
                          paiseToRupees(item.unitPricePaise),
                          order.currency
                        )}
                      </td>
                      <td className="py-3.5 px-6 text-right font-medium text-primary tabular-nums whitespace-nowrap">
                        {formatCurrency(
                          paiseToRupees(item.lineTotalPaise),
                          order.currency
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="px-6 py-4 bg-surface-subtle/30 border-t border-border-subtle space-y-1.5 text-sm">
              <div className="flex justify-between">
                <span className="text-text-muted">Merchandise Subtotal</span>
                <span className="tabular-nums">
                  {formatCurrency(
                    paiseToRupees(order.merchandiseSubtotalPaise),
                    order.currency
                  )}
                </span>
              </div>
              {order.savingsPaise > 0 && (
                <div className="flex justify-between">
                  <span className="text-text-muted">Savings</span>
                  <span className="tabular-nums text-success">
                    −
                    {formatCurrency(
                      paiseToRupees(order.savingsPaise),
                      order.currency
                    )}
                  </span>
                </div>
              )}
              <div className="flex justify-between">
                <span className="text-text-muted">Shipping</span>
                <span className="tabular-nums">
                  {formatCurrency(
                    paiseToRupees(order.shippingFeePaise),
                    order.currency
                  )}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-text-muted">
                  Tax ({order.isTaxInclusive ? "Inclusive" : "Exclusive"})
                </span>
                <span className="tabular-nums">
                  {formatCurrency(paiseToRupees(order.taxPaise), order.currency)}
                </span>
              </div>
              <div className="flex justify-between pt-2 border-t border-border text-base font-medium text-primary">
                <span>Total</span>
                <span className="tabular-nums">
                  {formatCurrency(paiseToRupees(order.totalPaise), order.currency)}
                </span>
              </div>
            </div>
          </section>

          {/* Payment Attempts Summary */}
          <section className="bg-surface border border-border rounded-[var(--radius-card)] shadow-[var(--shadow-subtle)] overflow-hidden">
            <div className="px-6 py-4 border-b border-border-subtle">
              <h3 className="font-heading text-lg text-primary">Payment Records</h3>
            </div>
            {payments.length === 0 ? (
              <div className="p-6 text-sm text-text-muted">
                No payment gateway records for this order.
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-sm">
                  <thead>
                    <tr className="border-b border-border-subtle bg-surface-subtle/40 text-[11px] uppercase tracking-widest text-text-muted">
                      <th scope="col" className="py-3 px-6 font-medium">
                        Reference
                      </th>
                      <th scope="col" className="py-3 px-4 font-medium">
                        Status
                      </th>
                      <th scope="col" className="py-3 px-4 font-medium">
                        Method
                      </th>
                      <th scope="col" className="py-3 px-4 font-medium text-right">
                        Amount
                      </th>
                      <th scope="col" className="py-3 px-6 font-medium text-right">
                        Paid At
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border-subtle">
                    {payments.map((p) => (
                      <tr key={p.paymentReference}>
                        <td className="py-3 px-6 font-mono text-xs text-primary">
                          {p.paymentReference}
                        </td>
                        <td className="py-3 px-4 text-xs uppercase">{p.status}</td>
                        <td className="py-3 px-4 text-xs text-text-muted">
                          {p.verifiedMethod || p.provider}
                        </td>
                        <td className="py-3 px-4 text-right tabular-nums">
                          {formatCurrency(paiseToRupees(p.amountPaise), p.currency)}
                        </td>
                        <td className="py-3 px-6 text-right text-xs text-text-muted">
                          {p.paidAt ? formatDateTime(p.paidAt) : "—"}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>

          {/* Read-only Activity History */}
          <section className="bg-surface border border-border rounded-[var(--radius-card)] shadow-[var(--shadow-subtle)] p-6">
            <div className="flex items-center gap-2 mb-4">
              <Clock className="w-4 h-4 text-secondary" aria-hidden="true" />
              <h3 className="font-heading text-lg text-primary">Activity History</h3>
            </div>
            {activities.length === 0 ? (
              <p className="text-sm text-text-muted">
                No administrative updates recorded for this order yet.
              </p>
            ) : (
              <ul className="divide-y divide-border-subtle">
                {activities.map((act) => (
                  <li key={act.id} className="py-3.5 first:pt-0 last:pb-0 text-sm">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="font-medium text-primary">
                        {act.activityType === "status_changed"
                          ? "Fulfilment Status Updated"
                          : "Shipment Updated"}
                      </span>
                      <span className="text-xs text-text-muted">
                        {formatDateTime(act.createdAt)}
                      </span>
                    </div>
                    <p className="mt-1 text-xs text-text-main">
                      {formatActivityChange(act.previousValue)} →{" "}
                      <span className="font-medium">
                        {formatActivityChange(act.newValue)}
                      </span>
                    </p>
                    <p className="mt-1 text-xs text-text-muted">
                      Reason: {act.reason}
                    </p>
                    {act.note && (
                      <p className="mt-0.5 text-xs text-text-muted">
                        Note: {act.note}
                      </p>
                    )}
                    <p className="mt-0.5 text-[11px] text-text-muted">
                      Admin ID: {act.adminUserId}
                    </p>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>

        {/* Right Column: Fulfilment Status & Shipment Controls */}
        <div className="space-y-6">
          {/* Status Update */}
          <section className="bg-surface border border-border rounded-[var(--radius-card)] shadow-[var(--shadow-subtle)] p-6 space-y-4">
            <h3 className="font-heading text-lg text-primary">
              Update Fulfilment Status
            </h3>

            {statusFeedback && (
              <div
                role="alert"
                className={cn(
                  "flex items-start gap-2 p-3 text-xs rounded-[var(--radius-input)] border",
                  statusFeedback.type === "success"
                    ? "text-success bg-success/10 border-success/25"
                    : "text-error bg-error/5 border-error/25"
                )}
              >
                {statusFeedback.type === "success" ? (
                  <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
                ) : (
                  <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
                )}
                <span>{statusFeedback.message}</span>
              </div>
            )}

            {!paymentEligible ? (
              <p className="text-xs text-text-muted leading-relaxed">
                Status updates are unavailable because this order has not met payment
                eligibility (requires paid status or confirmed COD pending).
              </p>
            ) : allowedTargets.length === 0 ? (
              <p className="text-xs text-text-muted leading-relaxed">
                No further fulfilment transitions are available from{" "}
                <strong className="text-primary">
                  {ORDER_STATUS_LABELS[order.orderStatus]}
                </strong>
                .
              </p>
            ) : (
              <form onSubmit={handleStatusSubmit} className="space-y-4" noValidate>
                <div>
                  <label
                    htmlFor="next-order-status"
                    className="block text-[11px] uppercase tracking-widest text-text-muted font-medium mb-1.5"
                  >
                    Next Status
                  </label>
                  <select
                    id="next-order-status"
                    value={targetStatus}
                    onChange={(e) => {
                      setTargetStatus(
                        e.target.value as AdminFulfilmentTargetStatus | ""
                      );
                      setConfirmingStatus(false);
                    }}
                    required
                    className="w-full h-10 px-3 bg-surface border border-border rounded-[var(--radius-input)] text-sm text-text-main focus:outline-none focus:border-primary focus:ring-2 focus:ring-accent/40"
                  >
                    <option value="">Select next status…</option>
                    {allowedTargets.map((st) => (
                      <option key={st} value={st}>
                        {ORDER_STATUS_LABELS[st]}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label
                    htmlFor="status-reason"
                    className="block text-[11px] uppercase tracking-widest text-text-muted font-medium mb-1.5"
                  >
                    Reason (Required)
                  </label>
                  <input
                    id="status-reason"
                    type="text"
                    minLength={3}
                    maxLength={200}
                    value={statusReason}
                    onChange={(e) => {
                      setStatusReason(e.target.value);
                      setConfirmingStatus(false);
                    }}
                    placeholder="e.g., Dispatched via courier"
                    required
                    className="w-full h-10 px-3 bg-surface border border-border rounded-[var(--radius-input)] text-sm text-text-main focus:outline-none focus:border-primary focus:ring-2 focus:ring-accent/40"
                  />
                </div>

                <div>
                  <label
                    htmlFor="status-note"
                    className="block text-[11px] uppercase tracking-widest text-text-muted font-medium mb-1.5"
                  >
                    Note (Optional)
                  </label>
                  <textarea
                    id="status-note"
                    rows={2}
                    maxLength={500}
                    value={statusNote}
                    onChange={(e) => setStatusNote(e.target.value)}
                    className="w-full p-3 bg-surface border border-border rounded-[var(--radius-input)] text-sm text-text-main focus:outline-none focus:border-primary focus:ring-2 focus:ring-accent/40"
                  />
                </div>

                {confirmingStatus && targetStatus ? (
                  <div className="p-3 bg-surface-subtle border border-border rounded-[var(--radius-input)] space-y-2.5">
                    <p className="text-xs text-primary">
                      Confirm changing status from{" "}
                      <strong>{ORDER_STATUS_LABELS[order.orderStatus]}</strong> to{" "}
                      <strong>{ORDER_STATUS_LABELS[targetStatus]}</strong>?
                    </p>
                    <div className="flex gap-2">
                      <Button
                        type="submit"
                        variant="primary"
                        size="sm"
                        isLoading={statusSaving}
                        className="flex-1"
                      >
                        Confirm Update
                      </Button>
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        disabled={statusSaving}
                        onClick={() => setConfirmingStatus(false)}
                      >
                        Cancel
                      </Button>
                    </div>
                  </div>
                ) : (
                  <Button
                    type="submit"
                    variant="primary"
                    size="md"
                    disabled={!targetStatus || statusSaving}
                    className="w-full"
                  >
                    Update Status
                  </Button>
                )}
              </form>
            )}
          </section>

          {/* Shipment Update */}
          <section className="bg-surface border border-border rounded-[var(--radius-card)] shadow-[var(--shadow-subtle)] p-6 space-y-4">
            <div className="flex items-center gap-2">
              <Truck className="w-4 h-4 text-secondary" aria-hidden="true" />
              <h3 className="font-heading text-lg text-primary">
                Shipment & Tracking
              </h3>
            </div>

            {order.shipment && (
              <div className="p-3.5 bg-surface-subtle/50 border border-border-subtle rounded-[var(--radius-input)] text-xs space-y-1">
                <p>
                  <span className="text-text-muted">Carrier:</span>{" "}
                  <span className="font-medium text-primary">
                    {order.shipment.carrier}
                  </span>
                </p>
                <p>
                  <span className="text-text-muted">Tracking #:</span>{" "}
                  <span className="font-mono text-primary">
                    {order.shipment.trackingNumber}
                  </span>
                </p>
                {order.shipment.dispatchedAt && (
                  <p>
                    <span className="text-text-muted">Dispatched:</span>{" "}
                    {formatDateTime(order.shipment.dispatchedAt)}
                  </p>
                )}
              </div>
            )}

            {shipmentFeedback && (
              <div
                role="alert"
                className={cn(
                  "flex items-start gap-2 p-3 text-xs rounded-[var(--radius-input)] border",
                  shipmentFeedback.type === "success"
                    ? "text-success bg-success/10 border-success/25"
                    : "text-error bg-error/5 border-error/25"
                )}
              >
                {shipmentFeedback.type === "success" ? (
                  <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
                ) : (
                  <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
                )}
                <span>{shipmentFeedback.message}</span>
              </div>
            )}

            {!shipmentEditable ? (
              <p className="text-xs text-text-muted leading-relaxed">
                Shipment details can only be updated for payment-eligible orders in{" "}
                <strong className="text-primary">
                  confirmed, processing, shipped, or delivered
                </strong>{" "}
                status.
              </p>
            ) : (
              <form onSubmit={handleShipmentSubmit} className="space-y-3.5" noValidate>
                <div>
                  <label
                    htmlFor="ship-carrier"
                    className="block text-[11px] uppercase tracking-widest text-text-muted font-medium mb-1"
                  >
                    Carrier
                  </label>
                  <input
                    id="ship-carrier"
                    type="text"
                    minLength={2}
                    maxLength={100}
                    value={carrier}
                    onChange={(e) => setCarrier(e.target.value)}
                    required
                    className="w-full h-10 px-3 bg-surface border border-border rounded-[var(--radius-input)] text-sm text-text-main focus:outline-none focus:border-primary focus:ring-2 focus:ring-accent/40"
                  />
                </div>

                <div>
                  <label
                    htmlFor="ship-tracking"
                    className="block text-[11px] uppercase tracking-widest text-text-muted font-medium mb-1"
                  >
                    Tracking Number
                  </label>
                  <input
                    id="ship-tracking"
                    type="text"
                    minLength={2}
                    maxLength={120}
                    value={trackingNumber}
                    onChange={(e) => setTrackingNumber(e.target.value)}
                    required
                    className="w-full h-10 px-3 bg-surface border border-border rounded-[var(--radius-input)] text-sm text-text-main focus:outline-none focus:border-primary focus:ring-2 focus:ring-accent/40"
                  />
                </div>

                <div>
                  <label
                    htmlFor="ship-url"
                    className="block text-[11px] uppercase tracking-widest text-text-muted font-medium mb-1"
                  >
                    Tracking URL (Optional)
                  </label>
                  <input
                    id="ship-url"
                    type="url"
                    value={trackingUrl}
                    onChange={(e) => setTrackingUrl(e.target.value)}
                    placeholder="https://..."
                    className="w-full h-10 px-3 bg-surface border border-border rounded-[var(--radius-input)] text-sm text-text-main focus:outline-none focus:border-primary focus:ring-2 focus:ring-accent/40"
                  />
                </div>

                <div>
                  <label
                    htmlFor="ship-eta"
                    className="block text-[11px] uppercase tracking-widest text-text-muted font-medium mb-1"
                  >
                    Estimated Delivery (Optional)
                  </label>
                  <input
                    id="ship-eta"
                    type="text"
                    maxLength={100}
                    value={estimatedDelivery}
                    onChange={(e) => setEstimatedDelivery(e.target.value)}
                    placeholder="e.g., 3-5 business days"
                    className="w-full h-10 px-3 bg-surface border border-border rounded-[var(--radius-input)] text-sm text-text-main focus:outline-none focus:border-primary focus:ring-2 focus:ring-accent/40"
                  />
                </div>

                <div>
                  <label
                    htmlFor="ship-notes"
                    className="block text-[11px] uppercase tracking-widest text-text-muted font-medium mb-1"
                  >
                    Shipment Notes (Optional)
                  </label>
                  <textarea
                    id="ship-notes"
                    rows={2}
                    maxLength={500}
                    value={shipmentNotes}
                    onChange={(e) => setShipmentNotes(e.target.value)}
                    className="w-full p-3 bg-surface border border-border rounded-[var(--radius-input)] text-sm text-text-main focus:outline-none focus:border-primary focus:ring-2 focus:ring-accent/40"
                  />
                </div>

                <div>
                  <label
                    htmlFor="ship-reason"
                    className="block text-[11px] uppercase tracking-widest text-text-muted font-medium mb-1"
                  >
                    Audit Reason (Optional)
                  </label>
                  <input
                    id="ship-reason"
                    type="text"
                    maxLength={200}
                    value={shipmentReason}
                    onChange={(e) => setShipmentReason(e.target.value)}
                    placeholder="Shipment details updated"
                    className="w-full h-10 px-3 bg-surface border border-border rounded-[var(--radius-input)] text-sm text-text-main focus:outline-none focus:border-primary focus:ring-2 focus:ring-accent/40"
                  />
                </div>

                <Button
                  type="submit"
                  variant="primary"
                  size="md"
                  isLoading={shipmentSaving}
                  className="w-full"
                >
                  Save Shipment
                </Button>
              </form>
            )}
          </section>
        </div>
      </div>
    </div>
  );
}
