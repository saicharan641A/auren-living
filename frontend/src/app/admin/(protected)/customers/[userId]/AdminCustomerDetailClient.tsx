"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import {
  AlertCircle,
  ArrowLeft,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  RefreshCw,
  ShoppingBag,
  User,
} from "lucide-react";
import { Button } from "@/components/ui/Button";
import {
  getAdminCustomer,
  getAdminCustomerOrders,
  getAdminMe,
  updateAdminCustomerStatus,
  updateAdminCustomerType,
  type AdminCustomerDTO,
  type AdminCustomerOrdersResponse,
  type CustomerClassification,
} from "@/lib/admin-api";
import { ApiClientError, isBackendObjectId, paiseToRupees } from "@/lib/api";
import { formatCurrency } from "@/lib/currency";
import { cn } from "@/lib/utils";

const ORDERS_LIMIT = 10;

function formatDateTime(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return new Intl.DateTimeFormat("en-IN", {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(date);
}

export function AdminCustomerDetailClient({ userId }: { userId: string }) {
  const isValidId = isBackendObjectId(userId);

  const [currentAdminId, setCurrentAdminId] = useState<string | null>(null);
  const [customer, setCustomer] = useState<AdminCustomerDTO | null>(null);
  const [ordersData, setOrdersData] =
    useState<AdminCustomerOrdersResponse | null>(null);
  const [ordersPage, setOrdersPage] = useState(1);

  const [loading, setLoading] = useState(isValidId);
  const [notFound, setNotFound] = useState(false);
  const [apiError, setApiError] = useState<string | null>(
    isValidId ? null : "Invalid customer ID format."
  );

  // Status mutation state
  const [statusReason, setStatusReason] = useState("");
  const [statusNote, setStatusNote] = useState("");
  const [confirmingStatus, setConfirmingStatus] = useState(false);
  const [statusSaving, setStatusSaving] = useState(false);
  const [statusFeedback, setStatusFeedback] = useState<{
    type: "success" | "error";
    message: string;
  } | null>(null);

  // Type mutation state
  const [nextRole, setNextRole] = useState<CustomerClassification>("customer");
  const [typeReason, setTypeReason] = useState("");
  const [typeNote, setTypeNote] = useState("");
  const [confirmingType, setConfirmingType] = useState(false);
  const [typeSaving, setTypeSaving] = useState(false);
  const [typeFeedback, setTypeFeedback] = useState<{
    type: "success" | "error";
    message: string;
  } | null>(null);

  const abortControllerRef = useRef<AbortController | null>(null);
  const requestSeqRef = useRef(0);

  const loadCustomer = useCallback(
    async (page: number) => {
      if (!isValidId) return;

      abortControllerRef.current?.abort();
      const controller = new AbortController();
      abortControllerRef.current = controller;
      const seq = ++requestSeqRef.current;

      try {
        const [custRes, ordRes, meRes] = await Promise.all([
          getAdminCustomer(userId, controller.signal),
          getAdminCustomerOrders(
            userId,
            { page, limit: ORDERS_LIMIT },
            controller.signal
          ),
          getAdminMe(controller.signal).catch(() => null),
        ]);
        if (controller.signal.aborted || seq !== requestSeqRef.current) return;

        setCustomer(custRes.customer);
        setNextRole(custRes.customer.role === "trade" ? "customer" : "trade");
        setOrdersData(ordRes);
        if (meRes?.admin?.id) setCurrentAdminId(meRes.admin.id);
        setNotFound(false);
        setApiError(null);
      } catch (err) {
        if (controller.signal.aborted || seq !== requestSeqRef.current) return;
        if (err instanceof ApiClientError && err.statusCode === 404) {
          setNotFound(true);
          setApiError(err.message);
        } else {
          setApiError(
            err instanceof ApiClientError
              ? err.message
              : "Unable to load customer profile."
          );
        }
      } finally {
        if (!controller.signal.aborted && seq === requestSeqRef.current) {
          setLoading(false);
        }
      }
    },
    [isValidId, userId]
  );

  useEffect(() => {
    if (!isValidId) return;
    async function init() {
      await loadCustomer(1);
    }
    void init();
    return () => abortControllerRef.current?.abort();
  }, [isValidId, loadCustomer]);

  const handleRefresh = () => {
    setLoading(true);
    setApiError(null);
    void loadCustomer(ordersPage);
  };

  const handleOrdersPageChange = (nextPage: number) => {
    setOrdersPage(nextPage);
    setLoading(true);
    void loadCustomer(nextPage);
  };

  const handleStatusSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!customer) return;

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
      const targetStatus = !customer.isActive;
      await updateAdminCustomerStatus(customer.id, {
        isActive: targetStatus,
        expectedVersion: customer.version,
        reason: trimmedReason,
        ...(statusNote.trim() ? { note: statusNote.trim() } : {}),
      });
      setStatusReason("");
      setStatusNote("");
      setConfirmingStatus(false);
      setStatusFeedback({
        type: "success",
        message: `Account ${targetStatus ? "activated" : "deactivated"}.`,
      });
      await loadCustomer(ordersPage);
    } catch (err) {
      setConfirmingStatus(false);
      setStatusFeedback({
        type: "error",
        message:
          err instanceof ApiClientError
            ? err.message
            : "Unable to update account status.",
      });
    } finally {
      setStatusSaving(false);
    }
  };

  const handleTypeSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!customer) return;

    const trimmedReason = typeReason.trim();
    if (trimmedReason.length < 3 || trimmedReason.length > 200) {
      setTypeFeedback({
        type: "error",
        message: "Reason must be between 3 and 200 characters.",
      });
      return;
    }

    if (!confirmingType) {
      setTypeFeedback(null);
      setConfirmingType(true);
      return;
    }

    setTypeSaving(true);
    setTypeFeedback(null);

    try {
      await updateAdminCustomerType(customer.id, {
        role: nextRole,
        expectedVersion: customer.version,
        reason: trimmedReason,
        ...(typeNote.trim() ? { note: typeNote.trim() } : {}),
      });
      setTypeReason("");
      setTypeNote("");
      setConfirmingType(false);
      setTypeFeedback({
        type: "success",
        message: `Customer classification updated to ${nextRole}.`,
      });
      await loadCustomer(ordersPage);
    } catch (err) {
      setConfirmingType(false);
      setTypeFeedback({
        type: "error",
        message:
          err instanceof ApiClientError
            ? err.message
            : "Unable to update customer classification.",
      });
    } finally {
      setTypeSaving(false);
    }
  };

  if (loading && !customer) {
    return (
      <div className="space-y-6 animate-pulse" aria-busy="true">
        <div className="h-8 w-56 bg-surface-subtle rounded" />
        <div className="h-64 bg-surface-subtle rounded-[var(--radius-card)]" />
      </div>
    );
  }

  if (!isValidId || notFound) {
    return (
      <div className="bg-surface border border-border rounded-[var(--radius-card)] p-8 max-w-lg">
        <AlertCircle className="w-8 h-8 text-error mb-3" aria-hidden="true" />
        <h2 className="font-heading text-2xl text-primary mb-2">
          {!isValidId ? "Invalid Customer ID" : "Customer Not Found"}
        </h2>
        <p className="text-sm text-text-muted mb-6">
          {apiError || "The requested customer account could not be found."}
        </p>
        <Link
          href="/admin/customers"
          className="inline-flex items-center gap-2 h-10 px-5 text-xs uppercase tracking-widest font-medium bg-primary text-primary-foreground rounded-[var(--radius-btn)]"
        >
          <ArrowLeft className="w-4 h-4" aria-hidden="true" />
          Back to Customers
        </Link>
      </div>
    );
  }

  if (apiError && !customer) {
    return (
      <div
        role="alert"
        className="bg-surface border border-error/30 rounded-[var(--radius-card)] p-8 max-w-lg"
      >
        <AlertCircle className="w-8 h-8 text-error mb-3" aria-hidden="true" />
        <h2 className="font-heading text-xl text-primary mb-2">
          Unable to Load Customer
        </h2>
        <p className="text-sm text-text-muted mb-6">{apiError}</p>
        <Button type="button" variant="primary" size="md" onClick={handleRefresh}>
          Retry
        </Button>
      </div>
    );
  }

  if (!customer) return null;

  const isSelf = currentAdminId === customer.id;

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <Link
            href="/admin/customers"
            className="inline-flex items-center gap-1.5 text-xs uppercase tracking-widest text-secondary hover:text-primary mb-2"
          >
            <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
            Back to Customers
          </Link>
          <h2 className="font-heading text-2xl sm:text-3xl text-primary">
            {customer.firstName} {customer.lastName}
          </h2>
          <p className="mt-1 text-sm text-text-muted">{customer.email}</p>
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
        {/* Left: Profile & Order History */}
        <div className="lg:col-span-2 space-y-6">
          <section className="bg-surface border border-border rounded-[var(--radius-card)] shadow-[var(--shadow-subtle)] p-6 space-y-5">
            <div className="flex items-center gap-2 pb-3 border-b border-border-subtle">
              <User className="w-4 h-4 text-secondary" aria-hidden="true" />
              <h3 className="font-heading text-lg text-primary">
                Customer Profile
              </h3>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-4 text-sm">
              <div>
                <p className="text-[11px] uppercase tracking-widest text-text-muted">
                  Account Type
                </p>
                <p className="mt-1 font-medium uppercase text-primary">
                  {customer.role}
                </p>
              </div>
              <div>
                <p className="text-[11px] uppercase tracking-widest text-text-muted">
                  Account Status
                </p>
                <p
                  className={cn(
                    "mt-1 font-medium",
                    customer.isActive ? "text-success" : "text-error"
                  )}
                >
                  {customer.isActive ? "Active" : "Inactive"}
                </p>
              </div>
              <div>
                <p className="text-[11px] uppercase tracking-widest text-text-muted">
                  Registered Orders
                </p>
                <p className="mt-1 font-medium text-primary tabular-nums">
                  {customer.orderCount}
                </p>
              </div>
              <div>
                <p className="text-[11px] uppercase tracking-widest text-text-muted">
                  Phone
                </p>
                <p className="mt-1 text-text-main">{customer.phone || "—"}</p>
              </div>
              <div>
                <p className="text-[11px] uppercase tracking-widest text-text-muted">
                  Studio / Company
                </p>
                <p className="mt-1 text-text-main">
                  {customer.studioName || "—"}
                </p>
              </div>
              <div>
                <p className="text-[11px] uppercase tracking-widest text-text-muted">
                  Registered At
                </p>
                <p className="mt-1 text-text-main">
                  {formatDateTime(customer.createdAt)}
                </p>
              </div>
            </div>
          </section>

          {/* Order History */}
          <section className="bg-surface border border-border rounded-[var(--radius-card)] shadow-[var(--shadow-subtle)] overflow-hidden">
            <div className="px-6 py-4 border-b border-border-subtle flex items-center justify-between">
              <div className="flex items-center gap-2">
                <ShoppingBag
                  className="w-4 h-4 text-secondary"
                  aria-hidden="true"
                />
                <h3 className="font-heading text-lg text-primary">
                  Order History
                </h3>
              </div>
              {ordersData && (
                <span className="text-xs text-text-muted tabular-nums">
                  {ordersData.pagination.total} total
                </span>
              )}
            </div>

            {!ordersData || ordersData.items.length === 0 ? (
              <div className="p-8 text-center text-sm text-text-muted">
                No registered orders found for this customer.
              </div>
            ) : (
              <>
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse text-sm">
                    <thead>
                      <tr className="border-b border-border-subtle bg-surface-subtle/40 text-[11px] uppercase tracking-widest text-text-muted">
                        <th scope="col" className="py-3 px-6 font-medium">
                          Reference
                        </th>
                        <th scope="col" className="py-3 px-4 font-medium">
                          Order Status
                        </th>
                        <th scope="col" className="py-3 px-4 font-medium">
                          Payment
                        </th>
                        <th scope="col" className="py-3 px-4 font-medium text-right">
                          Items
                        </th>
                        <th scope="col" className="py-3 px-4 font-medium text-right">
                          Total
                        </th>
                        <th scope="col" className="py-3 px-6 font-medium text-right">
                          Date
                        </th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-border-subtle">
                      {ordersData.items.map((ord) => (
                        <tr key={ord.id} className="hover:bg-surface-subtle/30">
                          <td className="py-3 px-6 whitespace-nowrap">
                            <Link
                              href={`/admin/orders/${encodeURIComponent(ord.orderReference)}`}
                              className="font-medium text-primary underline underline-offset-4 decoration-border hover:decoration-primary"
                            >
                              {ord.orderReference}
                            </Link>
                          </td>
                          <td className="py-3 px-4 text-xs">{ord.orderStatus}</td>
                          <td className="py-3 px-4 text-xs">
                            {ord.paymentStatus} ({ord.paymentMethod.toUpperCase()})
                          </td>
                          <td className="py-3 px-4 text-right tabular-nums">
                            {ord.itemCount}
                          </td>
                          <td className="py-3 px-4 text-right font-medium text-primary tabular-nums whitespace-nowrap">
                            {formatCurrency(
                              paiseToRupees(ord.totalPaise),
                              ord.currency
                            )}
                          </td>
                          <td className="py-3 px-6 text-right text-xs text-text-muted whitespace-nowrap">
                            {formatDateTime(ord.createdAt)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                {ordersData.pagination.totalPages > 1 && (
                  <div className="px-6 py-3.5 border-t border-border-subtle flex items-center justify-between">
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      disabled={loading || ordersData.pagination.page <= 1}
                      onClick={() =>
                        handleOrdersPageChange(ordersData.pagination.page - 1)
                      }
                      leftIcon={
                        <ChevronLeft className="w-4 h-4" aria-hidden="true" />
                      }
                    >
                      Previous
                    </Button>
                    <span className="text-xs text-text-muted tabular-nums">
                      Page {ordersData.pagination.page} of{" "}
                      {ordersData.pagination.totalPages}
                    </span>
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      disabled={
                        loading ||
                        ordersData.pagination.page >=
                          ordersData.pagination.totalPages
                      }
                      onClick={() =>
                        handleOrdersPageChange(ordersData.pagination.page + 1)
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

        {/* Right: Account Status & Classification Controls */}
        <div className="space-y-6">
          {/* Status Mutation */}
          <section className="bg-surface border border-border rounded-[var(--radius-card)] shadow-[var(--shadow-subtle)] p-6 space-y-4">
            <h3 className="font-heading text-lg text-primary">
              Account Status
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
                  <CheckCircle2
                    className="w-4 h-4 shrink-0 mt-0.5"
                    aria-hidden="true"
                  />
                ) : (
                  <AlertCircle
                    className="w-4 h-4 shrink-0 mt-0.5"
                    aria-hidden="true"
                  />
                )}
                <span>{statusFeedback.message}</span>
              </div>
            )}

            {isSelf ? (
              <p className="text-xs text-text-muted">
                Self-modification is disabled.
              </p>
            ) : (
              <form onSubmit={handleStatusSubmit} className="space-y-3.5" noValidate>
                <div>
                  <label
                    htmlFor="cust-status-reason"
                    className="block text-[11px] uppercase tracking-widest text-text-muted font-medium mb-1"
                  >
                    Reason (Required)
                  </label>
                  <input
                    id="cust-status-reason"
                    type="text"
                    minLength={3}
                    maxLength={200}
                    value={statusReason}
                    onChange={(e) => {
                      setStatusReason(e.target.value);
                      setConfirmingStatus(false);
                    }}
                    placeholder={
                      customer.isActive
                        ? "Reason for deactivation"
                        : "Reason for reactivation"
                    }
                    required
                    className="w-full h-10 px-3 bg-surface border border-border rounded-[var(--radius-input)] text-sm text-text-main"
                  />
                </div>

                <div>
                  <label
                    htmlFor="cust-status-note"
                    className="block text-[11px] uppercase tracking-widest text-text-muted font-medium mb-1"
                  >
                    Note (Optional)
                  </label>
                  <input
                    id="cust-status-note"
                    type="text"
                    maxLength={500}
                    value={statusNote}
                    onChange={(e) => setStatusNote(e.target.value)}
                    className="w-full h-10 px-3 bg-surface border border-border rounded-[var(--radius-input)] text-sm text-text-main"
                  />
                </div>

                {confirmingStatus ? (
                  <div className="p-3 bg-surface-subtle border border-border rounded-[var(--radius-input)] space-y-2.5">
                    <p className="text-xs text-primary">
                      Confirm{" "}
                      <strong>
                        {customer.isActive ? "deactivating" : "activating"}
                      </strong>{" "}
                      this account?
                    </p>
                    <div className="flex gap-2">
                      <Button
                        type="submit"
                        variant="primary"
                        size="sm"
                        isLoading={statusSaving}
                        className="flex-1"
                      >
                        Confirm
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
                    variant={customer.isActive ? "outline" : "primary"}
                    size="md"
                    disabled={statusSaving}
                    className="w-full"
                  >
                    {customer.isActive
                      ? "Deactivate Account"
                      : "Activate Account"}
                  </Button>
                )}
              </form>
            )}
          </section>

          {/* Classification Mutation */}
          <section className="bg-surface border border-border rounded-[var(--radius-card)] shadow-[var(--shadow-subtle)] p-6 space-y-4">
            <h3 className="font-heading text-lg text-primary">
              Customer Classification
            </h3>
            <p className="text-xs text-text-muted">
              Switch between Customer and Trade classification. Historical orders are preserved.
            </p>

            {typeFeedback && (
              <div
                role="alert"
                className={cn(
                  "flex items-start gap-2 p-3 text-xs rounded-[var(--radius-input)] border",
                  typeFeedback.type === "success"
                    ? "text-success bg-success/10 border-success/25"
                    : "text-error bg-error/5 border-error/25"
                )}
              >
                {typeFeedback.type === "success" ? (
                  <CheckCircle2
                    className="w-4 h-4 shrink-0 mt-0.5"
                    aria-hidden="true"
                  />
                ) : (
                  <AlertCircle
                    className="w-4 h-4 shrink-0 mt-0.5"
                    aria-hidden="true"
                  />
                )}
                <span>{typeFeedback.message}</span>
              </div>
            )}

            <form onSubmit={handleTypeSubmit} className="space-y-3.5" noValidate>
              <div>
                <label
                  htmlFor="cust-next-role"
                  className="block text-[11px] uppercase tracking-widest text-text-muted font-medium mb-1"
                >
                  Target Classification
                </label>
                <select
                  id="cust-next-role"
                  value={nextRole}
                  onChange={(e) => {
                    setNextRole(e.target.value as CustomerClassification);
                    setConfirmingType(false);
                  }}
                  className="w-full h-10 px-3 bg-surface border border-border rounded-[var(--radius-input)] text-sm text-text-main"
                >
                  <option value="customer">Customer</option>
                  <option value="trade">Trade</option>
                </select>
              </div>

              <div>
                <label
                  htmlFor="cust-type-reason"
                  className="block text-[11px] uppercase tracking-widest text-text-muted font-medium mb-1"
                >
                  Reason (Required)
                </label>
                <input
                  id="cust-type-reason"
                  type="text"
                  minLength={3}
                  maxLength={200}
                  value={typeReason}
                  onChange={(e) => {
                    setTypeReason(e.target.value);
                    setConfirmingType(false);
                  }}
                  placeholder="e.g., Trade studio verification completed"
                  required
                  className="w-full h-10 px-3 bg-surface border border-border rounded-[var(--radius-input)] text-sm text-text-main"
                />
              </div>

              <div>
                <label
                  htmlFor="cust-type-note"
                  className="block text-[11px] uppercase tracking-widest text-text-muted font-medium mb-1"
                >
                  Note (Optional)
                </label>
                <input
                  id="cust-type-note"
                  type="text"
                  maxLength={500}
                  value={typeNote}
                  onChange={(e) => setTypeNote(e.target.value)}
                  className="w-full h-10 px-3 bg-surface border border-border rounded-[var(--radius-input)] text-sm text-text-main"
                />
              </div>

              {confirmingType ? (
                <div className="p-3 bg-surface-subtle border border-border rounded-[var(--radius-input)] space-y-2.5">
                  <p className="text-xs text-primary">
                    Confirm changing classification from{" "}
                    <strong>{customer.role}</strong> to{" "}
                    <strong>{nextRole}</strong>?
                  </p>
                  <div className="flex gap-2">
                    <Button
                      type="submit"
                      variant="primary"
                      size="sm"
                      isLoading={typeSaving}
                      className="flex-1"
                    >
                      Confirm
                    </Button>
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      disabled={typeSaving}
                      onClick={() => setConfirmingType(false)}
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
                  disabled={typeSaving || nextRole === customer.role}
                  className="w-full"
                >
                  Update Classification
                </Button>
              )}
            </form>
          </section>
        </div>
      </div>
    </div>
  );
}
