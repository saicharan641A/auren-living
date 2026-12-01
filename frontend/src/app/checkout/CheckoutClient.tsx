"use client";

import React, { useState } from "react";
import Image from "next/image";
import Link from "next/link";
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
  getCartSubtotal,
  getCartSavings,
  getCartItemCount,
  calculateShippingEstimate,
  CartItem,
} from "@/store/cart.store";
import { formatCurrency, cn } from "@/lib/utils";
import { useTheme } from "@/theme";
import {
  Lock,
  Truck,
  CreditCard,
  Building2,
  FileText,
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
// Zod Validation Schema
// ---------------------------------------------------------------------------
const checkoutSchema = z
  .object({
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
        (val) => val.replace(/\D/g, "").length >= 10,
        "Please enter a valid phone number (minimum 10 digits)"
      ),

    // Shipping Address
    addressLine1: z.string().trim().min(5, "Street address is required"),
    addressLine2: z.string().trim().optional(),
    city: z.string().trim().min(2, "City is required"),
    state: z.string().trim().min(2, "State or province is required"),
    postalCode: z.string().trim().min(4, "Valid postal / ZIP code is required"),
    country: z.string().trim().min(2, "Country is required"),

    // Delivery Information
    deliveryTier: z.enum(["white-glove", "expedited", "studio-pickup"]),
    deliveryWindow: z.enum(["morning", "afternoon", "saturday"]),
    deliveryNotes: z.string().trim().max(300, "Keep access notes under 300 characters").optional(),

    // Payment Method (Frontend Simulation Only)
    paymentMethod: z.enum(["card", "wire", "concierge"]),
    cardholderName: z.string().trim().optional(),
    cardNumber: z.string().trim().optional(),
    cardExpiry: z.string().trim().optional(),
    cardCvc: z.string().trim().optional(),
    poReference: z.string().trim().optional(),
    acceptTerms: z.boolean().refine((val) => val === true, {
      message: "Please confirm you have reviewed the delivery and reservation terms",
    }),
  })
  .superRefine((data, ctx) => {
    if (data.paymentMethod === "card") {
      if (!data.cardholderName || data.cardholderName.trim().length < 2) {
        ctx.addIssue({
          code: "custom",
          path: ["cardholderName"],
          message: "Cardholder name is required",
        });
      }

      const digits = (data.cardNumber || "").replace(/\s+/g, "");
      if (!/^\d{13,19}$/.test(digits)) {
        ctx.addIssue({
          code: "custom",
          path: ["cardNumber"],
          message: "Enter a valid 13–19 digit card number",
        });
      }

      if (!/^(0[1-9]|1[0-2])\/\d{2}$/.test(data.cardExpiry || "")) {
        ctx.addIssue({
          code: "custom",
          path: ["cardExpiry"],
          message: "Use MM/YY format",
        });
      }

      if (!/^\d{3,4}$/.test(data.cardCvc || "")) {
        ctx.addIssue({
          code: "custom",
          path: ["cardCvc"],
          message: "Enter 3 or 4 digits",
        });
      }
    }
  });

type CheckoutFormValues = z.infer<typeof checkoutSchema>;

interface OrderConfirmationSnapshot {
  orderReference: string;
  items: CartItem[];
  itemCount: number;
  subtotal: number;
  savings: number;
  deliveryFee: number;
  deliveryLabel: string;
  tax: number;
  total: number;
  customer: CheckoutFormValues;
}

const DELIVERY_WINDOWS: Record<CheckoutFormValues["deliveryWindow"], string> = {
  morning: "Weekday Morning (9:00 AM – 12:00 PM)",
  afternoon: "Weekday Afternoon (12:00 PM – 5:00 PM)",
  saturday: "Saturday Appointment (10:00 AM – 2:00 PM)",
};

const PAYMENT_LABELS: Record<CheckoutFormValues["paymentMethod"], string> = {
  card: "Credit / Debit Card (Simulated)",
  wire: "Architectural Wire / ACH Transfer",
  concierge: "Client Concierge Trade Invoice",
};

const TAX_RATE = 0.0825;

function getDeliveryOptions(subtotal: number) {
  const baseShipping = calculateShippingEstimate(subtotal);
  return [
    {
      id: "white-glove" as const,
      title: "White-Glove Room-of-Choice Installation",
      eta: "3–5 Business Days",
      description:
        "Two-person architectural team places, levels, assembles, and removes all crating.",
      fee: baseShipping.amount,
      isFree: baseShipping.isFree,
    },
    {
      id: "expedited" as const,
      title: "Priority Climate-Controlled Express",
      eta: "1–2 Business Days",
      description:
        "Dedicated priority transit with morning dispatch appointment and full assembly.",
      fee: baseShipping.isFree ? 145 : 320,
      isFree: false,
    },
    {
      id: "studio-pickup" as const,
      title: "Gallery Flagship Collection (San Francisco)",
      eta: "Ready in 48 Hours",
      description:
        "Collect directly from our Design Boulevard warehouse with complimentary loading.",
      fee: 0,
      isFree: true,
    },
  ];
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
  const { brand } = useTheme();
  const hasHydrated = useHasHydrated();

  const items = useCartStore((state) => state.items);
  const clearCart = useCartStore((state) => state.clearCart);

  const [isProcessing, setIsProcessing] = useState(false);
  const [submissionError, setSubmissionError] = useState<string | null>(null);
  const [orderConfirmation, setOrderConfirmation] =
    useState<OrderConfirmationSnapshot | null>(null);

  const {
    register,
    handleSubmit,
    control,
    setValue,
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
      country: "United States",
      deliveryTier: "white-glove",
      deliveryWindow: "morning",
      deliveryNotes: "",
      paymentMethod: "card",
      cardholderName: "",
      cardNumber: "",
      cardExpiry: "",
      cardCvc: "",
      poReference: "",
      acceptTerms: false,
    },
  });

  const selectedDeliveryTier = useWatch({ control, name: "deliveryTier" });
  const selectedPaymentMethod = useWatch({ control, name: "paymentMethod" });

  const subtotal = getCartSubtotal(items);
  const savings = getCartSavings(items);
  const itemCount = getCartItemCount(items);

  const deliveryOptions = getDeliveryOptions(subtotal);
  const activeDeliveryOption =
    deliveryOptions.find((opt) => opt.id === selectedDeliveryTier) ||
    deliveryOptions[0];

  const deliveryFee = items.length > 0 ? activeDeliveryOption.fee : 0;
  const estimatedTax = Math.round(subtotal * TAX_RATE);
  const orderTotal = subtotal + deliveryFee + estimatedTax;

  const hasValidationErrors =
    submitCount > 0 && Object.keys(errors).length > 0;

  const formatCardNumberInput = (raw: string) => {
    const digitsOnly = raw.replace(/\D/g, "").slice(0, 16);
    return digitsOnly.replace(/(\d{4})(?=\d)/g, "$1 ");
  };

  const formatExpiryInput = (raw: string) => {
    const digitsOnly = raw.replace(/\D/g, "").slice(0, 4);
    if (digitsOnly.length >= 3) {
      return `${digitsOnly.slice(0, 2)}/${digitsOnly.slice(2)}`;
    }
    return digitsOnly;
  };

  const onSubmit = async (data: CheckoutFormValues) => {
    setSubmissionError(null);

    if (items.length === 0) {
      setSubmissionError(
        "Your Sanctuary Bag is empty. Add furnishings before completing your reservation."
      );
      return;
    }

    setIsProcessing(true);

    // Local-only interactive delay — no backend calls or payment gateways
    await new Promise((resolve) => setTimeout(resolve, 900));

    const referenceDigits = 1000 + ((itemCount * 731 + Math.round(orderTotal)) % 9000);
    const snapshot: OrderConfirmationSnapshot = {
      orderReference: `AUR-2026-${referenceDigits}`,
      items: [...items],
      itemCount,
      subtotal,
      savings,
      deliveryFee,
      deliveryLabel: activeDeliveryOption.title,
      tax: estimatedTax,
      total: orderTotal,
      customer: data,
    };

    setOrderConfirmation(snapshot);
    clearCart();
    setIsProcessing(false);

    if (typeof window !== "undefined") {
      window.scrollTo({ top: 0, behavior: "smooth" });
    }
  };

  const onInvalid = () => {
    setSubmissionError(
      "Please review the highlighted fields below to complete your architectural order details."
    );
  };

  return (
    <div className="min-h-screen flex flex-col bg-background text-text-main selection:bg-accent selection:text-white">
      <Header announcementText="Complimentary White-Glove Installation on Architectural Orders over $2,500" />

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

          {!hasHydrated ? (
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
                    Your {brand.name} summary has been recorded locally for{" "}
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
                    {orderConfirmation.customer.state}{" "}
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
                  {orderConfirmation.customer.paymentMethod === "card" &&
                    orderConfirmation.customer.cardNumber && (
                      <p className="text-text-muted">
                        Card ending in{" "}
                        {orderConfirmation.customer.cardNumber
                          .replace(/\s+/g, "")
                          .slice(-4)}
                      </p>
                    )}
                  {orderConfirmation.customer.poReference && (
                    <p className="text-text-muted">
                      Ref: {orderConfirmation.customer.poReference}
                    </p>
                  )}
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
                    Simulated Summary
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
                        {formatCurrency(item.price * item.quantity)}
                      </p>
                    </li>
                  ))}
                </ul>

                <dl className="pt-4 border-t border-border space-y-2 text-xs sm:text-sm">
                  <div className="flex justify-between text-text-muted">
                    <dt>Subtotal</dt>
                    <dd className="font-medium text-primary">
                      {formatCurrency(orderConfirmation.subtotal)}
                    </dd>
                  </div>
                  <div className="flex justify-between text-text-muted">
                    <dt>Delivery ({orderConfirmation.deliveryLabel})</dt>
                    <dd className="font-medium text-primary">
                      {orderConfirmation.deliveryFee === 0
                        ? "Complimentary"
                        : formatCurrency(orderConfirmation.deliveryFee)}
                    </dd>
                  </div>
                  <div className="flex justify-between text-text-muted">
                    <dt>Estimated Tax (8.25% Demo)</dt>
                    <dd className="font-medium text-primary">
                      {formatCurrency(orderConfirmation.tax)}
                    </dd>
                  </div>
                  <div className="pt-3 border-t border-border flex justify-between items-baseline">
                    <dt className="text-sm uppercase tracking-widest font-semibold text-primary">
                      Total Reserved
                    </dt>
                    <dd className="text-2xl font-heading text-primary">
                      {formatCurrency(orderConfirmation.total)}
                    </dd>
                  </div>
                </dl>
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
                    Delivery & Reservation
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
                className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-start"
              >
                {/* --------------------------------------------------------- */}
                {/* LEFT COLUMN: FORM SECTIONS (7 COLS)                       */}
                {/* --------------------------------------------------------- */}
                <div className="lg:col-span-7 space-y-6">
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
                          Client & Contact Information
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
                          placeholder="Clara"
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
                          placeholder="Vance"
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
                        placeholder="Studio Atelier North"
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
                          placeholder="clara@atelier.com"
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

                      {/* Phone */}
                      <div className="space-y-1.5">
                        <label
                          htmlFor="phone"
                          className="block text-[11px] font-medium uppercase tracking-widest text-text-muted"
                        >
                          Phone (For Courier Scheduling) *
                        </label>
                        <input
                          id="phone"
                          type="tel"
                          autoComplete="tel"
                          placeholder="+1 (415) 555-0192"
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

                  {/* 2. SHIPPING ADDRESS */}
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
                          Street Address *
                        </label>
                        <input
                          id="addressLine1"
                          type="text"
                          autoComplete="street-address"
                          placeholder="420 Design Boulevard"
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

                      {/* Apt / Suite */}
                      <div className="space-y-1.5">
                        <label
                          htmlFor="addressLine2"
                          className="block text-[11px] font-medium uppercase tracking-widest text-text-muted"
                        >
                          Apartment, Suite, or Floor (Optional)
                        </label>
                        <input
                          id="addressLine2"
                          type="text"
                          autoComplete="address-line2"
                          placeholder="Penthouse B / Freight Elevator Access"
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
                            placeholder="San Francisco"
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
                            State / Region *
                          </label>
                          <input
                            id="state"
                            type="text"
                            autoComplete="address-level1"
                            placeholder="CA"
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

                        {/* Postal Code */}
                        <div className="space-y-1.5">
                          <label
                            htmlFor="postalCode"
                            className="block text-[11px] font-medium uppercase tracking-widest text-text-muted"
                          >
                            Postal Code *
                          </label>
                          <input
                            id="postalCode"
                            type="text"
                            autoComplete="postal-code"
                            placeholder="94103"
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

                      {/* Country */}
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
                            "border-border focus:border-accent focus:ring-accent cursor-pointer"
                          )}
                        >
                          <option value="United States">United States</option>
                          <option value="Canada">Canada</option>
                          <option value="United Kingdom">United Kingdom</option>
                          <option value="France">France</option>
                          <option value="Italy">Italy</option>
                          <option value="Germany">Germany</option>
                          <option value="Australia">Australia</option>
                        </select>
                      </div>
                    </div>
                  </section>

                  {/* 3. DELIVERY INFORMATION */}
                  <section
                    aria-labelledby="checkout-delivery-heading"
                    className="p-6 sm:p-7 bg-surface border border-border rounded-card shadow-subtle space-y-5"
                  >
                    <div className="pb-3 border-b border-border/70">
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

                    {/* Delivery Tier Radio Cards */}
                    <div className="space-y-3" role="radiogroup" aria-label="Delivery Tier">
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
                                      : "text-primary"
                                  )}
                                >
                                  {option.fee === 0
                                    ? "Complimentary"
                                    : formatCurrency(option.fee)}
                                </span>
                              </div>
                              <p className="text-[11px] font-medium text-accent mt-0.5">
                                Estimated Dispatch: {option.eta}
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
                            Weekday Morning (9 AM – 12 PM)
                          </option>
                          <option value="afternoon">
                            Weekday Afternoon (12 PM – 5 PM)
                          </option>
                          <option value="saturday">
                            Saturday Appointment (10 AM – 2 PM)
                          </option>
                        </select>
                      </div>

                      <div className="space-y-1.5">
                        <label
                          htmlFor="deliveryNotes"
                          className="block text-[11px] font-medium uppercase tracking-widest text-text-muted"
                        >
                          Elevator / Stairwell Notes (Optional)
                        </label>
                        <input
                          id="deliveryNotes"
                          type="text"
                          placeholder="Service elevator dimensions, gate code..."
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

                  {/* 4. PAYMENT METHOD INTERFACE (LOCAL SIMULATION ONLY) */}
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
                        Frontend UI Simulation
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
                          id: "card" as const,
                          label: "Credit / Debit Card",
                          sub: "Instant Reservation",
                          icon: CreditCard,
                        },
                        {
                          id: "wire" as const,
                          label: "Wire / ACH Transfer",
                          sub: "Private Banking",
                          icon: Building2,
                        },
                        {
                          id: "concierge" as const,
                          label: "Trade Invoice",
                          sub: "Net 15 Architectural",
                          icon: FileText,
                        },
                      ].map((method) => {
                        const Icon = method.icon;
                        const active = selectedPaymentMethod === method.id;
                        return (
                          <label
                            key={method.id}
                            className={cn(
                              "flex items-start gap-2.5 p-3.5 rounded-card border transition-all cursor-pointer",
                              active
                                ? "bg-surface-subtle/80 border-primary ring-1 ring-primary/20"
                                : "bg-background/60 border-border hover:border-border-hover"
                            )}
                          >
                            <input
                              type="radio"
                              value={method.id}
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

                    {/* Conditional Payment Details Panel */}
                    {selectedPaymentMethod === "card" && (
                      <div className="p-4 sm:p-5 bg-surface-subtle/50 border border-border rounded-card space-y-4 animate-fadeIn">
                        <p className="text-[11px] text-text-muted leading-relaxed">
                          Demo card interface only — no payment gateway is connected and no card data leaves your browser.
                        </p>

                        <div className="space-y-1.5">
                          <label
                            htmlFor="cardholderName"
                            className="block text-[11px] font-medium uppercase tracking-widest text-text-muted"
                          >
                            Name on Card *
                          </label>
                          <input
                            id="cardholderName"
                            type="text"
                            placeholder="Clara Vance"
                            aria-invalid={!!errors.cardholderName}
                            {...register("cardholderName")}
                            className={cn(
                              inputBaseClass,
                              errors.cardholderName
                                ? "border-error focus:border-error focus:ring-error"
                                : "border-border focus:border-accent focus:ring-accent"
                            )}
                          />
                          {errors.cardholderName && (
                            <p className="text-[11px] text-error font-medium">
                              {errors.cardholderName.message}
                            </p>
                          )}
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-12 gap-4">
                          <div className="sm:col-span-6 space-y-1.5">
                            <label
                              htmlFor="cardNumber"
                              className="block text-[11px] font-medium uppercase tracking-widest text-text-muted"
                            >
                              Card Number *
                            </label>
                            <input
                              id="cardNumber"
                              type="text"
                              inputMode="numeric"
                              placeholder="4242 4242 4242 4242"
                              aria-invalid={!!errors.cardNumber}
                              {...register("cardNumber", {
                                onChange: (e) => {
                                  setValue(
                                    "cardNumber",
                                    formatCardNumberInput(e.target.value),
                                    { shouldValidate: submitCount > 0 }
                                  );
                                },
                              })}
                              className={cn(
                                inputBaseClass,
                                "font-mono",
                                errors.cardNumber
                                  ? "border-error focus:border-error focus:ring-error"
                                  : "border-border focus:border-accent focus:ring-accent"
                              )}
                            />
                            {errors.cardNumber && (
                              <p className="text-[11px] text-error font-medium">
                                {errors.cardNumber.message}
                              </p>
                            )}
                          </div>

                          <div className="sm:col-span-3 space-y-1.5">
                            <label
                              htmlFor="cardExpiry"
                              className="block text-[11px] font-medium uppercase tracking-widest text-text-muted"
                            >
                              Expiry *
                            </label>
                            <input
                              id="cardExpiry"
                              type="text"
                              inputMode="numeric"
                              placeholder="08/29"
                              aria-invalid={!!errors.cardExpiry}
                              {...register("cardExpiry", {
                                onChange: (e) => {
                                  setValue(
                                    "cardExpiry",
                                    formatExpiryInput(e.target.value),
                                    { shouldValidate: submitCount > 0 }
                                  );
                                },
                              })}
                              className={cn(
                                inputBaseClass,
                                "font-mono",
                                errors.cardExpiry
                                  ? "border-error focus:border-error focus:ring-error"
                                  : "border-border focus:border-accent focus:ring-accent"
                              )}
                            />
                            {errors.cardExpiry && (
                              <p className="text-[11px] text-error font-medium">
                                {errors.cardExpiry.message}
                              </p>
                            )}
                          </div>

                          <div className="sm:col-span-3 space-y-1.5">
                            <label
                              htmlFor="cardCvc"
                              className="block text-[11px] font-medium uppercase tracking-widest text-text-muted"
                            >
                              CVC *
                            </label>
                            <input
                              id="cardCvc"
                              type="text"
                              inputMode="numeric"
                              maxLength={4}
                              placeholder="482"
                              aria-invalid={!!errors.cardCvc}
                              {...register("cardCvc")}
                              className={cn(
                                inputBaseClass,
                                "font-mono",
                                errors.cardCvc
                                  ? "border-error focus:border-error focus:ring-error"
                                  : "border-border focus:border-accent focus:ring-accent"
                              )}
                            />
                            {errors.cardCvc && (
                              <p className="text-[11px] text-error font-medium">
                                {errors.cardCvc.message}
                              </p>
                            )}
                          </div>
                        </div>
                      </div>
                    )}

                    {selectedPaymentMethod === "wire" && (
                      <div className="p-4 sm:p-5 bg-surface-subtle/50 border border-border rounded-card space-y-3 text-xs text-text-muted animate-fadeIn">
                        <p className="font-medium text-primary">
                          Architectural Private Bank Transfer
                        </p>
                        <p className="font-light leading-relaxed">
                          Upon submitting this preview reservation, wire instructions and a formal proforma invoice will be prepared for your accounting studio. Inventory is held locally in your preview summary.
                        </p>
                        <div className="space-y-1.5 pt-1">
                          <label
                            htmlFor="poReferenceWire"
                            className="block text-[11px] font-medium uppercase tracking-widest text-text-muted"
                          >
                            Internal PO / Project Reference (Optional)
                          </label>
                          <input
                            id="poReferenceWire"
                            type="text"
                            placeholder="PRJ-MARIN-2026"
                            {...register("poReference")}
                            className={cn(
                              inputBaseClass,
                              "border-border focus:border-accent focus:ring-accent"
                            )}
                          />
                        </div>
                      </div>
                    )}

                    {selectedPaymentMethod === "concierge" && (
                      <div className="p-4 sm:p-5 bg-surface-subtle/50 border border-border rounded-card space-y-3 text-xs text-text-muted animate-fadeIn">
                        <p className="font-medium text-primary">
                          Trade & Client Concierge Invoice
                        </p>
                        <p className="font-light leading-relaxed">
                          Available to registered interior architects and hospitality partners. Our concierge coordinates payment terms prior to white-glove dispatch.
                        </p>
                        <div className="space-y-1.5 pt-1">
                          <label
                            htmlFor="poReferenceTrade"
                            className="block text-[11px] font-medium uppercase tracking-widest text-text-muted"
                          >
                            Trade Studio ID or PO Reference (Optional)
                          </label>
                          <input
                            id="poReferenceTrade"
                            type="text"
                            placeholder="TRADE-8841"
                            {...register("poReference")}
                            className={cn(
                              inputBaseClass,
                              "border-border focus:border-accent focus:ring-accent"
                            )}
                          />
                        </div>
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
                          I confirm my shipping details and understand this is a{" "}
                          <strong className="font-medium text-primary">
                            local frontend preview
                          </strong>{" "}
                          with no live charge or backend order transmission.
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
                  className="lg:col-span-5 lg:sticky lg:top-28"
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
                            {formatCurrency(item.price * item.quantity)}
                          </p>
                        </li>
                      ))}
                    </ul>

                    {/* Totals */}
                    <dl className="pt-4 border-t border-border space-y-3 text-xs sm:text-sm">
                      <div className="flex items-center justify-between">
                        <dt className="text-text-muted">Subtotal</dt>
                        <dd className="font-medium text-primary">
                          {formatCurrency(subtotal)}
                        </dd>
                      </div>

                      {savings > 0 && (
                        <div className="flex items-center justify-between text-success">
                          <dt>Collection Savings</dt>
                          <dd className="font-medium">
                            -{formatCurrency(savings)}
                          </dd>
                        </div>
                      )}

                      <div className="flex items-start justify-between gap-4">
                        <dt className="text-text-muted">
                          <span>Delivery</span>
                          <span className="block text-[11px] text-text-muted/80 font-light mt-0.5">
                            {activeDeliveryOption.title}
                          </span>
                        </dt>
                        <dd className="font-medium shrink-0">
                          {deliveryFee === 0 ? (
                            <span className="text-success">Complimentary</span>
                          ) : (
                            <span className="text-primary">
                              {formatCurrency(deliveryFee)}
                            </span>
                          )}
                        </dd>
                      </div>

                      <div className="flex items-center justify-between">
                        <dt className="text-text-muted">
                          Estimated Tax (8.25% Demo)
                        </dt>
                        <dd className="font-medium text-primary">
                          {formatCurrency(estimatedTax)}
                        </dd>
                      </div>

                      <div className="pt-4 border-t border-border flex items-baseline justify-between">
                        <dt className="text-sm font-semibold uppercase tracking-widest text-primary">
                          Order Total
                        </dt>
                        <dd className="text-2xl font-normal font-heading text-primary tracking-tight">
                          {formatCurrency(orderTotal)}
                        </dd>
                      </div>
                    </dl>

                    {/* Submit CTA */}
                    <div className="space-y-3 pt-1">
                      <Button
                        type="submit"
                        variant="primary"
                        size="lg"
                        isLoading={isProcessing}
                        leftIcon={<Lock className="w-3.5 h-3.5" />}
                        className="w-full shadow-subtle"
                      >
                        {isProcessing
                          ? "Preparing Reservation..."
                          : `Complete Order (${formatCurrency(orderTotal)})`}
                      </Button>

                      <div className="flex items-center justify-center gap-2 text-[11px] text-text-muted pt-1">
                        <ShieldCheck className="w-3.5 h-3.5 text-accent shrink-0" />
                        <span>
                          Local frontend validation • No external charge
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
