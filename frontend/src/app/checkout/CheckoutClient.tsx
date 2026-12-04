"use client";

import React, { useEffect, useMemo, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import Script from "next/script";
import { useForm, useWatch } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import {
  Header,
  Footer,
  Container,
  Breadcrumb,
  Button,
} from "@/components";
import {
  useCartStore,
  useHasHydrated,
  useAuthStore,
  getCartItemCount,
  CartItem,
} from "@/store";
import {
  ApiClientError,
  createOrder,
  fetchCheckoutQuote,
  fetchPublicStoreConfig,
  initiatePayment,
  isBackendObjectId,
  paiseToRupees,
  type CheckoutQuoteResponse,
  type OrderDTO,
  type PublicStoreConfigDTO,
} from "@/lib/api";
import {
  CASHFREE_SDK_URL,
  getCashfreeSandboxInstance,
} from "@/lib/cashfree";
import { formatCurrency, cn } from "@/lib/utils";
import { useTheme } from "@/theme";
import {
  Lock,
  Truck,
  CreditCard,
  Banknote,
  Smartphone,
  CheckCircle2,
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  ShoppingBag,
  ShieldCheck,
  Sparkles,
  Calendar,
  MapPin,
  Mail,
  Phone,
} from "lucide-react";

// ---------------------------------------------------------------------------
// Zod Validation Schema (Indian Checkout Standards)
// ---------------------------------------------------------------------------
const INDIAN_MOBILE_REGEX = /^(?:\+91|91|0)?[6-9]\d{9}$/;
const INDIAN_PIN_REGEX = /^[1-9]\d{5}$/;

const checkoutSchema = z.object({
  // Customer Details
  firstName: z.string().trim().min(2, "First name must be at least 2 characters"),
  lastName: z.string().trim().min(2, "Last name must be at least 2 characters"),
  studioName: z.string().trim().optional(),

  // Contact
  email: z.string().trim().email("Please enter a valid email address"),
  phone: z
    .string()
    .trim()
    .refine(
      (val) => INDIAN_MOBILE_REGEX.test(val.replace(/[\s()-]/g, "")),
      "Enter a valid 10-digit Indian mobile number (e.g. +91 98765 43210)"
    ),

  // Shipping Address (India)
  addressLine1: z.string().trim().min(5, "Street address is required"),
  addressLine2: z.string().trim().optional(),
  city: z.string().trim().min(2, "City is required"),
  state: z.string().trim().min(2, "State is required"),
  postalCode: z
    .string()
    .trim()
    .refine(
      (val) => INDIAN_PIN_REGEX.test(val.replace(/\s+/g, "")),
      "Enter a valid 6-digit Indian PIN code (e.g. 560001)"
    ),
  country: z.literal("India"),

  // Delivery Information
  deliveryTier: z.enum(["white-glove", "expedited", "studio-pickup"]),
  deliveryWindow: z.enum(["morning", "afternoon", "saturday"]),
  deliveryNotes: z
    .string()
    .trim()
    .max(300, "Keep access notes under 300 characters")
    .optional(),

  // Payment Method (Frontend Preview Only — No Real Gateway or Card Storage)
  paymentMethod: z.enum(["cod", "card", "upi"]),
  acceptTerms: z.boolean().refine((val) => val === true, {
    message: "Please confirm you have reviewed the delivery and reservation terms",
  }),
});

type CheckoutFormValues = z.infer<typeof checkoutSchema>;

interface OrderConfirmationSnapshot {
  orderReference: string;
  items: CartItem[];
  itemCount: number;
  subtotal: number;
  savings: number;
  deliveryFee: number | null;
  deliveryLabel: string;
  deliveryPendingLabel: string;
  taxAmount: number | null;
  taxLabel: string;
  taxPendingLabel: string;
  hasPendingCharges: boolean;
  total: number;
  customer: CheckoutFormValues;
}

const DELIVERY_WINDOWS: Record<CheckoutFormValues["deliveryWindow"], string> = {
  morning: "Weekday Morning (9:00 AM – 12:00 PM IST)",
  afternoon: "Weekday Afternoon (12:00 PM – 5:00 PM IST)",
  saturday: "Saturday Appointment (10:00 AM – 2:00 PM IST)",
};

const PAYMENT_LABELS: Record<CheckoutFormValues["paymentMethod"], string> = {
  cod: "Cash on Delivery (COD)",
  card: "Card (Cashfree Sandbox)",
  upi: "UPI (Cashfree Sandbox)",
};

const BLOCKING_REASON_MESSAGES: Record<string, string> = {
  UNAPPROVED_PRODUCT_PRICING: "One or more selected items are awaiting final INR pricing approval.",
  INR_PRICING_APPROVAL_PENDING: "INR pricing approval is currently pending.",
  TAX_CONFIGURATION_PENDING: "GST tax configuration is pending business approval.",
  SHIPPING_CONFIGURATION_PENDING: "Delivery tier configuration is pending business approval.",
  RESERVATION_CONFIGURATION_PENDING: "Inventory reservation rules are pending configuration.",
  COD_CONFIGURATION_PENDING: "Cash on Delivery is not currently enabled.",
};

function createClientIdempotencyKey(): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return crypto.randomUUID();
  }
  return `idem-${Date.now()}-${Math.random().toString(36).slice(2, 12)}`;
}

function CheckoutSkeleton() {
  return (
    <div className="animate-pulse space-y-8">
      <div className="space-y-3 pb-6 border-b border-border">
        <div className="h-3 w-36 bg-surface-subtle rounded" />
        <div className="h-10 w-64 bg-surface-subtle rounded" />
      </div>
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12">
        <div className="lg:col-span-7 space-y-6">
          {[1, 2, 3].map((i) => (
            <div
              key={i}
              className="p-6 bg-surface border border-border rounded-card space-y-4"
            >
              <div className="h-5 w-48 bg-surface-subtle rounded" />
              <div className="grid grid-cols-2 gap-4">
                <div className="h-11 bg-surface-subtle rounded" />
                <div className="h-11 bg-surface-subtle rounded" />
              </div>
              <div className="h-11 bg-surface-subtle rounded" />
            </div>
          ))}
        </div>
        <div className="lg:col-span-5">
          <div className="p-6 bg-surface border border-border rounded-card space-y-4">
            <div className="h-6 w-40 bg-surface-subtle rounded" />
            <div className="h-20 bg-surface-subtle rounded" />
            <div className="h-16 bg-surface-subtle rounded" />
            <div className="h-12 bg-surface-subtle rounded" />
          </div>
        </div>
      </div>
    </div>
  );
}

const inputBaseClass =
  "w-full px-3.5 py-2.5 bg-background border rounded-input text-xs sm:text-sm text-primary placeholder:text-text-muted/55 focus:outline-none focus:ring-1 transition-colors";

export const CheckoutClient: React.FC = () => {
  const { brand, commerce } = useTheme();
  const hasHydrated = useHasHydrated();

  const items = useCartStore((state) => state.items);
  const hasLoaded = useCartStore((state) => state.hasLoaded);
  const clearCart = useCartStore((state) => state.clearCart);
  const user = useAuthStore((state) => state.user);

  const [isProcessing, setIsProcessing] = useState(false);
  const [submissionError, setSubmissionError] = useState<string | null>(null);
  const [orderConfirmation, setOrderConfirmation] =
    useState<OrderConfirmationSnapshot | null>(null);
  const [storeConfig, setStoreConfig] = useState<PublicStoreConfigDTO | null>(null);
  const [quote, setQuote] = useState<CheckoutQuoteResponse | null>(null);
  const [isQuoting, setIsQuoting] = useState(false);
  const [quoteError, setQuoteError] = useState<string | null>(null);
  const [quoteRefreshTick, setQuoteRefreshTick] = useState(0);
  const [sdkError, setSdkError] = useState<string | null>(null);
  const [orderAttempt, setOrderAttempt] = useState<{
    signature: string;
    orderIdempotencyKey: string;
    order: OrderDTO | null;
    paymentIdempotencyKey: string | null;
  }>(() => {
    if (typeof window !== "undefined") {
      try {
        const raw = window.sessionStorage.getItem("auren-checkout-idempotency");
        if (raw) {
          const parsed = JSON.parse(raw) as {
            signature?: string;
            orderIdempotencyKey?: string;
            paymentIdempotencyKey?: string | null;
          };
          if (parsed.signature && parsed.orderIdempotencyKey) {
            return {
              signature: parsed.signature,
              orderIdempotencyKey: parsed.orderIdempotencyKey,
              order: null,
              paymentIdempotencyKey: parsed.paymentIdempotencyKey ?? null,
            };
          }
        }
      } catch {
        // ignore storage parse failure
      }
    }
    return {
      signature: "",
      orderIdempotencyKey: "",
      order: null,
      paymentIdempotencyKey: null,
    };
  });

  const formatPrice = (amount: number) =>
    formatCurrency(amount, commerce.currency.code, commerce.currency.locale);

  const formatPaise = (paise: number) => formatPrice(paiseToRupees(paise));

  const {
    register,
    handleSubmit,
    control,
    setValue,
    getValues,
    formState: { errors, submitCount },
  } = useForm<CheckoutFormValues>({
    resolver: zodResolver(checkoutSchema),
    mode: "onTouched",
    defaultValues: {
      firstName: "",
      lastName: "",
      studioName: "",
      email: "",
      phone: "",
      addressLine1: "",
      addressLine2: "",
      city: "",
      state: "",
      postalCode: "",
      country: "India",
      deliveryTier: "white-glove",
      deliveryWindow: "morning",
      deliveryNotes: "",
      paymentMethod: "card",
      acceptTerms: false,
    },
  });

  const selectedDeliveryTier = useWatch({ control, name: "deliveryTier" });
  const selectedPaymentMethod = useWatch({ control, name: "paymentMethod" });
  const watchedPostalCode = useWatch({ control, name: "postalCode" });
  const watchedCity = useWatch({ control, name: "city" });
  const watchedState = useWatch({ control, name: "state" });

  useEffect(() => {
    const controller = new AbortController();
    fetchPublicStoreConfig(controller.signal)
      .then((cfg) => setStoreConfig(cfg))
      .catch(() => {
        // Quote endpoint also enforces and reports storeConfig readiness
      });
    return () => controller.abort();
  }, []);

  useEffect(() => {
    if (!user) return;
    if (!getValues("firstName") && user.firstName) {
      setValue("firstName", user.firstName, { shouldDirty: false });
    }
    if (!getValues("lastName") && user.lastName) {
      setValue("lastName", user.lastName, { shouldDirty: false });
    }
    if (!getValues("email") && user.email) {
      setValue("email", user.email, { shouldDirty: false });
    }
    if (!getValues("phone") && user.phone) {
      setValue("phone", user.phone, { shouldDirty: false });
    }
    if (!getValues("studioName") && user.studioName) {
      setValue("studioName", user.studioName, { shouldDirty: false });
    }
  }, [user, getValues, setValue]);

  const itemCount = getCartItemCount(items);
  const deliveryOptions = commerce.deliveryTiers;
  const activeDeliveryOption =
    deliveryOptions.find((opt) => opt.id === selectedDeliveryTier) ||
    deliveryOptions[0];

  const hasLegacyCartItems = useMemo(
    () => items.some((item) => !isBackendObjectId(item.productId)),
    [items]
  );

  const quoteItemsPayload = useMemo(
    () =>
      items.map((item) => ({
        productId: item.productId,
        variantId: item.variantId || item.selectedColor?.name || "default",
        quantity: item.quantity,
      })),
    [items]
  );

  const cartSignature = useMemo(
    () => JSON.stringify({ items: quoteItemsPayload, tier: selectedDeliveryTier }),
    [quoteItemsPayload, selectedDeliveryTier]
  );

  useEffect(() => {
    if (!hasHydrated || !hasLoaded || items.length === 0 || hasLegacyCartItems) {
      return;
    }

    const controller = new AbortController();
    Promise.resolve().then(() => {
      if (!controller.signal.aborted) {
        setIsQuoting(true);
        setQuoteError(null);
      }
    });

    const cleanPin = watchedPostalCode?.replace(/\s+/g, "").trim();
    const validPin = cleanPin && INDIAN_PIN_REGEX.test(cleanPin) ? cleanPin : undefined;

    fetchCheckoutQuote(
      {
        items: quoteItemsPayload,
        deliveryTier: selectedDeliveryTier,
        ...(validPin || watchedCity?.trim() || watchedState?.trim()
          ? {
              shippingAddress: {
                ...(watchedCity?.trim().length >= 2 ? { city: watchedCity.trim() } : {}),
                ...(watchedState?.trim().length >= 2 ? { state: watchedState.trim() } : {}),
                ...(validPin ? { postalCode: validPin } : {}),
                country: "India",
              },
            }
          : {}),
      },
      controller.signal
    )
      .then((res) => {
        if (!controller.signal.aborted) {
          setQuote(res);
        }
      })
      .catch((err: unknown) => {
        if (err instanceof Error && err.name === "AbortError") return;
        setQuote(null);
        setQuoteError(
          err instanceof ApiClientError
            ? err.message
            : "Unable to calculate checkout quote from server."
        );
      })
      .finally(() => {
        if (!controller.signal.aborted) {
          setIsQuoting(false);
        }
      });

    return () => controller.abort();
  }, [
    hasHydrated,
    hasLoaded,
    hasLegacyCartItems,
    items.length,
    quoteItemsPayload,
    selectedDeliveryTier,
    watchedPostalCode,
    watchedCity,
    watchedState,
    quoteRefreshTick,
  ]);

  const activeQuote = items.length > 0 && !hasLegacyCartItems ? quote : null;
  const activeQuoteError =
    items.length > 0 && !hasLegacyCartItems ? quoteError : null;
  const subtotalPaise = activeQuote?.provisionalMerchandiseSubtotalPaise ?? null;
  const savingsPaise = activeQuote?.provisionalSavingsPaise ?? null;
  const deliveryFeePaise = activeQuote?.shipping.isConfigured
    ? activeQuote.shipping.feePaise
    : null;
  const taxPaise = activeQuote?.tax.isConfigured ? activeQuote.tax.taxPaise : null;
  const payableTotalPaise =
    activeQuote?.canPlaceOrder && activeQuote.payableTotalPaise !== null
      ? activeQuote.payableTotalPaise
      : null;

  const isQuoteReadyForOrder = Boolean(
    activeQuote?.canPlaceOrder &&
      activeQuote?.canInitiatePayment &&
      payableTotalPaise !== null
  );

  const codConfig = storeConfig?.cod;
  const isCodEligible = Boolean(
    codConfig?.isApproved &&
      codConfig?.isEnabled &&
      (codConfig.maxOrderTotalPaise === null ||
        payableTotalPaise === null ||
        payableTotalPaise <= codConfig.maxOrderTotalPaise)
  );
  const codDisabledReason = !storeConfig
    ? "Checking Cash on Delivery availability..."
    : !codConfig?.isApproved || !codConfig?.isEnabled
      ? "Cash on Delivery is currently disabled by store configuration."
      : codConfig.maxOrderTotalPaise !== null &&
          payableTotalPaise !== null &&
          payableTotalPaise > codConfig.maxOrderTotalPaise
        ? `Cash on Delivery is available only for orders up to ${formatPaise(codConfig.maxOrderTotalPaise)}.`
        : null;

  useEffect(() => {
    if (storeConfig && !isCodEligible && selectedPaymentMethod === "cod") {
      setValue("paymentMethod", "card", { shouldDirty: false });
    }
  }, [storeConfig, isCodEligible, selectedPaymentMethod, setValue]);

  const hasValidationErrors =
    submitCount > 0 && Object.keys(errors).length > 0;

  const onSubmit = async (data: CheckoutFormValues) => {
    if (isProcessing) return;
    setSubmissionError(null);

    if (items.length === 0) {
      setSubmissionError(
        "Your Sanctuary Bag is empty. Add furnishings before completing your reservation."
      );
      return;
    }

    if (!activeQuote || !activeQuote.canPlaceOrder || !activeQuote.canInitiatePayment) {
      setSubmissionError(
        "Checkout is temporarily unavailable pending business configuration approval."
      );
      return;
    }

    if (data.paymentMethod === "cod" && !isCodEligible) {
      setSubmissionError(
        codDisabledReason || "Cash on Delivery is not eligible for this order."
      );
      return;
    }

    if (sdkError && data.paymentMethod !== "cod") {
      setSubmissionError(sdkError);
      return;
    }

    setIsProcessing(true);

    try {
      const sameSignature = orderAttempt.signature === cartSignature;
      const orderIdempotencyKey =
        sameSignature && orderAttempt.orderIdempotencyKey
          ? orderAttempt.orderIdempotencyKey
          : createClientIdempotencyKey();

      if (typeof window !== "undefined") {
        window.sessionStorage.setItem(
          "auren-checkout-idempotency",
          JSON.stringify({
            signature: cartSignature,
            orderIdempotencyKey,
          })
        );
      }

      let activeOrder = sameSignature ? orderAttempt.order : null;
      if (!activeOrder) {
        const orderRes = await createOrder(
          {
            customer: {
              firstName: data.firstName,
              lastName: data.lastName,
              ...(data.studioName ? { studioName: data.studioName } : {}),
              email: data.email,
              phone: data.phone,
            },
            shippingAddress: {
              addressLine1: data.addressLine1,
              ...(data.addressLine2 ? { addressLine2: data.addressLine2 } : {}),
              city: data.city,
              state: data.state,
              postalCode: data.postalCode.replace(/\s+/g, ""),
              country: "India",
            },
            delivery: {
              tier: data.deliveryTier,
              window: data.deliveryWindow,
              ...(data.deliveryNotes ? { notes: data.deliveryNotes } : {}),
            },
            paymentMethod: data.paymentMethod,
            items: quoteItemsPayload,
          },
          orderIdempotencyKey
        );
        activeOrder = orderRes.order;
        setOrderAttempt({
          signature: cartSignature,
          orderIdempotencyKey,
          order: activeOrder,
          paymentIdempotencyKey: null,
        });
      }

      if (data.paymentMethod === "cod") {
        if (
          activeOrder.orderStatus !== "placed" ||
          activeOrder.paymentStatus !== "cod_pending"
        ) {
          throw new Error(
            "Unexpected COD order state returned by server. Please check your order status."
          );
        }
        const snapshot: OrderConfirmationSnapshot = {
          orderReference: activeOrder.orderReference,
          items: [...items],
          itemCount,
          subtotal: paiseToRupees(activeOrder.merchandiseSubtotalPaise),
          savings: paiseToRupees(activeOrder.savingsPaise),
          deliveryFee: paiseToRupees(activeOrder.shippingFeePaise),
          deliveryLabel: activeOrder.delivery.label,
          deliveryPendingLabel: activeDeliveryOption.pendingLabel,
          taxAmount: paiseToRupees(activeOrder.taxPaise),
          taxLabel: activeQuote.tax.label,
          taxPendingLabel: "GST",
          hasPendingCharges: false,
          total: paiseToRupees(activeOrder.totalPaise),
          customer: data,
        };
        setOrderConfirmation(snapshot);
        await clearCart();
        if (typeof window !== "undefined") {
          window.sessionStorage.removeItem("auren-checkout-idempotency");
          window.scrollTo({ top: 0, behavior: "smooth" });
        }
        return;
      }

      const paymentIdempotencyKey =
        sameSignature && orderAttempt.paymentIdempotencyKey
          ? orderAttempt.paymentIdempotencyKey
          : createClientIdempotencyKey();

      if (!sameSignature || !orderAttempt.paymentIdempotencyKey) {
        setOrderAttempt({
          signature: cartSignature,
          orderIdempotencyKey,
          order: activeOrder,
          paymentIdempotencyKey,
        });
        if (typeof window !== "undefined") {
          window.sessionStorage.setItem(
            "auren-checkout-idempotency",
            JSON.stringify({
              signature: cartSignature,
              orderIdempotencyKey,
              paymentIdempotencyKey,
            })
          );
        }
      }

      const paymentSession = await initiatePayment(
        activeOrder.orderReference,
        paymentIdempotencyKey
      );

      if (typeof window !== "undefined") {
        window.sessionStorage.setItem(
          "auren-pending-payment",
          JSON.stringify({
            orderReference: activeOrder.orderReference,
            paymentReference: paymentSession.paymentReference,
          })
        );
      }

      const cashfree = getCashfreeSandboxInstance();
      const checkoutResult = await cashfree.checkout({
        paymentSessionId: paymentSession.paymentSessionId,
        redirectTarget: "_self",
      });

      if (checkoutResult?.error) {
        setSubmissionError(
          checkoutResult.error.message ||
            "Payment window could not be completed. Please try again."
        );
      }
    } catch (error) {
      if (error instanceof ApiClientError && error.statusCode === 409) {
        setQuoteRefreshTick((t) => t + 1);
      }
      setSubmissionError(
        error instanceof Error
          ? error.message
          : "Unable to process checkout right now. Please try again."
      );
    } finally {
      setIsProcessing(false);
    }
  };

  const onInvalid = () => {
    setSubmissionError(
      "Please review the highlighted fields below to complete your architectural order details."
    );
  };

  return (
    <div className="min-h-screen flex flex-col bg-background text-text-main selection:bg-accent selection:text-white">
      <Script
        src={CASHFREE_SDK_URL}
        strategy="afterInteractive"
        onError={() =>
          setSdkError(
            "Unable to load the Cashfree Sandbox Checkout SDK. Please refresh and try again."
          )
        }
      />
      <Header />

      <main className="flex-1 py-8 sm:py-12">
        <Container size="2xl">
          {/* Breadcrumb */}
          <div className="mb-8">
            <Breadcrumb
              items={[
                { label: "Furnishings", href: "/products" },
                { label: "Shopping Bag", href: "/cart" },
                {
                  label: orderConfirmation ? "Order Confirmed" : "Checkout",
                  isCurrent: true,
                },
              ]}
            />
          </div>

          {!hasHydrated || !hasLoaded ? (
            <CheckoutSkeleton />
          ) : orderConfirmation ? (
            /* ============================================================= */
            /* SUCCESS STATE: MOCK ORDER RESERVATION CONFIRMED               */
            /* ============================================================= */
            <section
              aria-label="Order Confirmation"
              className="max-w-4xl mx-auto space-y-8 animate-fadeIn"
            >
              {/* Confirmation Hero Card */}
              <div className="p-8 sm:p-10 bg-surface border border-border rounded-card shadow-card text-center space-y-5">
                <div className="w-16 h-16 mx-auto rounded-full bg-success/10 border border-success/30 flex items-center justify-center text-success">
                  <CheckCircle2 className="w-8 h-8 stroke-[1.75]" />
                </div>

                <div className="space-y-2">
                  <span className="inline-flex items-center gap-1.5 text-[10px] sm:text-[11px] font-semibold uppercase tracking-[0.25em] text-accent">
                    <Sparkles className="w-3.5 h-3.5" />
                    Frontend Reservation Confirmed
                  </span>
                  <h1 className="text-3xl sm:text-4xl font-normal font-heading text-primary tracking-tight">
                    Thank You, {orderConfirmation.customer.firstName}
                  </h1>
                  <p className="text-xs sm:text-sm text-text-muted font-light max-w-lg mx-auto leading-relaxed">
                    Your {brand.name} preview summary has been recorded locally for{" "}
                    <strong className="font-medium text-primary">
                      {orderConfirmation.customer.email}
                    </strong>
                    . No real charge was processed and no backend order was created.
                  </p>
                </div>

                <div className="inline-flex flex-wrap items-center justify-center gap-4 px-5 py-2.5 bg-surface-subtle border border-border rounded-badge text-xs">
                  <span className="text-text-muted">Reference Number:</span>
                  <span className="font-mono font-semibold text-primary tracking-wider">
                    {orderConfirmation.orderReference}
                  </span>
                </div>
              </div>

              {/* Client, Delivery & Payment Summary Grid */}
              <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                <div className="p-6 bg-surface border border-border rounded-card space-y-2.5 text-xs">
                  <div className="flex items-center gap-2 text-[10px] font-semibold uppercase tracking-[0.2em] text-accent">
                    <MapPin className="w-3.5 h-3.5" />
                    <span>Shipping Destination</span>
                  </div>
                  <p className="font-medium text-primary text-sm">
                    {orderConfirmation.customer.firstName}{" "}
                    {orderConfirmation.customer.lastName}
                  </p>
                  {orderConfirmation.customer.studioName && (
                    <p className="text-text-muted">
                      {orderConfirmation.customer.studioName}
                    </p>
                  )}
                  <p className="text-text-muted leading-relaxed">
                    {orderConfirmation.customer.addressLine1}
                    {orderConfirmation.customer.addressLine2
                      ? `, ${orderConfirmation.customer.addressLine2}`
                      : ""}
                    <br />
                    {orderConfirmation.customer.city},{" "}
                    {orderConfirmation.customer.state} –{" "}
                    {orderConfirmation.customer.postalCode}
                    <br />
                    {orderConfirmation.customer.country}
                  </p>
                </div>

                <div className="p-6 bg-surface border border-border rounded-card space-y-2.5 text-xs">
                  <div className="flex items-center gap-2 text-[10px] font-semibold uppercase tracking-[0.2em] text-accent">
                    <Truck className="w-3.5 h-3.5" />
                    <span>Delivery Coordination</span>
                  </div>
                  <p className="font-medium text-primary text-sm">
                    {orderConfirmation.deliveryLabel}
                  </p>
                  <p className="text-text-muted">
                    Preferred Window:{" "}
                    {
                      DELIVERY_WINDOWS[
                        orderConfirmation.customer.deliveryWindow
                      ]
                    }
                  </p>
                  <p className="text-text-muted flex items-center gap-1.5 pt-1">
                    <Phone className="w-3 h-3 text-accent" />
                    <span>{orderConfirmation.customer.phone}</span>
                  </p>
                </div>

                <div className="p-6 bg-surface border border-border rounded-card space-y-2.5 text-xs">
                  <div className="flex items-center gap-2 text-[10px] font-semibold uppercase tracking-[0.2em] text-accent">
                    <CreditCard className="w-3.5 h-3.5" />
                    <span>Payment Selection</span>
                  </div>
                  <p className="font-medium text-primary text-sm">
                    {PAYMENT_LABELS[orderConfirmation.customer.paymentMethod]}
                  </p>
                  <p className="text-text-muted font-light">
                    Payment processing will connect upon backend integration.
                  </p>
                  <p className="text-text-muted flex items-center gap-1.5 pt-1">
                    <Mail className="w-3 h-3 text-accent" />
                    <span>{orderConfirmation.customer.email}</span>
                  </p>
                </div>
              </div>

              {/* Reserved Items & Financial Receipt */}
              <div className="p-6 sm:p-8 bg-surface border border-border rounded-card shadow-subtle space-y-6">
                <div className="flex items-center justify-between pb-4 border-b border-border">
                  <h2 className="text-xl font-normal font-heading text-primary">
                    Reserved Furnishings ({orderConfirmation.itemCount})
                  </h2>
                  <span className="text-xs uppercase tracking-widest text-text-muted">
                    {orderConfirmation.hasPendingCharges
                      ? "Provisional Summary"
                      : "Confirmed Summary"}
                  </span>
                </div>

                <ul className="divide-y divide-border/70">
                  {orderConfirmation.items.map((item) => (
                    <li
                      key={item.cartItemId}
                      className="py-4 flex items-center gap-4"
                    >
                      <div className="relative w-16 aspect-[4/5] rounded-card overflow-hidden bg-surface-subtle border border-border shrink-0">
                        <Image
                          src={item.image}
                          alt={item.name}
                          fill
                          sizes="64px"
                          className="object-cover"
                        />
                      </div>
                      <div className="flex-1 min-w-0">
                        <p className="text-sm font-heading text-primary truncate">
                          {item.name}
                        </p>
                        <p className="text-xs text-text-muted mt-0.5">
                          Qty {item.quantity}
                          {item.selectedColor
                            ? ` • Finish: ${item.selectedColor.name}`
                            : ""}
                        </p>
                      </div>
                      <p className="text-sm font-medium text-primary shrink-0">
                        {formatPrice(item.price * item.quantity)}
                      </p>
                    </li>
                  ))}
                </ul>

                <dl className="pt-4 border-t border-border space-y-2 text-xs sm:text-sm">
                  <div className="flex justify-between text-text-muted">
                    <dt>Subtotal</dt>
                    <dd className="font-medium text-primary">
                      {formatPrice(orderConfirmation.subtotal)}
                    </dd>
                  </div>
                  <div className="flex justify-between text-text-muted">
                    <dt>Delivery ({orderConfirmation.deliveryLabel})</dt>
                    <dd className="font-medium text-primary">
                      {orderConfirmation.deliveryFee === null ? (
                        <span className="italic text-text-muted font-normal">
                          {orderConfirmation.deliveryPendingLabel}
                        </span>
                      ) : orderConfirmation.deliveryFee === 0 ? (
                        <span className="text-success">Complimentary</span>
                      ) : (
                        formatPrice(orderConfirmation.deliveryFee)
                      )}
                    </dd>
                  </div>
                  <div className="flex justify-between text-text-muted">
                    <dt>{orderConfirmation.taxLabel}</dt>
                    <dd className="font-medium text-primary">
                      {orderConfirmation.taxAmount !== null ? (
                        formatPrice(orderConfirmation.taxAmount)
                      ) : (
                        <span className="italic text-text-muted font-normal">
                          {orderConfirmation.taxPendingLabel}
                        </span>
                      )}
                    </dd>
                  </div>
                  <div className="pt-3 border-t border-border flex justify-between items-baseline">
                    <dt className="text-sm uppercase tracking-widest font-semibold text-primary">
                      {orderConfirmation.hasPendingCharges
                        ? "Provisional Total"
                        : "Total Reserved"}
                    </dt>
                    <dd className="text-2xl font-heading text-primary">
                      {formatPrice(orderConfirmation.total)}
                    </dd>
                  </div>
                </dl>

                {orderConfirmation.hasPendingCharges && (
                  <p className="p-3 bg-surface-subtle/70 border border-border rounded-card text-[11px] text-text-muted font-light leading-relaxed">
                    Applicable GST and delivery charges are pending business approval. This provisional figure is not final until rates are configured.
                  </p>
                )}
              </div>

              <div className="flex flex-col sm:flex-row items-center justify-center gap-4 pt-2">
                <Link href="/products">
                  <Button
                    variant="primary"
                    size="lg"
                    rightIcon={<ArrowRight className="w-3.5 h-3.5" />}
                  >
                    Continue Shopping
                  </Button>
                </Link>
                <Link href="/">
                  <Button variant="outline" size="lg">
                    Return to Home
                  </Button>
                </Link>
              </div>
            </section>
          ) : items.length === 0 ? (
            /* ============================================================= */
            /* EMPTY CART GUARD ON CHECKOUT                                  */
            /* ============================================================= */
            <section
              aria-label="Empty Checkout Bag"
              className="max-w-xl mx-auto py-16 px-8 bg-surface border border-border rounded-card shadow-card text-center space-y-6"
            >
              <div className="w-14 h-14 mx-auto rounded-full bg-surface-subtle border border-border flex items-center justify-center text-accent">
                <ShoppingBag className="w-6 h-6 stroke-[1.5]" />
              </div>
              <div className="space-y-2">
                <span className="text-[10px] font-semibold uppercase tracking-[0.25em] text-accent block">
                  Checkout Unavailable
                </span>
                <h1 className="text-2xl sm:text-3xl font-normal font-heading text-primary">
                  Your Sanctuary Bag is Empty
                </h1>
                <p className="text-xs sm:text-sm text-text-muted font-light leading-relaxed">
                  Please add at least one piece from our curated collection before proceeding to delivery and checkout.
                </p>
              </div>
              <div className="flex flex-col sm:flex-row items-center justify-center gap-3 pt-2">
                <Link href="/products">
                  <Button
                    variant="primary"
                    size="lg"
                    rightIcon={<ArrowRight className="w-3.5 h-3.5" />}
                  >
                    Explore Collection
                  </Button>
                </Link>
                <Link href="/cart">
                  <Button variant="outline" size="lg">
                    Return to Bag
                  </Button>
                </Link>
              </div>
            </section>
          ) : (
            /* ============================================================= */
            /* CHECKOUT FORM & ORDER SUMMARY                                 */
            /* ============================================================= */
            <div className="space-y-8">
              {/* Page Header */}
              <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-6 border-b border-border">
                <div>
                  <span className="text-[10px] sm:text-[11px] font-semibold uppercase tracking-[0.25em] text-accent block mb-2">
                    Architectural Concierge Checkout • {brand.name}
                  </span>
                  <h1 className="text-3xl sm:text-4xl font-normal font-heading text-primary tracking-tight">
                    Delivery &amp; Reservation
                  </h1>
                </div>
                <Link
                  href="/cart"
                  className="inline-flex items-center gap-1.5 text-xs uppercase tracking-widest font-medium text-text-muted hover:text-primary transition-colors"
                >
                  <ArrowLeft className="w-3.5 h-3.5" />
                  <span>Edit Sanctuary Bag ({itemCount})</span>
                </Link>
              </div>

              {/* Global Validation / Submission Error Alert */}
              {(submissionError || hasValidationErrors) && (
                <div
                  role="alert"
                  className="p-4 bg-error/8 border border-error/40 rounded-card flex items-start gap-3 text-xs sm:text-sm text-error animate-fadeIn"
                >
                  <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                  <div>
                    <p className="font-semibold">
                      Action Required Before Continuing
                    </p>
                    <p className="font-light mt-0.5">
                      {submissionError ||
                        "Please review the highlighted fields below to continue."}
                    </p>
                  </div>
                </div>
              )}

              <form
                onSubmit={handleSubmit(onSubmit, onInvalid)}
                noValidate
                className="w-full grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-start"
              >
                {/* --------------------------------------------------------- */}
                {/* LEFT COLUMN: FORM SECTIONS (7 COLS)                       */}
                {/* --------------------------------------------------------- */}
                <div className="w-full min-w-0 lg:col-span-7 space-y-6">
                  {/* 1. CUSTOMER DETAILS + EMAIL & PHONE */}
                  <section
                    aria-labelledby="checkout-customer-heading"
                    className="p-6 sm:p-7 bg-surface border border-border rounded-card shadow-subtle space-y-5"
                  >
                    <div className="flex items-center justify-between pb-3 border-b border-border/70">
                      <div>
                        <span className="text-[10px] font-semibold uppercase tracking-[0.2em] text-accent block">
                          Step 01
                        </span>
                        <h2
                          id="checkout-customer-heading"
                          className="text-xl font-normal font-heading text-primary mt-0.5"
                        >
                          Client &amp; Contact Information
                        </h2>
                      </div>
                      <span className="text-[11px] text-text-muted">
                        Required *
                      </span>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      {/* First Name */}
                      <div className="space-y-1.5">
                        <label
                          htmlFor="firstName"
                          className="block text-[11px] font-medium uppercase tracking-widest text-text-muted"
                        >
                          First Name *
                        </label>
                        <input
                          id="firstName"
                          type="text"
                          autoComplete="given-name"
                          placeholder="Aarav"
                          aria-invalid={!!errors.firstName}
                          aria-describedby={
                            errors.firstName ? "firstName-error" : undefined
                          }
                          {...register("firstName")}
                          className={cn(
                            inputBaseClass,
                            errors.firstName
                              ? "border-error focus:border-error focus:ring-error"
                              : "border-border focus:border-accent focus:ring-accent"
                          )}
                        />
                        {errors.firstName && (
                          <p
                            id="firstName-error"
                            className="text-[11px] text-error font-medium"
                          >
                            {errors.firstName.message}
                          </p>
                        )}
                      </div>

                      {/* Last Name */}
                      <div className="space-y-1.5">
                        <label
                          htmlFor="lastName"
                          className="block text-[11px] font-medium uppercase tracking-widest text-text-muted"
                        >
                          Last Name *
                        </label>
                        <input
                          id="lastName"
                          type="text"
                          autoComplete="family-name"
                          placeholder="Mehta"
                          aria-invalid={!!errors.lastName}
                          aria-describedby={
                            errors.lastName ? "lastName-error" : undefined
                          }
                          {...register("lastName")}
                          className={cn(
                            inputBaseClass,
                            errors.lastName
                              ? "border-error focus:border-error focus:ring-error"
                              : "border-border focus:border-accent focus:ring-accent"
                          )}
                        />
                        {errors.lastName && (
                          <p
                            id="lastName-error"
                            className="text-[11px] text-error font-medium"
                          >
                            {errors.lastName.message}
                          </p>
                        )}
                      </div>
                    </div>

                    {/* Studio / Residence Label (Optional) */}
                    <div className="space-y-1.5">
                      <label
                        htmlFor="studioName"
                        className="block text-[11px] font-medium uppercase tracking-widest text-text-muted"
                      >
                        Architecture Studio or Residence Name (Optional)
                      </label>
                      <input
                        id="studioName"
                        type="text"
                        autoComplete="organization"
                        placeholder="Atelier South"
                        {...register("studioName")}
                        className={cn(
                          inputBaseClass,
                          "border-border focus:border-accent focus:ring-accent"
                        )}
                      />
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      {/* Email */}
                      <div className="space-y-1.5">
                        <label
                          htmlFor="email"
                          className="block text-[11px] font-medium uppercase tracking-widest text-text-muted"
                        >
                          Email Address *
                        </label>
                        <input
                          id="email"
                          type="email"
                          autoComplete="email"
                          placeholder="aarav@atelier.in"
                          aria-invalid={!!errors.email}
                          aria-describedby={
                            errors.email ? "email-error" : undefined
                          }
                          {...register("email")}
                          className={cn(
                            inputBaseClass,
                            errors.email
                              ? "border-error focus:border-error focus:ring-error"
                              : "border-border focus:border-accent focus:ring-accent"
                          )}
                        />
                        {errors.email && (
                          <p
                            id="email-error"
                            className="text-[11px] text-error font-medium"
                          >
                            {errors.email.message}
                          </p>
                        )}
                      </div>

                      {/* Indian Mobile Number */}
                      <div className="space-y-1.5">
                        <label
                          htmlFor="phone"
                          className="block text-[11px] font-medium uppercase tracking-widest text-text-muted"
                        >
                          Mobile Number (India) *
                        </label>
                        <input
                          id="phone"
                          type="tel"
                          autoComplete="tel"
                          placeholder="+91 98765 43210"
                          aria-invalid={!!errors.phone}
                          aria-describedby={
                            errors.phone ? "phone-error" : undefined
                          }
                          {...register("phone")}
                          className={cn(
                            inputBaseClass,
                            errors.phone
                              ? "border-error focus:border-error focus:ring-error"
                              : "border-border focus:border-accent focus:ring-accent"
                          )}
                        />
                        {errors.phone && (
                          <p
                            id="phone-error"
                            className="text-[11px] text-error font-medium"
                          >
                            {errors.phone.message}
                          </p>
                        )}
                      </div>
                    </div>
                  </section>

                  {/* 2. SHIPPING ADDRESS (INDIA) */}
                  <section
                    aria-labelledby="checkout-shipping-heading"
                    className="p-6 sm:p-7 bg-surface border border-border rounded-card shadow-subtle space-y-5"
                  >
                    <div className="pb-3 border-b border-border/70">
                      <span className="text-[10px] font-semibold uppercase tracking-[0.2em] text-accent block">
                        Step 02
                      </span>
                      <h2
                        id="checkout-shipping-heading"
                        className="text-xl font-normal font-heading text-primary mt-0.5"
                      >
                        Shipping Address
                      </h2>
                    </div>

                    <div className="space-y-4">
                      {/* Street Address */}
                      <div className="space-y-1.5">
                        <label
                          htmlFor="addressLine1"
                          className="block text-[11px] font-medium uppercase tracking-widest text-text-muted"
                        >
                          Street Address / Building *
                        </label>
                        <input
                          id="addressLine1"
                          type="text"
                          autoComplete="street-address"
                          placeholder="14 Lavelle Road, Shanthala Nagar"
                          aria-invalid={!!errors.addressLine1}
                          aria-describedby={
                            errors.addressLine1
                              ? "addressLine1-error"
                              : undefined
                          }
                          {...register("addressLine1")}
                          className={cn(
                            inputBaseClass,
                            errors.addressLine1
                              ? "border-error focus:border-error focus:ring-error"
                              : "border-border focus:border-accent focus:ring-accent"
                          )}
                        />
                        {errors.addressLine1 && (
                          <p
                            id="addressLine1-error"
                            className="text-[11px] text-error font-medium"
                          >
                            {errors.addressLine1.message}
                          </p>
                        )}
                      </div>

                      {/* Apt / Floor / Landmark */}
                      <div className="space-y-1.5">
                        <label
                          htmlFor="addressLine2"
                          className="block text-[11px] font-medium uppercase tracking-widest text-text-muted"
                        >
                          Apartment, Floor, or Landmark (Optional)
                        </label>
                        <input
                          id="addressLine2"
                          type="text"
                          autoComplete="address-line2"
                          placeholder="Apartment 4B / Service Lift Access"
                          {...register("addressLine2")}
                          className={cn(
                            inputBaseClass,
                            "border-border focus:border-accent focus:ring-accent"
                          )}
                        />
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                        {/* City */}
                        <div className="space-y-1.5">
                          <label
                            htmlFor="city"
                            className="block text-[11px] font-medium uppercase tracking-widest text-text-muted"
                          >
                            City *
                          </label>
                          <input
                            id="city"
                            type="text"
                            autoComplete="address-level2"
                            placeholder="Bengaluru"
                            aria-invalid={!!errors.city}
                            {...register("city")}
                            className={cn(
                              inputBaseClass,
                              errors.city
                                ? "border-error focus:border-error focus:ring-error"
                                : "border-border focus:border-accent focus:ring-accent"
                            )}
                          />
                          {errors.city && (
                            <p className="text-[11px] text-error font-medium">
                              {errors.city.message}
                            </p>
                          )}
                        </div>

                        {/* State */}
                        <div className="space-y-1.5">
                          <label
                            htmlFor="state"
                            className="block text-[11px] font-medium uppercase tracking-widest text-text-muted"
                          >
                            State / UT *
                          </label>
                          <input
                            id="state"
                            type="text"
                            autoComplete="address-level1"
                            placeholder="Karnataka"
                            aria-invalid={!!errors.state}
                            {...register("state")}
                            className={cn(
                              inputBaseClass,
                              errors.state
                                ? "border-error focus:border-error focus:ring-error"
                                : "border-border focus:border-accent focus:ring-accent"
                            )}
                          />
                          {errors.state && (
                            <p className="text-[11px] text-error font-medium">
                              {errors.state.message}
                            </p>
                          )}
                        </div>

                        {/* 6-digit Indian PIN Code */}
                        <div className="space-y-1.5">
                          <label
                            htmlFor="postalCode"
                            className="block text-[11px] font-medium uppercase tracking-widest text-text-muted"
                          >
                            PIN Code *
                          </label>
                          <input
                            id="postalCode"
                            type="text"
                            inputMode="numeric"
                            maxLength={6}
                            autoComplete="postal-code"
                            placeholder="560001"
                            aria-invalid={!!errors.postalCode}
                            {...register("postalCode")}
                            className={cn(
                              inputBaseClass,
                              errors.postalCode
                                ? "border-error focus:border-error focus:ring-error"
                                : "border-border focus:border-accent focus:ring-accent"
                            )}
                          />
                          {errors.postalCode && (
                            <p className="text-[11px] text-error font-medium">
                              {errors.postalCode.message}
                            </p>
                          )}
                        </div>
                      </div>

                      {/* Country (India) */}
                      <div className="space-y-1.5">
                        <label
                          htmlFor="country"
                          className="block text-[11px] font-medium uppercase tracking-widest text-text-muted"
                        >
                          Country *
                        </label>
                        <select
                          id="country"
                          autoComplete="country-name"
                          {...register("country")}
                          className={cn(
                            inputBaseClass,
                            "border-border focus:border-accent focus:ring-accent bg-surface-subtle/40"
                          )}
                        >
                          <option value="India">India</option>
                        </select>
                      </div>
                    </div>
                  </section>

                  {/* 3. DELIVERY INFORMATION */}
                  <section
                    aria-labelledby="checkout-delivery-heading"
                    className="p-6 sm:p-7 bg-surface border border-border rounded-card shadow-subtle space-y-5"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-border/70">
                      <div>
                        <span className="text-[10px] font-semibold uppercase tracking-[0.2em] text-accent block">
                          Step 03
                        </span>
                        <h2
                          id="checkout-delivery-heading"
                          className="text-xl font-normal font-heading text-primary mt-0.5"
                        >
                          Delivery Information
                        </h2>
                      </div>
                      {!commerce.shipping.isConfigured && (
                        <span className="text-[10px] uppercase tracking-wider font-medium px-2.5 py-1 rounded-badge bg-surface-subtle border border-border text-text-muted">
                          Charges Pending Approval
                        </span>
                      )}
                    </div>

                    {/* Delivery Tier Radio Cards */}
                    <div
                      className="space-y-3"
                      role="radiogroup"
                      aria-label="Delivery Tier"
                    >
                      {deliveryOptions.map((option) => {
                        const isSelected = selectedDeliveryTier === option.id;
                        return (
                          <label
                            key={option.id}
                            className={cn(
                              "flex items-start gap-3.5 p-4 rounded-card border transition-all cursor-pointer",
                              isSelected
                                ? "bg-surface-subtle/70 border-primary ring-1 ring-primary/20"
                                : "bg-background/60 border-border hover:border-border-hover"
                            )}
                          >
                            <input
                              type="radio"
                              value={option.id}
                              {...register("deliveryTier")}
                              className="mt-1 accent-primary cursor-pointer"
                            />
                            <div className="flex-1 min-w-0">
                              <div className="flex flex-wrap items-center justify-between gap-2">
                                <span className="text-xs sm:text-sm font-medium text-primary">
                                  {option.title}
                                </span>
                                <span
                                  className={cn(
                                    "text-xs font-semibold",
                                    option.fee === 0
                                      ? "text-success"
                                      : option.fee === null
                                      ? "text-text-muted italic font-normal"
                                      : "text-primary"
                                  )}
                                >
                                  {option.fee === null
                                    ? option.pendingLabel
                                    : option.fee === 0
                                    ? "Complimentary"
                                    : formatPrice(option.fee)}
                                </span>
                              </div>
                              <p className="text-[11px] font-medium text-accent mt-0.5">
                                {option.eta}
                              </p>
                              <p className="text-xs text-text-muted font-light mt-1 leading-relaxed">
                                {option.description}
                              </p>
                            </div>
                          </label>
                        );
                      })}
                    </div>

                    {/* Preferred Delivery Window & Access Notes */}
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2">
                      <div className="space-y-1.5">
                        <label
                          htmlFor="deliveryWindow"
                          className="flex items-center gap-1.5 text-[11px] font-medium uppercase tracking-widest text-text-muted"
                        >
                          <Calendar className="w-3.5 h-3.5 text-accent" />
                          <span>Preferred Window</span>
                        </label>
                        <select
                          id="deliveryWindow"
                          {...register("deliveryWindow")}
                          className={cn(
                            inputBaseClass,
                            "border-border focus:border-accent focus:ring-accent cursor-pointer"
                          )}
                        >
                          <option value="morning">
                            Weekday Morning (9 AM – 12 PM IST)
                          </option>
                          <option value="afternoon">
                            Weekday Afternoon (12 PM – 5 PM IST)
                          </option>
                          <option value="saturday">
                            Saturday Appointment (10 AM – 2 PM IST)
                          </option>
                        </select>
                      </div>

                      <div className="space-y-1.5">
                        <label
                          htmlFor="deliveryNotes"
                          className="block text-[11px] font-medium uppercase tracking-widest text-text-muted"
                        >
                          Service Lift / Society Access Notes (Optional)
                        </label>
                        <input
                          id="deliveryNotes"
                          type="text"
                          placeholder="Service lift dimensions, society gate entry..."
                          {...register("deliveryNotes")}
                          className={cn(
                            inputBaseClass,
                            errors.deliveryNotes
                              ? "border-error focus:border-error focus:ring-error"
                              : "border-border focus:border-accent focus:ring-accent"
                          )}
                        />
                        {errors.deliveryNotes && (
                          <p className="text-[11px] text-error font-medium">
                            {errors.deliveryNotes.message}
                          </p>
                        )}
                      </div>
                    </div>
                  </section>

                  {/* 4. PAYMENT METHOD INTERFACE (COD / CARD / UPI — NO REAL PROCESSING) */}
                  <section
                    aria-labelledby="checkout-payment-heading"
                    className="p-6 sm:p-7 bg-surface border border-border rounded-card shadow-subtle space-y-5"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-border/70">
                      <div>
                        <span className="text-[10px] font-semibold uppercase tracking-[0.2em] text-accent block">
                          Step 04
                        </span>
                        <h2
                          id="checkout-payment-heading"
                          className="text-xl font-normal font-heading text-primary mt-0.5"
                        >
                          Payment Method
                        </h2>
                      </div>
                      <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-badge bg-surface-subtle border border-border text-[10px] uppercase tracking-wider text-text-muted font-medium">
                        <Lock className="w-3 h-3 text-accent" />
                        Preview Selection Only
                      </span>
                    </div>

                    {/* Payment Method Selector Tabs */}
                    <div
                      className="grid grid-cols-1 sm:grid-cols-3 gap-3"
                      role="radiogroup"
                      aria-label="Payment Method"
                    >
                      {[
                        {
                          id: "cod" as const,
                          label: "Cash on Delivery (COD)",
                          sub: isCodEligible
                            ? "Pay at Delivery"
                            : "Currently Unavailable",
                          icon: Banknote,
                          disabled: !isCodEligible,
                        },
                        {
                          id: "card" as const,
                          label: "Card (Cashfree Sandbox)",
                          sub: "Credit / Debit Card",
                          icon: CreditCard,
                          disabled: false,
                        },
                        {
                          id: "upi" as const,
                          label: "UPI (Cashfree Sandbox)",
                          sub: "Instant UPI Apps",
                          icon: Smartphone,
                          disabled: false,
                        },
                      ].map((method) => {
                        const Icon = method.icon;
                        const active = selectedPaymentMethod === method.id;
                        return (
                          <label
                            key={method.id}
                            className={cn(
                              "flex items-start gap-2.5 p-3.5 rounded-card border transition-all",
                              method.disabled
                                ? "opacity-50 cursor-not-allowed bg-surface-subtle/40 border-border"
                                : "cursor-pointer",
                              !method.disabled && active
                                ? "bg-surface-subtle/80 border-primary ring-1 ring-primary/20"
                                : !method.disabled
                                  ? "bg-background/60 border-border hover:border-border-hover"
                                  : ""
                            )}
                          >
                            <input
                              type="radio"
                              value={method.id}
                              disabled={method.disabled}
                              {...register("paymentMethod")}
                              className="sr-only"
                            />
                            <Icon
                              className={cn(
                                "w-4 h-4 shrink-0 mt-0.5",
                                active ? "text-primary" : "text-text-muted"
                              )}
                            />
                            <div className="min-w-0">
                              <p className="text-xs font-medium text-primary leading-tight">
                                {method.label}
                              </p>
                              <p className="text-[10px] text-text-muted mt-0.5">
                                {method.sub}
                              </p>
                            </div>
                          </label>
                        );
                      })}
                    </div>

                    {!isCodEligible && codDisabledReason && (
                      <p className="text-[11px] text-text-muted">
                        {codDisabledReason}
                      </p>
                    )}

                    {/* Payment Method Description Panels (Zero Card Data Collection) */}
                    {selectedPaymentMethod === "cod" && (
                      <div className="p-4 sm:p-5 bg-surface-subtle/50 border border-border rounded-card space-y-2 text-xs text-text-muted animate-fadeIn">
                        <p className="font-medium text-primary">
                          Cash on Delivery (COD)
                        </p>
                        <p className="font-light leading-relaxed">
                          Settle your balance at your doorstep upon delivery inspection, subject to store COD approval and order total limits.
                        </p>
                      </div>
                    )}

                    {selectedPaymentMethod === "card" && (
                      <div className="p-4 sm:p-5 bg-surface-subtle/50 border border-border rounded-card space-y-2 text-xs text-text-muted animate-fadeIn">
                        <p className="font-medium text-primary">
                          Credit or Debit Card via Cashfree Sandbox
                        </p>
                        <p className="font-light leading-relaxed">
                          You will be redirected to Cashfree&apos;s encrypted sandbox payment page to authorize your card. No card numbers or CVV details are collected or stored here.
                        </p>
                      </div>
                    )}

                    {selectedPaymentMethod === "upi" && (
                      <div className="p-4 sm:p-5 bg-surface-subtle/50 border border-border rounded-card space-y-2 text-xs text-text-muted animate-fadeIn">
                        <p className="font-medium text-primary">
                          UPI Instant Payment via Cashfree Sandbox
                        </p>
                        <p className="font-light leading-relaxed">
                          An encrypted UPI collect or QR prompt will open in Cashfree&apos;s sandbox gateway. No UPI PINs or credentials are collected or stored here.
                        </p>
                      </div>
                    )}

                    {/* Terms Confirmation */}
                    <div className="pt-2 space-y-1.5">
                      <label className="flex items-start gap-2.5 text-xs text-text-main cursor-pointer">
                        <input
                          type="checkbox"
                          aria-invalid={!!errors.acceptTerms}
                          {...register("acceptTerms")}
                          className="mt-0.5 accent-primary rounded cursor-pointer"
                        />
                        <span className="font-light leading-relaxed text-text-muted">
                          I confirm my shipping details and understand that{" "}
                          <strong className="font-medium text-primary">
                            GST, delivery charges, and payment processing
                          </strong>{" "}
                          are pending final configuration on this frontend preview.
                        </span>
                      </label>
                      {errors.acceptTerms && (
                        <p className="text-[11px] text-error font-medium pl-6">
                          {errors.acceptTerms.message}
                        </p>
                      )}
                    </div>
                  </section>
                </div>

                {/* --------------------------------------------------------- */}
                {/* RIGHT COLUMN: ORDER SUMMARY (5 COLS)                      */}
                {/* --------------------------------------------------------- */}
                <aside
                  aria-label="Checkout Order Summary"
                  className="w-full min-w-0 lg:col-span-5 lg:sticky lg:top-28"
                >
                  <div className="p-6 sm:p-7 bg-surface border border-border rounded-card shadow-card space-y-6">
                    <div className="flex items-baseline justify-between pb-4 border-b border-border">
                      <div>
                        <span className="text-[10px] font-semibold uppercase tracking-[0.2em] text-accent block mb-1">
                          Order Summary
                        </span>
                        <h2 className="text-xl sm:text-2xl font-normal font-heading text-primary">
                          Selected Furnishings
                        </h2>
                      </div>
                      <span className="text-xs font-medium text-text-muted">
                        {itemCount} {itemCount === 1 ? "Piece" : "Pieces"}
                      </span>
                    </div>

                    {/* Cart Items Mini-List */}
                    <ul className="divide-y divide-border/70 max-h-[360px] overflow-y-auto pr-1">
                      {items.map((item) => (
                        <li
                          key={item.cartItemId}
                          className="py-3.5 first:pt-0 last:pb-0 flex items-start gap-3.5"
                        >
                          <div className="relative w-16 aspect-[4/5] rounded-card overflow-hidden bg-surface-subtle border border-border shrink-0">
                            <Image
                              src={item.image}
                              alt={item.name}
                              fill
                              sizes="64px"
                              className="object-cover"
                            />
                            <span className="absolute top-1 right-1 min-w-[18px] h-[18px] px-1 rounded-full bg-primary text-primary-foreground text-[10px] font-semibold flex items-center justify-center">
                              {item.quantity}
                            </span>
                          </div>

                          <div className="flex-1 min-w-0">
                            <p className="text-xs sm:text-sm font-heading text-primary leading-snug line-clamp-1">
                              {item.name}
                            </p>
                            <p className="text-[11px] text-text-muted mt-0.5">
                              {item.category}
                              {item.selectedColor
                                ? ` • ${item.selectedColor.name}`
                                : ""}
                            </p>
                            {item.selectedColor && (
                              <div className="flex items-center gap-1.5 mt-1.5">
                                <span
                                  className="w-2.5 h-2.5 rounded-full border border-border"
                                  style={{
                                    backgroundColor: item.selectedColor.hex,
                                  }}
                                />
                                <span className="text-[10px] text-text-muted">
                                  {item.selectedColor.name}
                                </span>
                              </div>
                            )}
                          </div>

                          <p className="text-xs sm:text-sm font-medium text-primary shrink-0">
                            {formatPrice(item.price * item.quantity)}
                          </p>
                        </li>
                      ))}
                    </ul>

                    {/* Totals (Authoritative Backend Quote) */}
                    {hasLegacyCartItems && (
                      <div
                        role="alert"
                        className="p-3.5 bg-surface-subtle border border-border rounded-card text-xs text-text-muted space-y-2.5"
                      >
                        <p className="font-medium text-primary">
                          Legacy Preview Bag Items Detected
                        </p>
                        <p className="font-light leading-relaxed">
                          Your bag contains local preview items that are not linked to live catalog records. Please clear these preview items and add furnishings from the catalog to proceed with checkout.
                        </p>
                        <div className="flex flex-wrap gap-2">
                          <Button
                            type="button"
                            variant="secondary"
                            size="sm"
                            onClick={() => clearCart()}
                          >
                            Clear Preview Bag
                          </Button>
                          <Link href="/products">
                            <Button type="button" variant="primary" size="sm">
                              Browse Furnishings
                            </Button>
                          </Link>
                        </div>
                      </div>
                    )}

                    {activeQuoteError && (
                      <div
                        role="alert"
                        className="p-3 bg-error/5 border border-error/30 rounded-card text-xs text-error"
                      >
                        {activeQuoteError}
                      </div>
                    )}

                    <dl className="pt-4 border-t border-border space-y-3 text-xs sm:text-sm">
                      <div className="flex items-center justify-between">
                        <dt className="text-text-muted">
                          {isQuoteReadyForOrder ? "Subtotal" : "Provisional Merchandise"}
                        </dt>
                        <dd className="font-medium text-primary">
                          {isQuoting ? (
                            <span className="text-xs italic text-text-muted font-normal">
                              Calculating...
                            </span>
                          ) : subtotalPaise !== null ? (
                            formatPaise(subtotalPaise)
                          ) : (
                            <span className="text-xs italic text-text-muted font-normal">
                              Price pending approval
                            </span>
                          )}
                        </dd>
                      </div>

                      {savingsPaise !== null && savingsPaise > 0 && (
                        <div className="flex items-center justify-between text-success">
                          <dt>Collection Savings</dt>
                          <dd className="font-medium">
                            -{formatPaise(savingsPaise)}
                          </dd>
                        </div>
                      )}

                      <div className="flex items-start justify-between gap-4">
                        <dt className="text-text-muted">
                          <span>Delivery</span>
                          <span className="block text-[11px] text-text-muted/80 font-light mt-0.5">
                            {quote?.shipping.label || activeDeliveryOption.title}
                          </span>
                        </dt>
                        <dd className="font-medium shrink-0 text-right">
                          {deliveryFeePaise === null ? (
                            <span className="text-xs italic text-text-muted font-normal">
                              Pending Approval
                            </span>
                          ) : deliveryFeePaise === 0 ? (
                            <span className="text-success">Complimentary</span>
                          ) : (
                            <span className="text-primary">
                              {formatPaise(deliveryFeePaise)}
                            </span>
                          )}
                        </dd>
                      </div>

                      <div className="flex items-start justify-between gap-4">
                        <dt className="text-text-muted">
                          {quote?.tax.label || "GST"}
                        </dt>
                        <dd className="font-medium shrink-0 text-right">
                          {taxPaise !== null ? (
                            <span className="text-primary">
                              {formatPaise(taxPaise)}
                            </span>
                          ) : (
                            <span className="text-xs italic text-text-muted font-normal">
                              Pending Approval
                            </span>
                          )}
                        </dd>
                      </div>

                      <div className="pt-4 border-t border-border flex items-baseline justify-between">
                        <dt className="text-sm font-semibold uppercase tracking-widest text-primary">
                          {isQuoteReadyForOrder ? "Payable Total" : "Payable Total"}
                        </dt>
                        <dd className="text-2xl font-normal font-heading text-primary tracking-tight">
                          {payableTotalPaise !== null ? (
                            formatPaise(payableTotalPaise)
                          ) : (
                            <span className="text-sm italic text-text-muted font-normal">
                              Pending Configuration
                            </span>
                          )}
                        </dd>
                      </div>
                    </dl>

                    {quote && !isQuoteReadyForOrder && (
                      <div className="p-3.5 bg-surface-subtle/70 border border-border rounded-card text-[11px] text-text-muted font-light leading-relaxed space-y-1.5">
                        <p className="font-medium text-primary">
                          Checkout Temporarily Unavailable
                        </p>
                        <p>
                          Checkout is pending business configuration approval and cannot accept payments yet:
                        </p>
                        {quote.blockingReasons.length > 0 && (
                          <ul className="list-disc pl-4 space-y-0.5">
                            {quote.blockingReasons.map((reason) => (
                              <li key={reason}>
                                {BLOCKING_REASON_MESSAGES[reason] || reason}
                              </li>
                            ))}
                          </ul>
                        )}
                      </div>
                    )}

                    {/* Submit CTA */}
                    <div className="space-y-3 pt-1">
                      <Button
                        type="submit"
                        variant="primary"
                        size="lg"
                        disabled={!isQuoteReadyForOrder || isQuoting || isProcessing}
                        isLoading={isProcessing}
                        leftIcon={<Lock className="w-3.5 h-3.5" />}
                        className="w-full shadow-subtle"
                      >
                        {isProcessing
                          ? "Connecting to Secure Checkout..."
                          : isQuoteReadyForOrder && payableTotalPaise !== null
                            ? selectedPaymentMethod === "cod"
                              ? `Place Order (${formatPaise(payableTotalPaise)})`
                              : `Proceed to Payment (${formatPaise(payableTotalPaise)})`
                            : "Checkout Pending Configuration"}
                      </Button>

                      <div className="flex items-center justify-center gap-2 text-[11px] text-text-muted pt-1">
                        <ShieldCheck className="w-3.5 h-3.5 text-accent shrink-0" />
                        <span>
                          Cashfree Sandbox • Server-verified INR totals
                        </span>
                      </div>
                    </div>
                  </div>
                </aside>
              </form>
            </div>
          )}
        </Container>
      </main>

      <Footer />
    </div>
  );
};
