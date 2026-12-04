"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Header,
  Footer,
  Container,
  Breadcrumb,
  Button,
} from "@/components";
import {
  ApiClientError,
  fetchCustomerOrders,
  paiseToRupees,
  type OrderDTO,
} from "@/lib/api";
import { formatCurrency } from "@/lib/utils";
import { useTheme } from "@/theme";
import { useAuthStore } from "@/store";
import {
  Package,
  ArrowRight,
  AlertCircle,
  RefreshCw,
} from "lucide-react";

const ORDER_STATUS_LABELS: Record<OrderDTO["orderStatus"], string> = {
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

const PAYMENT_STATUS_LABELS: Record<OrderDTO["paymentStatus"], string> = {
  awaiting_initiation: "Payment Pending",
  cod_pending: "COD Pending",
  paid: "Paid",
  failed: "Payment Failed",
  expired: "Payment Expired",
  paid_after_expiry: "Manual Review (Paid After Expiry)",
};

export const OrdersHistoryClient: React.FC = () => {
  const router = useRouter();
  const { commerce } = useTheme();
  const authStatus = useAuthStore((state) => state.status);
  const bootstrapSession = useAuthStore((state) => state.bootstrapSession);

  const [orders, setOrders] = useState<OrderDTO[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [reloadTick, setReloadTick] = useState(0);

  const formatPaise = (paise: number) =>
    formatCurrency(
      paiseToRupees(paise),
      commerce.currency.code,
      commerce.currency.locale
    );

  useEffect(() => {
    if (authStatus === "idle") {
      void bootstrapSession();
    }
  }, [authStatus, bootstrapSession]);

  useEffect(() => {
    if (authStatus === "unauthenticated") {
      router.replace("/account/login?redirect=/account/orders");
    }
  }, [authStatus, router]);

  useEffect(() => {
    if (authStatus !== "authenticated") return;
    const controller = new AbortController();

    Promise.resolve().then(() => {
      if (!controller.signal.aborted) {
        setIsLoading(true);
        setError(null);
      }
    });

    fetchCustomerOrders(controller.signal)
      .then((res) => {
        if (!controller.signal.aborted) {
          setOrders(res.orders);
        }
      })
      .catch((err: unknown) => {
        if (err instanceof Error && err.name === "AbortError") return;
        if (err instanceof ApiClientError && err.statusCode === 401) {
          router.replace("/account/login?redirect=/account/orders");
          return;
        }
        setError(
          err instanceof Error
            ? err.message
            : "Unable to load your order history."
        );
      })
      .finally(() => {
        if (!controller.signal.aborted) {
          setIsLoading(false);
        }
      });

    return () => controller.abort();
  }, [authStatus, reloadTick, router]);

  return (
    <div className="min-h-screen flex flex-col bg-background text-text-main selection:bg-accent selection:text-white">
      <Header />

      <main className="flex-1 py-8 sm:py-12">
        <Container size="xl">
          <div className="mb-8">
            <Breadcrumb
              items={[
                { label: "My Account", href: "/account" },
                { label: "Order History", isCurrent: true },
              ]}
            />
          </div>

          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-6 border-b border-border mb-8">
            <div className="space-y-1.5">
              <span className="text-[10px] uppercase tracking-[0.25em] font-semibold text-accent block">
                Private Client Orders
              </span>
              <h1 className="text-3xl sm:text-4xl font-normal font-heading text-primary tracking-tight">
                Your Order History
              </h1>
            </div>

            <Link href="/products">
              <Button variant="outline" size="sm">
                Continue Exploring
              </Button>
            </Link>
          </div>

          {authStatus === "idle" || authStatus === "loading" || isLoading ? (
            <div className="space-y-4 animate-pulse">
              {[1, 2, 3].map((i) => (
                <div
                  key={i}
                  className="h-28 bg-surface border border-border rounded-card"
                />
              ))}
            </div>
          ) : error ? (
            <div className="p-8 bg-surface border border-border rounded-card text-center space-y-4">
              <AlertCircle className="w-8 h-8 text-error mx-auto" />
              <p className="text-sm text-text-muted">{error}</p>
              <Button
                variant="secondary"
                size="sm"
                onClick={() => setReloadTick((t) => t + 1)}
                leftIcon={<RefreshCw className="w-4 h-4" />}
              >
                Retry
              </Button>
            </div>
          ) : orders.length === 0 ? (
            <section className="max-w-xl mx-auto py-14 px-8 bg-surface border border-border rounded-card shadow-card text-center space-y-5">
              <div className="w-14 h-14 mx-auto rounded-full bg-surface-subtle border border-border flex items-center justify-center text-accent">
                <Package className="w-6 h-6 stroke-[1.5]" />
              </div>
              <div className="space-y-2">
                <h2 className="text-2xl font-heading text-primary">
                  No Orders Yet
                </h2>
                <p className="text-xs sm:text-sm text-text-muted font-light">
                  Once you place an order, its confirmation reference, payment status, and white-glove tracking will appear here.
                </p>
              </div>
              <Link href="/products">
                <Button
                  variant="primary"
                  size="lg"
                  rightIcon={<ArrowRight className="w-4 h-4" />}
                >
                  Explore Collection
                </Button>
              </Link>
            </section>
          ) : (
            <ul className="space-y-4">
              {orders.map((order) => {
                const totalQty = order.items.reduce(
                  (sum, item) => sum + item.quantity,
                  0
                );
                const createdLabel = new Date(
                  order.createdAt
                ).toLocaleDateString("en-IN", {
                  day: "numeric",
                  month: "short",
                  year: "numeric",
                });

                return (
                  <li key={order.id}>
                    <Link
                      href={`/account/orders/${encodeURIComponent(order.orderReference)}`}
                      className="block p-5 sm:p-6 bg-surface border border-border rounded-card hover:border-border-hover hover:shadow-card transition-all group"
                    >
                      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                        <div className="space-y-1.5">
                          <div className="flex flex-wrap items-center gap-2.5">
                            <span className="font-mono text-sm font-semibold text-primary">
                              {order.orderReference}
                            </span>
                            <span className="text-[10px] uppercase tracking-wider font-semibold px-2.5 py-0.5 rounded-badge bg-surface-subtle border border-border text-primary">
                              {ORDER_STATUS_LABELS[order.orderStatus] ||
                                order.orderStatus}
                            </span>
                            <span className="text-[10px] uppercase tracking-wider font-semibold px-2.5 py-0.5 rounded-badge bg-surface-subtle text-text-muted">
                              {PAYMENT_STATUS_LABELS[order.paymentStatus] ||
                                order.paymentStatus}
                            </span>
                          </div>
                          <p className="text-xs text-text-muted">
                            Placed on {createdLabel} • {totalQty}{" "}
                            {totalQty === 1 ? "piece" : "pieces"} •{" "}
                            {order.delivery.label}
                          </p>
                        </div>

                        <div className="flex items-center justify-between sm:justify-end gap-4">
                          <div className="sm:text-right">
                            <p className="text-base font-medium text-primary">
                              {formatPaise(order.totalPaise)}
                            </p>
                            <p className="text-[11px] text-text-muted uppercase">
                              {order.paymentMethod}
                            </p>
                          </div>
                          <ArrowRight className="w-4 h-4 text-text-muted group-hover:text-primary group-hover:translate-x-0.5 transition-all" />
                        </div>
                      </div>
                    </Link>
                  </li>
                );
              })}
            </ul>
          )}
        </Container>
      </main>

      <Footer />
    </div>
  );
};
