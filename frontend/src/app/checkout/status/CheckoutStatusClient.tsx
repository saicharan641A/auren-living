"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import {
  Header,
  Footer,
  Container,
  Breadcrumb,
  Button,
} from "@/components";
import {
  getOrderByReference,
  getPaymentStatus,
  paiseToRupees,
  type OrderDTO,
  type PaymentStatusResponse,
} from "@/lib/api";
import { useCartStore } from "@/store/cart.store";
import { formatCurrency } from "@/lib/utils";
import { useTheme } from "@/theme";
import {
  CheckCircle2,
  AlertCircle,
  Clock,
  RefreshCw,
  ArrowLeft,
  ShieldCheck,
} from "lucide-react";

interface PendingPaymentSession {
  orderReference: string;
  paymentReference: string;
}

export const CheckoutStatusClient: React.FC = () => {
  const searchParams = useSearchParams();
  const { commerce } = useTheme();
  const clearCart = useCartStore((state) => state.clearCart);

  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [paymentStatus, setPaymentStatus] =
    useState<PaymentStatusResponse | null>(null);
  const [order, setOrder] = useState<OrderDTO | null>(null);

  const formatPaise = (paise: number) =>
    formatCurrency(
      paiseToRupees(paise),
      commerce.currency.code,
      commerce.currency.locale
    );

  const runVerification = useCallback(async () => {
    const orderIdFromUrl =
      searchParams.get("order_id")?.trim() ||
      searchParams.get("orderReference")?.trim() ||
      null;

    let pending: PendingPaymentSession | null = null;
    if (typeof window !== "undefined") {
      const raw = window.sessionStorage.getItem("auren-pending-payment");
      if (raw) {
        try {
          pending = JSON.parse(raw) as PendingPaymentSession;
        } catch {
          pending = null;
        }
      }
    }

    const targetOrderRef = orderIdFromUrl || pending?.orderReference || null;
    let latestPayment: PaymentStatusResponse | null = null;

    if (pending?.paymentReference) {
      latestPayment = await getPaymentStatus(pending.paymentReference);
      setPaymentStatus((prev) =>
        prev?.status === "paid" && latestPayment?.status !== "paid"
          ? prev
          : latestPayment
      );
    }

    const resolvedOrderRef = latestPayment?.orderReference || targetOrderRef;
    if (!resolvedOrderRef) {
      setError(
        "No order reference was found to verify. Please return to checkout or your bag."
      );
      return;
    }

    const orderRes = await getOrderByReference(resolvedOrderRef);
    setOrder((prev) =>
      prev?.paymentStatus === "paid" && orderRes.order.paymentStatus !== "paid"
        ? prev
        : orderRes.order
    );

    // Clear cart ONLY after authoritative backend verification of paid/confirmed status
    // AND only if this browser session still has the matching pending payment marker,
    // so a late/revisited status check cannot clear a newly created cart.
    if (
      orderRes.order.orderStatus === "confirmed" &&
      orderRes.order.paymentStatus === "paid"
    ) {
      const hasMatchingPendingCheckout =
        pending?.orderReference === orderRes.order.orderReference;
      if (hasMatchingPendingCheckout) {
        if (typeof window !== "undefined") {
          window.sessionStorage.removeItem("auren-pending-payment");
          window.sessionStorage.removeItem("auren-checkout-idempotency");
        }
        await clearCart();
      }
    }
  }, [clearCart, searchParams]);

  const verifyStatus = useCallback(async () => {
    setIsLoading(true);
    setError(null);
    try {
      await runVerification();
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Unable to verify payment status right now."
      );
    } finally {
      setIsLoading(false);
    }
  }, [runVerification]);

  useEffect(() => {
    let active = true;
    Promise.resolve()
      .then(() => runVerification())
      .catch((err) => {
        if (active) {
          setError(
            err instanceof Error
              ? err.message
              : "Unable to verify payment status right now."
          );
        }
      })
      .finally(() => {
        if (active) {
          setIsLoading(false);
        }
      });
    return () => {
      active = false;
    };
  }, [runVerification]);

  const isPaid =
    order?.orderStatus === "confirmed" && order?.paymentStatus === "paid";
  const isManualReview =
    order?.orderStatus === "manual_review" ||
    order?.paymentStatus === "paid_after_expiry";
  const isExpired = order?.orderStatus === "expired";
  const isFailed =
    paymentStatus?.status === "failed" ||
    order?.paymentStatus === "failed" ||
    order?.orderStatus === "cancelled";

  return (
    <div className="min-h-screen flex flex-col bg-background text-text-main">
      <Header />

      <main className="flex-1 py-10 sm:py-14">
        <Container size="xl">
          <div className="mb-8">
            <Breadcrumb
              items={[
                { label: "Checkout", href: "/checkout" },
                { label: "Payment Status", isCurrent: true },
              ]}
            />
          </div>

          <div className="max-w-2xl mx-auto p-8 sm:p-10 bg-surface border border-border rounded-card shadow-card space-y-6 text-center">
            {isLoading ? (
              <div className="space-y-4 py-6">
                <RefreshCw className="w-8 h-8 mx-auto text-accent animate-spin" />
                <h1 className="text-2xl font-heading text-primary">
                  Verifying Payment Status
                </h1>
                <p className="text-xs sm:text-sm text-text-muted">
                  Confirming your payment directly with our backend server...
                </p>
              </div>
            ) : error ? (
              <div className="space-y-5 py-4">
                <AlertCircle className="w-10 h-10 mx-auto text-error" />
                <h1 className="text-2xl font-heading text-primary">
                  Verification Unavailable
                </h1>
                <p className="text-xs sm:text-sm text-text-muted">{error}</p>
                <div className="flex flex-wrap justify-center gap-3 pt-2">
                  <Button onClick={() => void verifyStatus()} variant="secondary">
                    Retry Verification
                  </Button>
                  <Link href="/checkout">
                    <Button variant="primary" leftIcon={<ArrowLeft className="w-4 h-4" />}>
                      Return to Checkout
                    </Button>
                  </Link>
                </div>
              </div>
            ) : isPaid && order ? (
              <div className="space-y-5 py-2">
                <div className="w-14 h-14 mx-auto rounded-full bg-success/10 border border-success/30 flex items-center justify-center text-success">
                  <CheckCircle2 className="w-7 h-7" />
                </div>
                <div className="space-y-1.5">
                  <span className="text-[10px] font-semibold uppercase tracking-[0.2em] text-accent block">
                    Payment Verified
                  </span>
                  <h1 className="text-3xl font-heading text-primary">
                    Order Confirmed
                  </h1>
                  <p className="text-xs sm:text-sm text-text-muted">
                    Order Reference:{" "}
                    <strong className="text-primary font-medium">
                      {order.orderReference}
                    </strong>
                  </p>
                </div>

                <div className="p-4 bg-surface-subtle/60 border border-border rounded-card text-xs space-y-2 text-left">
                  <div className="flex justify-between">
                    <span className="text-text-muted">Merchandise Subtotal</span>
                    <span className="text-primary font-medium">
                      {formatPaise(order.merchandiseSubtotalPaise)}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-text-muted">
                      Delivery ({order.delivery.label})
                    </span>
                    <span className="text-primary font-medium">
                      {order.shippingFeePaise === 0
                        ? "Complimentary"
                        : formatPaise(order.shippingFeePaise)}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-text-muted">GST</span>
                    <span className="text-primary font-medium">
                      {formatPaise(order.taxPaise)}
                    </span>
                  </div>
                  <div className="pt-2 border-t border-border flex justify-between font-medium text-sm">
                    <span className="text-primary">Total Paid</span>
                    <span className="text-primary">
                      {formatPaise(order.totalPaise)}
                    </span>
                  </div>
                </div>

                <div className="pt-2">
                  <Link href="/products">
                    <Button variant="primary">Continue Exploring</Button>
                  </Link>
                </div>
              </div>
            ) : isManualReview && order ? (
              <div className="space-y-5 py-2">
                <Clock className="w-10 h-10 mx-auto text-accent" />
                <h1 className="text-2xl font-heading text-primary">
                  Payment Recorded for Concierge Review
                </h1>
                <p className="text-xs sm:text-sm text-text-muted leading-relaxed">
                  Your payment for order{" "}
                  <strong className="text-primary">{order.orderReference}</strong>{" "}
                  was received after the inventory reservation window closed. Our
                  concierge team will review and confirm availability or arrange a
                  resolution.
                </p>
                <Link href="/contact">
                  <Button variant="secondary">Contact Concierge</Button>
                </Link>
              </div>
            ) : isExpired ? (
              <div className="space-y-5 py-2">
                <Clock className="w-10 h-10 mx-auto text-error" />
                <h1 className="text-2xl font-heading text-primary">
                  Reservation Expired
                </h1>
                <p className="text-xs sm:text-sm text-text-muted leading-relaxed">
                  The inventory reservation window for order{" "}
                  <strong className="text-primary">{order?.orderReference}</strong>{" "}
                  has expired. Your Sanctuary Bag items remain intact so you can
                  start a fresh checkout.
                </p>
                <Link href="/checkout">
                  <Button variant="primary" leftIcon={<ArrowLeft className="w-4 h-4" />}>
                    Return to Checkout
                  </Button>
                </Link>
              </div>
            ) : isFailed ? (
              <div className="space-y-5 py-2">
                <AlertCircle className="w-10 h-10 mx-auto text-error" />
                <h1 className="text-2xl font-heading text-primary">
                  Payment Not Completed
                </h1>
                <p className="text-xs sm:text-sm text-text-muted leading-relaxed">
                  Your payment was not completed or was cancelled. Your Sanctuary
                  Bag items have been preserved so you can retry checkout.
                </p>
                <div className="flex flex-wrap justify-center gap-3 pt-2">
                  <Button onClick={() => void verifyStatus()} variant="secondary">
                    Re-check Status
                  </Button>
                  <Link href="/checkout">
                    <Button variant="primary" leftIcon={<ArrowLeft className="w-4 h-4" />}>
                      Return to Checkout
                    </Button>
                  </Link>
                </div>
              </div>
            ) : (
              <div className="space-y-5 py-2">
                <Clock className="w-10 h-10 mx-auto text-accent" />
                <h1 className="text-2xl font-heading text-primary">
                  Payment Confirmation Pending
                </h1>
                <p className="text-xs sm:text-sm text-text-muted leading-relaxed">
                  We are awaiting final confirmation from Cashfree Sandbox for{" "}
                  <strong className="text-primary">
                    {order?.orderReference || "your order"}
                  </strong>
                  .
                </p>
                <Button onClick={() => void verifyStatus()} variant="secondary">
                  Refresh Status
                </Button>
              </div>
            )}

            <div className="flex items-center justify-center gap-2 text-[11px] text-text-muted pt-3 border-t border-border/60">
              <ShieldCheck className="w-3.5 h-3.5 text-accent" />
              <span>Server-verified payment reconciliation • Cashfree Sandbox</span>
            </div>
          </div>
        </Container>
      </main>

      <Footer />
    </div>
  );
};
