"use client";

import React, { useEffect, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import Script from "next/script";
import {
  Header,
  Footer,
  Container,
  Breadcrumb,
  Button,
} from "@/components";
import {
  getOrderByReference,
  initiatePayment,
  paiseToRupees,
  type OrderDTO,
} from "@/lib/api";
import {
  CASHFREE_SDK_URL,
  getCashfreeSandboxInstance,
} from "@/lib/cashfree";
import { formatCurrency } from "@/lib/utils";
import { useTheme } from "@/theme";
import {
  AlertCircle,
  ArrowLeft,
  Clock,
  Lock,
  RefreshCw,
  Truck,
} from "lucide-react";

function createIdempotencyKey(): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return crypto.randomUUID();
  }
  return `pay_${Date.now()}_${Math.random().toString(36).slice(2, 10)}`;
}

export const OrderDetailClient: React.FC<{ orderReference: string }> = ({
  orderReference,
}) => {
  const { commerce } = useTheme();
  const [order, setOrder] = useState<OrderDTO | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [paymentError, setPaymentError] = useState<string | null>(null);
  const [isPaying, setIsPaying] = useState(false);
  const [reloadTick, setReloadTick] = useState(0);
  const [paymentIdempotencyKey, setPaymentIdempotencyKey] = useState<string | null>(null);

  const formatPaise = (paise: number) =>
    formatCurrency(
      paiseToRupees(paise),
      commerce.currency.code,
      commerce.currency.locale
    );

  useEffect(() => {
    const controller = new AbortController();
    Promise.resolve().then(() => {
      if (!controller.signal.aborted) {
        setIsLoading(true);
        setError(null);
      }
    });

    getOrderByReference(orderReference, controller.signal)
      .then((res) => {
        if (!controller.signal.aborted) {
          setOrder(res.order);
        }
      })
      .catch((err: unknown) => {
        if (err instanceof Error && err.name === "AbortError") return;
        setError(
          err instanceof Error
            ? err.message
            : "Unable to load this order. Please sign in or ensure you are using the browser session used to place this guest order."
        );
      })
      .finally(() => {
        if (!controller.signal.aborted) {
          setIsLoading(false);
        }
      });

    return () => controller.abort();
  }, [orderReference, reloadTick]);

  const handleCompletePayment = async () => {
    if (!order || isPaying) return;
    setPaymentError(null);
    setIsPaying(true);

    try {
      const activePaymentKey = paymentIdempotencyKey || createIdempotencyKey();
      if (!paymentIdempotencyKey) {
        setPaymentIdempotencyKey(activePaymentKey);
      }
      const paymentSession = await initiatePayment(
        order.orderReference,
        activePaymentKey
      );
      if (typeof window !== "undefined") {
        window.sessionStorage.setItem(
          "auren-pending-payment",
          JSON.stringify({
            orderReference: order.orderReference,
            paymentReference: paymentSession.paymentReference,
          })
        );
      }
      const cashfree = getCashfreeSandboxInstance();
      const result = await cashfree.checkout({
        paymentSessionId: paymentSession.paymentSessionId,
        redirectTarget: "_self",
      });
      if (result?.error) {
        setPaymentError(
          result.error.message || "Unable to open Cashfree sandbox checkout."
        );
      }
    } catch (err) {
      setPaymentError(
        err instanceof Error ? err.message : "Unable to initiate payment."
      );
    } finally {
      setIsPaying(false);
    }
  };

  return (
    <div className="min-h-screen flex flex-col bg-background text-text-main selection:bg-accent selection:text-white">
      <Script src={CASHFREE_SDK_URL} strategy="afterInteractive" />
      <Header />

      <main className="flex-1 py-8 sm:py-12">
        <Container size="xl">
          <div className="mb-8">
            <Breadcrumb
              items={[
                { label: "My Account", href: "/account" },
                { label: "Order History", href: "/account/orders" },
                { label: orderReference, isCurrent: true },
              ]}
            />
          </div>

          {isLoading ? (
            <div className="animate-pulse space-y-6">
              <div className="h-10 w-64 bg-surface-subtle rounded" />
              <div className="h-72 bg-surface border border-border rounded-card" />
            </div>
          ) : error || !order ? (
            <div className="max-w-xl mx-auto p-8 bg-surface border border-border rounded-card text-center space-y-4">
              <AlertCircle className="w-8 h-8 text-error mx-auto" />
              <h1 className="text-2xl font-heading text-primary">
                Order Unavailable
              </h1>
              <p className="text-xs sm:text-sm text-text-muted">
                {error || "Order not found."}
              </p>
              <div className="flex flex-wrap justify-center gap-3 pt-2">
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={() => setReloadTick((t) => t + 1)}
                  leftIcon={<RefreshCw className="w-4 h-4" />}
                >
                  Retry
                </Button>
                <Link href="/account/orders">
                  <Button
                    variant="primary"
                    size="sm"
                    leftIcon={<ArrowLeft className="w-4 h-4" />}
                  >
                    Back to Orders
                  </Button>
                </Link>
              </div>
            </div>
          ) : (
            <div className="space-y-8">
              <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-6 border-b border-border">
                <div className="space-y-1.5">
                  <span className="text-[10px] uppercase tracking-[0.25em] font-semibold text-accent block">
                    Order Reference
                  </span>
                  <h1 className="text-3xl font-heading text-primary font-normal">
                    {order.orderReference}
                  </h1>
                  <p className="text-xs text-text-muted">
                    Placed on{" "}
                    {new Date(order.createdAt).toLocaleString("en-IN")}
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2.5">
                  <span className="text-[11px] uppercase tracking-wider font-semibold px-3 py-1 rounded-badge bg-surface border border-border text-primary">
                    Order: {order.orderStatus.replace(/_/g, " ")}
                  </span>
                  <span className="text-[11px] uppercase tracking-wider font-semibold px-3 py-1 rounded-badge bg-surface-subtle text-text-muted">
                    Payment: {order.paymentStatus.replace(/_/g, " ")}
                  </span>
                </div>
              </div>

              {order.orderStatus === "awaiting_payment" &&
                order.paymentMethod !== "cod" && (
                  <div className="p-5 bg-surface border border-accent/40 rounded-card flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                    <div className="space-y-1 text-xs">
                      <p className="font-medium text-primary flex items-center gap-2">
                        <Clock className="w-4 h-4 text-accent" />
                        Payment Pending via Cashfree Sandbox
                      </p>
                      {order.reservationExpiresAt && (
                        <p className="text-text-muted">
                          Inventory reservation expires at{" "}
                          {new Date(order.reservationExpiresAt).toLocaleString(
                            "en-IN"
                          )}
                          .
                        </p>
                      )}
                      {paymentError && (
                        <p className="text-error font-medium">{paymentError}</p>
                      )}
                    </div>

                    <Button
                      variant="primary"
                      size="md"
                      isLoading={isPaying}
                      onClick={() => void handleCompletePayment()}
                      leftIcon={<Lock className="w-3.5 h-3.5" />}
                    >
                      Complete Payment ({formatPaise(order.totalPaise)})
                    </Button>
                  </div>
                )}

              <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
                {/* Items */}
                <section className="lg:col-span-8 bg-surface border border-border rounded-card p-6 space-y-4">
                  <h2 className="text-lg font-heading text-primary pb-3 border-b border-border">
                    Ordered Pieces ({order.items.length})
                  </h2>

                  <ul className="divide-y divide-border">
                    {order.items.map((item) => (
                      <li
                        key={`${item.productId}-${item.variantId}`}
                        className="py-4 flex items-center gap-4"
                      >
                        <div className="relative w-16 aspect-[4/5] rounded bg-surface-subtle border border-border overflow-hidden shrink-0">
                          <Image
                            src={
                              item.image ||
                              "/brands/auren-living/logos/logo-mark.svg"
                            }
                            alt={item.productName}
                            fill
                            sizes="64px"
                            className="object-cover"
                          />
                        </div>
                        <div className="flex-1 min-w-0">
                          <Link
                            href={`/products/${encodeURIComponent(item.productSlug)}`}
                            className="text-sm font-medium text-primary hover:text-accent transition-colors"
                          >
                            {item.productName}
                          </Link>
                          <p className="text-xs text-text-muted mt-0.5">
                            Finish: {item.variantName} • Qty: {item.quantity} •
                            SKU: {item.sku}
                          </p>
                        </div>
                        <div className="text-right text-sm font-medium text-primary">
                          {formatPaise(item.lineTotalPaise)}
                        </div>
                      </li>
                    ))}
                  </ul>
                </section>

                {/* Summary & Delivery */}
                <aside className="lg:col-span-4 space-y-6">
                  <div className="bg-surface border border-border rounded-card p-6 space-y-4">
                    <h2 className="text-lg font-heading text-primary pb-3 border-b border-border">
                      Summary
                    </h2>
                    <dl className="space-y-2.5 text-xs">
                      <div className="flex justify-between text-text-muted">
                        <dt>Merchandise Subtotal</dt>
                        <dd className="text-primary font-medium">
                          {formatPaise(order.merchandiseSubtotalPaise)}
                        </dd>
                      </div>
                      {order.savingsPaise > 0 && (
                        <div className="flex justify-between text-success">
                          <dt>Savings</dt>
                          <dd>-{formatPaise(order.savingsPaise)}</dd>
                        </div>
                      )}
                      <div className="flex justify-between text-text-muted">
                        <dt>Delivery ({order.delivery.label})</dt>
                        <dd className="text-primary font-medium">
                          {order.shippingFeePaise === 0
                            ? "Complimentary"
                            : formatPaise(order.shippingFeePaise)}
                        </dd>
                      </div>
                      <div className="flex justify-between text-text-muted">
                        <dt>
                          GST ({(order.gstRateBps / 100).toFixed(2)}%
                          {order.isTaxInclusive ? " incl." : ""})
                        </dt>
                        <dd className="text-primary font-medium">
                          {formatPaise(order.taxPaise)}
                        </dd>
                      </div>
                      <div className="pt-3 border-t border-border flex justify-between items-baseline">
                        <dt className="text-xs uppercase tracking-widest font-semibold text-primary">
                          Total
                        </dt>
                        <dd className="text-xl font-heading text-primary">
                          {formatPaise(order.totalPaise)}
                        </dd>
                      </div>
                    </dl>
                  </div>

                  <div className="bg-surface border border-border rounded-card p-6 space-y-3 text-xs">
                    <h2 className="text-base font-heading text-primary flex items-center gap-2">
                      <Truck className="w-4 h-4 text-accent" />
                      Shipping &amp; Delivery
                    </h2>
                    <p className="text-text-main font-medium">
                      {order.customer.firstName} {order.customer.lastName}
                    </p>
                    <p className="text-text-muted leading-relaxed">
                      {order.shippingAddress.addressLine1}
                      {order.shippingAddress.addressLine2
                        ? `, ${order.shippingAddress.addressLine2}`
                        : ""}
                      <br />
                      {order.shippingAddress.city}, {order.shippingAddress.state}{" "}
                      {order.shippingAddress.postalCode}
                      <br />
                      {order.shippingAddress.country}
                    </p>
                    {order.shipment && (
                      <div className="pt-3 border-t border-border space-y-1">
                        <p className="font-medium text-primary">
                          Carrier: {order.shipment.carrier}
                        </p>
                        <p className="text-text-muted">
                          Tracking: {order.shipment.trackingNumber}
                        </p>
                        {order.shipment.estimatedDelivery && (
                          <p className="text-text-muted">
                            Est. Delivery: {order.shipment.estimatedDelivery}
                          </p>
                        )}
                      </div>
                    )}
                  </div>
                </aside>
              </div>
            </div>
          )}
        </Container>
      </main>

      <Footer />
    </div>
  );
};
