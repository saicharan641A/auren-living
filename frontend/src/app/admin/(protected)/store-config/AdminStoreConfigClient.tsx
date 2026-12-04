"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import {
  AlertCircle,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  RefreshCw,
  Save,
  ShieldCheck,
} from "lucide-react";
import { Button } from "@/components/ui/Button";
import {
  getAdminStoreConfig,
  getAdminStoreConfigHistory,
  updateAdminStoreConfig,
  type AdminShippingTierPatch,
  type AdminStoreConfigDTO,
  type AdminStoreConfigHistoryResponse,
  type AdminUpdateStoreConfigRequest,
} from "@/lib/admin-api";
import { ApiClientError, paiseToRupees, type DeliveryTier } from "@/lib/api";
import { formatCurrency } from "@/lib/currency";
import { cn } from "@/lib/utils";

const DELIVERY_TIERS: DeliveryTier[] = [
  "white-glove",
  "expedited",
  "studio-pickup",
];

const TIER_TITLES: Record<DeliveryTier, string> = {
  "white-glove": "White-Glove Delivery",
  expedited: "Expedited Courier",
  "studio-pickup": "Studio Pickup",
};

const HISTORY_LIMIT = 10;

function parseNullableInt(
  raw: string,
  min: number,
  max: number,
  label: string
): { valid: true; value: number | null } | { valid: false; error: string } {
  const trimmed = raw.trim();
  if (trimmed === "") return { valid: true, value: null };
  const num = Number(trimmed);
  if (!Number.isInteger(num) || num < min || num > max) {
    return {
      valid: false,
      error: `${label} must be a whole number between ${min} and ${max}, or left blank.`,
    };
  }
  return { valid: true, value: num };
}

const tierFormSchema = z.object({
  isEnabled: z.boolean(),
  label: z
    .string()
    .trim()
    .min(2, "Tier label must be at least 2 characters")
    .max(100, "Tier label must be 100 characters or fewer"),
  feePaiseStr: z.string().trim(),
  complimentaryThresholdPaiseStr: z.string().trim(),
});

const storeConfigFormSchema = z.object({
  isPricingApproved: z.boolean(),
  taxIsApproved: z.boolean(),
  taxGstRateBpsStr: z.string().trim(),
  taxHsnDefault: z
    .string()
    .trim()
    .refine(
      (v) => v === "" || (v.length >= 2 && v.length <= 20),
      "HSN default must be 2–20 characters or blank"
    ),
  taxIsTaxInclusive: z.boolean(),
  shippingIsApproved: z.boolean(),
  tiers: z.object({
    "white-glove": tierFormSchema,
    expedited: tierFormSchema,
    "studio-pickup": tierFormSchema,
  }),
  reservationIsApproved: z.boolean(),
  reservationDurationMinutesStr: z.string().trim(),
  delayedAutoRefund: z.boolean(),
  delayedGracePeriodMinutesStr: z.string().trim(),
  codIsApproved: z.boolean(),
  codIsEnabled: z.boolean(),
  codMaxOrderTotalPaiseStr: z.string().trim(),
  reason: z
    .string()
    .trim()
    .min(3, "Change reason must be at least 3 characters")
    .max(200, "Change reason must be 200 characters or fewer"),
  note: z.string().trim().max(500, "Note must be 500 characters or fewer"),
});

type StoreConfigFormValues = z.infer<typeof storeConfigFormSchema>;

function toFormValues(cfg: AdminStoreConfigDTO): StoreConfigFormValues {
  return {
    isPricingApproved: cfg.isPricingApproved,
    taxIsApproved: cfg.tax.isApproved,
    taxGstRateBpsStr:
      cfg.tax.gstRateBps !== null ? String(cfg.tax.gstRateBps) : "",
    taxHsnDefault: cfg.tax.hsnDefault ?? "",
    taxIsTaxInclusive: cfg.tax.isTaxInclusive,
    shippingIsApproved: cfg.shipping.isApproved,
    tiers: {
      "white-glove": {
        isEnabled: cfg.shipping.tiers["white-glove"].isEnabled,
        label: cfg.shipping.tiers["white-glove"].label,
        feePaiseStr:
          cfg.shipping.tiers["white-glove"].feePaise !== null
            ? String(cfg.shipping.tiers["white-glove"].feePaise)
            : "",
        complimentaryThresholdPaiseStr:
          cfg.shipping.tiers["white-glove"].complimentaryThresholdPaise !== null
            ? String(
                cfg.shipping.tiers["white-glove"].complimentaryThresholdPaise
              )
            : "",
      },
      expedited: {
        isEnabled: cfg.shipping.tiers.expedited.isEnabled,
        label: cfg.shipping.tiers.expedited.label,
        feePaiseStr:
          cfg.shipping.tiers.expedited.feePaise !== null
            ? String(cfg.shipping.tiers.expedited.feePaise)
            : "",
        complimentaryThresholdPaiseStr:
          cfg.shipping.tiers.expedited.complimentaryThresholdPaise !== null
            ? String(cfg.shipping.tiers.expedited.complimentaryThresholdPaise)
            : "",
      },
      "studio-pickup": {
        isEnabled: cfg.shipping.tiers["studio-pickup"].isEnabled,
        label: cfg.shipping.tiers["studio-pickup"].label,
        feePaiseStr:
          cfg.shipping.tiers["studio-pickup"].feePaise !== null
            ? String(cfg.shipping.tiers["studio-pickup"].feePaise)
            : "",
        complimentaryThresholdPaiseStr:
          cfg.shipping.tiers["studio-pickup"].complimentaryThresholdPaise !==
          null
            ? String(
                cfg.shipping.tiers["studio-pickup"].complimentaryThresholdPaise
              )
            : "",
      },
    },
    reservationIsApproved: cfg.reservation.isApproved,
    reservationDurationMinutesStr:
      cfg.reservation.durationMinutes !== null
        ? String(cfg.reservation.durationMinutes)
        : "",
    delayedAutoRefund: cfg.delayedPayment.autoRefundOnLateCapture,
    delayedGracePeriodMinutesStr:
      cfg.delayedPayment.gracePeriodMinutes !== null
        ? String(cfg.delayedPayment.gracePeriodMinutes)
        : "",
    codIsApproved: cfg.cod.isApproved,
    codIsEnabled: cfg.cod.isEnabled,
    codMaxOrderTotalPaiseStr:
      cfg.cod.maxOrderTotalPaise !== null
        ? String(cfg.cod.maxOrderTotalPaise)
        : "",
    reason: "",
    note: "",
  };
}

function formatDateTime(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return new Intl.DateTimeFormat("en-IN", {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(date);
}

export function AdminStoreConfigClient() {
  const [config, setConfig] = useState<AdminStoreConfigDTO | null>(null);
  const [history, setHistory] =
    useState<AdminStoreConfigHistoryResponse | null>(null);
  const [historyPage, setHistoryPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [apiError, setApiError] = useState<string | null>(null);

  const [pendingPayload, setPendingPayload] =
    useState<AdminUpdateStoreConfigRequest | null>(null);
  const [saveFeedback, setSaveFeedback] = useState<{
    type: "success" | "error";
    message: string;
  } | null>(null);

  const abortControllerRef = useRef<AbortController | null>(null);
  const requestSeqRef = useRef(0);

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<StoreConfigFormValues>({
    resolver: zodResolver(storeConfigFormSchema),
  });

  const loadStoreConfig = useCallback(
    async (page: number, resetForm: boolean) => {
      abortControllerRef.current?.abort();
      const controller = new AbortController();
      abortControllerRef.current = controller;
      const seq = ++requestSeqRef.current;

      try {
        const [cfgRes, histRes] = await Promise.all([
          getAdminStoreConfig(controller.signal),
          getAdminStoreConfigHistory(
            { page, limit: HISTORY_LIMIT },
            controller.signal
          ),
        ]);
        if (controller.signal.aborted || seq !== requestSeqRef.current) return;

        setConfig(cfgRes.config);
        setHistory(histRes);
        setApiError(null);
        if (resetForm) {
          reset(toFormValues(cfgRes.config));
        }
      } catch (err) {
        if (controller.signal.aborted || seq !== requestSeqRef.current) return;
        setApiError(
          err instanceof ApiClientError
            ? err.message
            : "Unable to load store configuration."
        );
      } finally {
        if (!controller.signal.aborted && seq === requestSeqRef.current) {
          setLoading(false);
        }
      }
    },
    [reset]
  );

  useEffect(() => {
    async function init() {
      await loadStoreConfig(1, true);
    }
    void init();
    return () => abortControllerRef.current?.abort();
  }, [loadStoreConfig]);

  const handleRefresh = () => {
    setLoading(true);
    setApiError(null);
    setPendingPayload(null);
    void loadStoreConfig(historyPage, true);
  };

  const handleHistoryPageChange = (nextPage: number) => {
    setHistoryPage(nextPage);
    setLoading(true);
    void loadStoreConfig(nextPage, false);
  };

  const onSubmitForm = (values: StoreConfigFormValues) => {
    if (!config) return;
    setSaveFeedback(null);

    const gstParsed = parseNullableInt(
      values.taxGstRateBpsStr,
      0,
      10000,
      "GST Rate (bps)"
    );
    if (!gstParsed.valid) {
      setSaveFeedback({ type: "error", message: gstParsed.error });
      return;
    }

    const resDurationParsed = parseNullableInt(
      values.reservationDurationMinutesStr,
      1,
      1440,
      "Reservation duration (minutes)"
    );
    if (!resDurationParsed.valid) {
      setSaveFeedback({ type: "error", message: resDurationParsed.error });
      return;
    }

    const graceParsed = parseNullableInt(
      values.delayedGracePeriodMinutesStr,
      0,
      1440,
      "Grace period (minutes)"
    );
    if (!graceParsed.valid) {
      setSaveFeedback({ type: "error", message: graceParsed.error });
      return;
    }

    const codMaxParsed = parseNullableInt(
      values.codMaxOrderTotalPaiseStr,
      100,
      100_000_000,
      "COD max order total (paise)"
    );
    if (!codMaxParsed.valid) {
      setSaveFeedback({ type: "error", message: codMaxParsed.error });
      return;
    }

    const payload: AdminUpdateStoreConfigRequest = {
      expectedVersion: config.version,
      reason: values.reason,
      ...(values.note ? { note: values.note } : {}),
    };

    if (values.isPricingApproved !== config.isPricingApproved) {
      payload.isPricingApproved = values.isPricingApproved;
    }

    const nextHsn = values.taxHsnDefault === "" ? null : values.taxHsnDefault;
    if (
      values.taxIsApproved !== config.tax.isApproved ||
      gstParsed.value !== config.tax.gstRateBps ||
      nextHsn !== config.tax.hsnDefault ||
      values.taxIsTaxInclusive !== config.tax.isTaxInclusive
    ) {
      if (values.taxIsApproved && gstParsed.value === null) {
        setSaveFeedback({
          type: "error",
          message: "Approved tax configuration requires a valid GST Rate (bps).",
        });
        return;
      }
      payload.tax = {
        ...(values.taxIsApproved !== config.tax.isApproved
          ? { isApproved: values.taxIsApproved }
          : {}),
        ...(gstParsed.value !== config.tax.gstRateBps
          ? { gstRateBps: gstParsed.value }
          : {}),
        ...(nextHsn !== config.tax.hsnDefault ? { hsnDefault: nextHsn } : {}),
        ...(values.taxIsTaxInclusive !== config.tax.isTaxInclusive
          ? { isTaxInclusive: values.taxIsTaxInclusive }
          : {}),
      };
    }

    const tierPatches: Partial<Record<DeliveryTier, AdminShippingTierPatch>> = {};
    for (const tier of DELIVERY_TIERS) {
      const formTier = values.tiers[tier];
      const origTier = config.shipping.tiers[tier];
      const feeParsed = parseNullableInt(
        formTier.feePaiseStr,
        0,
        10_000_000,
        `${TIER_TITLES[tier]} fee (paise)`
      );
      if (!feeParsed.valid) {
        setSaveFeedback({ type: "error", message: feeParsed.error });
        return;
      }
      const threshParsed = parseNullableInt(
        formTier.complimentaryThresholdPaiseStr,
        0,
        100_000_000,
        `${TIER_TITLES[tier]} complimentary threshold (paise)`
      );
      if (!threshParsed.valid) {
        setSaveFeedback({ type: "error", message: threshParsed.error });
        return;
      }

      if (values.shippingIsApproved && formTier.isEnabled && feeParsed.value === null) {
        setSaveFeedback({
          type: "error",
          message: `Enabled shipping tier "${TIER_TITLES[tier]}" requires a non-negative integer fee (paise) when shipping is approved.`,
        });
        return;
      }

      const patch: AdminShippingTierPatch = {};
      if (formTier.isEnabled !== origTier.isEnabled) {
        patch.isEnabled = formTier.isEnabled;
      }
      if (formTier.label !== origTier.label) patch.label = formTier.label;
      if (feeParsed.value !== origTier.feePaise) {
        patch.feePaise = feeParsed.value;
      }
      if (threshParsed.value !== origTier.complimentaryThresholdPaise) {
        patch.complimentaryThresholdPaise = threshParsed.value;
      }
      if (Object.keys(patch).length > 0) {
        tierPatches[tier] = patch;
      }
    }

    if (
      values.shippingIsApproved !== config.shipping.isApproved ||
      Object.keys(tierPatches).length > 0
    ) {
      payload.shipping = {
        ...(values.shippingIsApproved !== config.shipping.isApproved
          ? { isApproved: values.shippingIsApproved }
          : {}),
        ...(Object.keys(tierPatches).length > 0 ? { tiers: tierPatches } : {}),
      };
    }

    if (
      values.reservationIsApproved !== config.reservation.isApproved ||
      resDurationParsed.value !== config.reservation.durationMinutes
    ) {
      if (
        values.reservationIsApproved &&
        (resDurationParsed.value === null || resDurationParsed.value <= 0)
      ) {
        setSaveFeedback({
          type: "error",
          message:
            "Approved reservation configuration requires a positive duration (minutes).",
        });
        return;
      }
      payload.reservation = {
        ...(values.reservationIsApproved !== config.reservation.isApproved
          ? { isApproved: values.reservationIsApproved }
          : {}),
        ...(resDurationParsed.value !== config.reservation.durationMinutes
          ? { durationMinutes: resDurationParsed.value }
          : {}),
      };
    }

    if (
      values.delayedAutoRefund !== config.delayedPayment.autoRefundOnLateCapture ||
      graceParsed.value !== config.delayedPayment.gracePeriodMinutes
    ) {
      payload.delayedPayment = {
        ...(values.delayedAutoRefund !==
        config.delayedPayment.autoRefundOnLateCapture
          ? { autoRefundOnLateCapture: values.delayedAutoRefund }
          : {}),
        ...(graceParsed.value !== config.delayedPayment.gracePeriodMinutes
          ? { gracePeriodMinutes: graceParsed.value }
          : {}),
      };
    }

    if (
      values.codIsApproved !== config.cod.isApproved ||
      values.codIsEnabled !== config.cod.isEnabled ||
      codMaxParsed.value !== config.cod.maxOrderTotalPaise
    ) {
      payload.cod = {
        ...(values.codIsApproved !== config.cod.isApproved
          ? { isApproved: values.codIsApproved }
          : {}),
        ...(values.codIsEnabled !== config.cod.isEnabled
          ? { isEnabled: values.codIsEnabled }
          : {}),
        ...(codMaxParsed.value !== config.cod.maxOrderTotalPaise
          ? { maxOrderTotalPaise: codMaxParsed.value }
          : {}),
      };
    }

    const hasSectionChange =
      payload.isPricingApproved !== undefined ||
      payload.tax !== undefined ||
      payload.shipping !== undefined ||
      payload.reservation !== undefined ||
      payload.delayedPayment !== undefined ||
      payload.cod !== undefined;

    if (!hasSectionChange) {
      setSaveFeedback({
        type: "error",
        message: "No configuration changes detected to save.",
      });
      return;
    }

    setPendingPayload(payload);
  };

  const handleConfirmSave = async () => {
    if (!pendingPayload) return;
    setSaveFeedback(null);

    try {
      const res = await updateAdminStoreConfig(pendingPayload);
      setPendingPayload(null);
      setConfig(res.config);
      reset(toFormValues(res.config));
      setSaveFeedback({
        type: "success",
        message: `Store configuration saved (version ${res.config.version}).`,
      });
      await loadStoreConfig(1, false);
      setHistoryPage(1);
    } catch (err) {
      setPendingPayload(null);
      setSaveFeedback({
        type: "error",
        message:
          err instanceof ApiClientError
            ? err.message
            : "Unable to save store configuration. Please retry.",
      });
    }
  };

  if (loading && !config) {
    return (
      <div className="space-y-6 animate-pulse max-w-5xl" aria-busy="true">
        <div className="h-8 w-64 bg-surface-subtle rounded" />
        <div className="h-40 bg-surface-subtle rounded-[var(--radius-card)]" />
        <div className="h-80 bg-surface-subtle rounded-[var(--radius-card)]" />
      </div>
    );
  }

  if (apiError && !config) {
    return (
      <div
        role="alert"
        className="bg-surface border border-error/30 rounded-[var(--radius-card)] p-8 max-w-lg"
      >
        <AlertCircle className="w-8 h-8 text-error mb-3" aria-hidden="true" />
        <h2 className="font-heading text-xl text-primary mb-2">
          Failed to Load Store Configuration
        </h2>
        <p className="text-sm text-text-muted mb-6">{apiError}</p>
        <Button type="button" variant="primary" size="md" onClick={handleRefresh}>
          Retry
        </Button>
      </div>
    );
  }

  if (!config) return null;

  return (
    <div className="space-y-8 max-w-5xl">
      <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-4">
        <div>
          <p className="text-[11px] uppercase tracking-[0.22em] text-secondary font-medium mb-1">
            Commercial & Policy Settings
          </p>
          <h2 className="font-heading text-2xl sm:text-3xl text-primary">
            Store Configuration
          </h2>
          <p className="mt-1 text-sm text-text-muted">
            Configure approved pricing, tax, shipping, reservation, and COD rules. Unapproved settings remain pending.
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

      {/* Read-Only Gateway & Currency Status */}
      <section
        aria-label="Payment gateway and currency status"
        className="bg-surface border border-border rounded-[var(--radius-card)] shadow-[var(--shadow-subtle)] p-6"
      >
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-start gap-3">
            <ShieldCheck
              className="w-5 h-5 text-secondary shrink-0 mt-0.5"
              aria-hidden="true"
            />
            <div>
              <h3 className="font-heading text-lg text-primary">
                Payment Gateway & Store Locale (Read-Only)
              </h3>
              <p className="text-xs text-text-muted mt-0.5">
                Provider: <strong className="text-primary uppercase">{config.paymentGateway.provider}</strong>{" "}
                · Environment:{" "}
                <strong className="text-primary uppercase">
                  {config.paymentGateway.environment}
                </strong>{" "}
                · Currency: <strong className="text-primary">{config.currency}</strong>{" "}
                ({config.locale}) · Version:{" "}
                <strong className="text-primary tabular-nums">{config.version}</strong>
              </p>
            </div>
          </div>
          <span className="inline-flex items-center px-3 py-1 text-xs font-medium bg-warning/15 text-warning border border-warning/30 rounded-[var(--radius-badge)]">
            Sandbox Only — Live Payments Disabled
          </span>
        </div>
      </section>

      {saveFeedback && (
        <div
          role="alert"
          className={cn(
            "flex items-start gap-2.5 p-4 text-sm rounded-[var(--radius-input)] border",
            saveFeedback.type === "success"
              ? "text-success bg-success/10 border-success/25"
              : "text-error bg-error/5 border-error/25"
          )}
        >
          {saveFeedback.type === "success" ? (
            <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
          ) : (
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
          )}
          <span>{saveFeedback.message}</span>
        </div>
      )}

      <form
        onSubmit={(e) => {
          void handleSubmit(onSubmitForm)(e);
        }}
        noValidate
        className="space-y-6"
      >
        {/* Pricing Approval */}
        <section className="bg-surface border border-border rounded-[var(--radius-card)] shadow-[var(--shadow-subtle)] p-6 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="font-heading text-lg text-primary">
              Catalog Pricing Approval
            </h3>
            <span
              className={cn(
                "inline-flex items-center px-2.5 py-0.5 text-xs font-medium border rounded-[var(--radius-badge)]",
                config.isPricingApproved
                  ? "bg-success/10 text-success border-success/25"
                  : "bg-warning/15 text-warning border-warning/30"
              )}
            >
              {config.isPricingApproved ? "Approved" : "Pending Business Approval"}
            </span>
          </div>
          <label className="inline-flex items-center gap-2.5 text-sm cursor-pointer">
            <input
              type="checkbox"
              {...register("isPricingApproved")}
              className="w-4 h-4 accent-primary"
            />
            <span>INR Pricing Approved for Storefront Checkout</span>
          </label>
        </section>

        {/* Tax Configuration */}
        <section className="bg-surface border border-border rounded-[var(--radius-card)] shadow-[var(--shadow-subtle)] p-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="font-heading text-lg text-primary">Tax Configuration</h3>
            <span
              className={cn(
                "inline-flex items-center px-2.5 py-0.5 text-xs font-medium border rounded-[var(--radius-badge)]",
                config.tax.isApproved
                  ? "bg-success/10 text-success border-success/25"
                  : "bg-warning/15 text-warning border-warning/30"
              )}
            >
              {config.tax.isApproved ? "Approved" : "Pending Approval"}
            </span>
          </div>

          <div className="flex flex-wrap gap-6 text-sm">
            <label className="inline-flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                {...register("taxIsApproved")}
                className="w-4 h-4 accent-primary"
              />
              <span>Tax Configuration Approved</span>
            </label>
            <label className="inline-flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                {...register("taxIsTaxInclusive")}
                className="w-4 h-4 accent-primary"
              />
              <span>Prices are Tax-Inclusive</span>
            </label>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label
                htmlFor="cfg-gst-bps"
                className="block text-[11px] uppercase tracking-widest text-text-muted font-medium mb-1.5"
              >
                GST Rate (Basis Points, 0–10000; e.g. 1800 = 18%)
              </label>
              <input
                id="cfg-gst-bps"
                type="text"
                inputMode="numeric"
                placeholder="Unconfigured (null)"
                {...register("taxGstRateBpsStr")}
                className="w-full h-10 px-3 bg-surface border border-border rounded-[var(--radius-input)] text-sm text-text-main tabular-nums"
              />
            </div>

            <div>
              <label
                htmlFor="cfg-hsn"
                className="block text-[11px] uppercase tracking-widest text-text-muted font-medium mb-1.5"
              >
                Default HSN Code (Optional)
              </label>
              <input
                id="cfg-hsn"
                type="text"
                placeholder="Unconfigured (null)"
                {...register("taxHsnDefault")}
                className="w-full h-10 px-3 bg-surface border border-border rounded-[var(--radius-input)] text-sm text-text-main"
              />
              {errors.taxHsnDefault && (
                <p className="mt-1 text-xs text-error">
                  {errors.taxHsnDefault.message}
                </p>
              )}
            </div>
          </div>
        </section>

        {/* Shipping & Delivery Tiers */}
        <section className="bg-surface border border-border rounded-[var(--radius-card)] shadow-[var(--shadow-subtle)] p-6 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="font-heading text-lg text-primary">
              Shipping & Delivery Tiers
            </h3>
            <span
              className={cn(
                "inline-flex items-center px-2.5 py-0.5 text-xs font-medium border rounded-[var(--radius-badge)]",
                config.shipping.isApproved
                  ? "bg-success/10 text-success border-success/25"
                  : "bg-warning/15 text-warning border-warning/30"
              )}
            >
              {config.shipping.isApproved ? "Approved" : "Pending Approval"}
            </span>
          </div>

          <label className="inline-flex items-center gap-2 text-sm cursor-pointer">
            <input
              type="checkbox"
              {...register("shippingIsApproved")}
              className="w-4 h-4 accent-primary"
            />
            <span>Shipping Configuration Approved</span>
          </label>

          <div className="grid grid-cols-1 gap-4">
            {DELIVERY_TIERS.map((tier) => {
              const orig = config.shipping.tiers[tier];
              return (
                <div
                  key={tier}
                  className="p-4 bg-surface-subtle/30 border border-border-subtle rounded-[var(--radius-input)] space-y-3"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-sm font-medium text-primary">
                      {TIER_TITLES[tier]} ({tier})
                    </span>
                    <label className="inline-flex items-center gap-2 text-xs cursor-pointer">
                      <input
                        type="checkbox"
                        {...register(`tiers.${tier}.isEnabled`)}
                        className="w-4 h-4 accent-primary"
                      />
                      <span>Enabled</span>
                    </label>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                    <div>
                      <label
                        htmlFor={`tier-${tier}-label`}
                        className="block text-[11px] uppercase tracking-widest text-text-muted mb-1"
                      >
                        Display Label
                      </label>
                      <input
                        id={`tier-${tier}-label`}
                        type="text"
                        {...register(`tiers.${tier}.label`)}
                        className="w-full h-9 px-3 bg-surface border border-border rounded-[var(--radius-input)] text-xs text-text-main"
                      />
                    </div>

                    <div>
                      <label
                        htmlFor={`tier-${tier}-fee`}
                        className="block text-[11px] uppercase tracking-widest text-text-muted mb-1"
                      >
                        Fee (Integer Paise)
                      </label>
                      <input
                        id={`tier-${tier}-fee`}
                        type="text"
                        inputMode="numeric"
                        placeholder="Unconfigured (null)"
                        {...register(`tiers.${tier}.feePaiseStr`)}
                        className="w-full h-9 px-3 bg-surface border border-border rounded-[var(--radius-input)] text-xs text-text-main tabular-nums"
                      />
                      {orig.feePaise !== null && (
                        <p className="mt-0.5 text-[11px] text-text-muted">
                          Current:{" "}
                          {formatCurrency(paiseToRupees(orig.feePaise), "INR")}
                        </p>
                      )}
                    </div>

                    <div>
                      <label
                        htmlFor={`tier-${tier}-thresh`}
                        className="block text-[11px] uppercase tracking-widest text-text-muted mb-1"
                      >
                        Complimentary Above (Paise)
                      </label>
                      <input
                        id={`tier-${tier}-thresh`}
                        type="text"
                        inputMode="numeric"
                        placeholder="Unconfigured (null)"
                        {...register(
                          `tiers.${tier}.complimentaryThresholdPaiseStr`
                        )}
                        className="w-full h-9 px-3 bg-surface border border-border rounded-[var(--radius-input)] text-xs text-text-main tabular-nums"
                      />
                      {orig.complimentaryThresholdPaise !== null && (
                        <p className="mt-0.5 text-[11px] text-text-muted">
                          Current:{" "}
                          {formatCurrency(
                            paiseToRupees(orig.complimentaryThresholdPaise),
                            "INR"
                          )}
                        </p>
                      )}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </section>

        {/* Reservation, COD & Delayed Payment */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          <section className="bg-surface border border-border rounded-[var(--radius-card)] shadow-[var(--shadow-subtle)] p-5 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <h3 className="font-heading text-base text-primary">
                Order Reservation
              </h3>
              <span className="text-[11px] text-text-muted">
                {config.reservation.isApproved ? "Approved" : "Pending"}
              </span>
            </div>
            <label className="inline-flex items-center gap-2 text-xs cursor-pointer">
              <input
                type="checkbox"
                {...register("reservationIsApproved")}
                className="w-4 h-4 accent-primary"
              />
              <span>Reservation Approved</span>
            </label>
            <div>
              <label
                htmlFor="cfg-res-mins"
                className="block text-[11px] uppercase tracking-widest text-text-muted mb-1"
              >
                Duration (Minutes, 1–1440)
              </label>
              <input
                id="cfg-res-mins"
                type="text"
                inputMode="numeric"
                placeholder="Unconfigured (null)"
                {...register("reservationDurationMinutesStr")}
                className="w-full h-9 px-3 bg-surface border border-border rounded-[var(--radius-input)] text-xs text-text-main tabular-nums"
              />
            </div>
          </section>

          <section className="bg-surface border border-border rounded-[var(--radius-card)] shadow-[var(--shadow-subtle)] p-5 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <h3 className="font-heading text-base text-primary">
                Cash on Delivery (COD)
              </h3>
              <span className="text-[11px] text-text-muted">
                {config.cod.isApproved ? "Approved" : "Pending"}
              </span>
            </div>
            <div className="space-y-1.5 text-xs">
              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  {...register("codIsApproved")}
                  className="w-4 h-4 accent-primary"
                />
                <span>COD Policy Approved</span>
              </label>
              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  {...register("codIsEnabled")}
                  className="w-4 h-4 accent-primary"
                />
                <span>COD Enabled</span>
              </label>
            </div>
            <div>
              <label
                htmlFor="cfg-cod-max"
                className="block text-[11px] uppercase tracking-widest text-text-muted mb-1"
              >
                Max Order Total (Paise)
              </label>
              <input
                id="cfg-cod-max"
                type="text"
                inputMode="numeric"
                placeholder="Unconfigured (null)"
                {...register("codMaxOrderTotalPaiseStr")}
                className="w-full h-9 px-3 bg-surface border border-border rounded-[var(--radius-input)] text-xs text-text-main tabular-nums"
              />
            </div>
          </section>

          <section className="bg-surface border border-border rounded-[var(--radius-card)] shadow-[var(--shadow-subtle)] p-5 space-y-3">
            <h3 className="font-heading text-base text-primary">
              Delayed Payment
            </h3>
            <label className="flex items-center gap-2 text-xs cursor-pointer">
              <input
                type="checkbox"
                {...register("delayedAutoRefund")}
                className="w-4 h-4 accent-primary"
              />
              <span>Auto-Refund Flag on Late Capture</span>
            </label>
            <p className="text-[11px] text-text-muted">
              Stores policy flag only; late captures remain flagged for manual review until refund automation is implemented.
            </p>
            <div>
              <label
                htmlFor="cfg-grace-mins"
                className="block text-[11px] uppercase tracking-widest text-text-muted mb-1"
              >
                Grace Period (Minutes, 0–1440)
              </label>
              <input
                id="cfg-grace-mins"
                type="text"
                inputMode="numeric"
                placeholder="Unconfigured (null)"
                {...register("delayedGracePeriodMinutesStr")}
                className="w-full h-9 px-3 bg-surface border border-border rounded-[var(--radius-input)] text-xs text-text-main tabular-nums"
              />
            </div>
          </section>
        </div>

        {/* Audit Reason & Submit */}
        <section className="bg-surface border border-border rounded-[var(--radius-card)] shadow-[var(--shadow-subtle)] p-6 space-y-4">
          <h3 className="font-heading text-lg text-primary">
            Audit Reason & Save
          </h3>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label
                htmlFor="cfg-reason"
                className="block text-[11px] uppercase tracking-widest text-text-muted font-medium mb-1.5"
              >
                Change Reason (Required, 3–200 chars) *
              </label>
              <input
                id="cfg-reason"
                type="text"
                {...register("reason")}
                placeholder="e.g., Approved GST and white-glove shipping schedule"
                className="w-full h-10 px-3 bg-surface border border-border rounded-[var(--radius-input)] text-sm text-text-main"
              />
              {errors.reason && (
                <p className="mt-1 text-xs text-error">{errors.reason.message}</p>
              )}
            </div>

            <div>
              <label
                htmlFor="cfg-note"
                className="block text-[11px] uppercase tracking-widest text-text-muted font-medium mb-1.5"
              >
                Note (Optional)
              </label>
              <input
                id="cfg-note"
                type="text"
                {...register("note")}
                className="w-full h-10 px-3 bg-surface border border-border rounded-[var(--radius-input)] text-sm text-text-main"
              />
            </div>
          </div>

          {pendingPayload ? (
            <div className="p-4 bg-surface-subtle border border-border rounded-[var(--radius-input)] flex flex-wrap items-center justify-between gap-3">
              <p className="text-xs text-primary">
                Confirm saving store configuration changes (version{" "}
                <strong>{config.version}</strong>)?
              </p>
              <div className="flex gap-2">
                <Button
                  type="button"
                  variant="primary"
                  size="sm"
                  isLoading={isSubmitting}
                  onClick={() => void handleConfirmSave()}
                >
                  Confirm & Save
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  disabled={isSubmitting}
                  onClick={() => setPendingPayload(null)}
                >
                  Cancel
                </Button>
              </div>
            </div>
          ) : (
            <div className="flex justify-end">
              <Button
                type="submit"
                variant="primary"
                size="md"
                isLoading={isSubmitting}
                leftIcon={<Save className="w-4 h-4" aria-hidden="true" />}
              >
                Review & Save Changes
              </Button>
            </div>
          )}
        </section>
      </form>

      {/* Configuration Audit History */}
      <section className="bg-surface border border-border rounded-[var(--radius-card)] shadow-[var(--shadow-subtle)] overflow-hidden">
        <div className="px-6 py-4 border-b border-border-subtle flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Clock className="w-4 h-4 text-secondary" aria-hidden="true" />
            <h3 className="font-heading text-lg text-primary">
              Configuration Audit History
            </h3>
          </div>
          {history && (
            <span className="text-xs text-text-muted tabular-nums">
              {history.pagination.total} entries
            </span>
          )}
        </div>

        {!history || history.items.length === 0 ? (
          <div className="p-8 text-center text-sm text-text-muted">
            No configuration changes have been recorded yet.
          </div>
        ) : (
          <>
            <ul className="divide-y divide-border-subtle">
              {history.items.map((entry) => (
                <li key={entry.id} className="p-5 space-y-2 text-sm">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="font-medium text-primary">
                      Changed: {entry.changedFields.join(", ")}
                    </span>
                    <span className="text-xs text-text-muted">
                      {formatDateTime(entry.createdAt)}
                    </span>
                  </div>
                  <p className="text-xs text-text-main">
                    Reason: {entry.reason}
                    {entry.note ? ` · Note: ${entry.note}` : ""}
                  </p>
                  <p className="text-[11px] text-text-muted">
                    Admin ID: {entry.adminUserId}
                  </p>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3 pt-1 text-[11px]">
                    <div className="p-2.5 bg-surface-subtle/40 border border-border-subtle rounded">
                      <p className="uppercase tracking-widest text-text-muted mb-1">
                        Previous
                      </p>
                      <pre className="whitespace-pre-wrap break-all font-mono text-text-main">
                        {JSON.stringify(entry.previousValue, null, 2)}
                      </pre>
                    </div>
                    <div className="p-2.5 bg-surface-subtle/40 border border-border-subtle rounded">
                      <p className="uppercase tracking-widest text-text-muted mb-1">
                        New
                      </p>
                      <pre className="whitespace-pre-wrap break-all font-mono text-text-main">
                        {JSON.stringify(entry.newValue, null, 2)}
                      </pre>
                    </div>
                  </div>
                </li>
              ))}
            </ul>

            {history.pagination.totalPages > 1 && (
              <div className="px-6 py-3.5 border-t border-border-subtle flex items-center justify-between">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  disabled={loading || history.pagination.page <= 1}
                  onClick={() =>
                    handleHistoryPageChange(history.pagination.page - 1)
                  }
                  leftIcon={<ChevronLeft className="w-4 h-4" aria-hidden="true" />}
                >
                  Previous
                </Button>
                <span className="text-xs text-text-muted tabular-nums">
                  Page {history.pagination.page} of{" "}
                  {history.pagination.totalPages}
                </span>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  disabled={
                    loading ||
                    history.pagination.page >= history.pagination.totalPages
                  }
                  onClick={() =>
                    handleHistoryPageChange(history.pagination.page + 1)
                  }
                  rightIcon={
                    <ChevronRight className="w-4 h-4" aria-hidden="true" />
                  }
                >
                  Next
                </Button>
              </div>
            )}
          </>
        )}
      </section>
    </div>
  );
}
