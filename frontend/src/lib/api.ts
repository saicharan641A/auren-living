export type DeliveryTier = "white-glove" | "expedited" | "studio-pickup";
export type PaymentMethod = "card" | "upi" | "cod";

export interface ApiErrorPayload {
  success: false;
  error: {
    code: string;
    message: string;
    details?: Record<string, unknown>;
  };
}

export class ApiClientError extends Error {
  public readonly statusCode: number;
  public readonly code: string;
  public readonly details?: Record<string, unknown>;

  constructor(
    statusCode: number,
    code: string,
    message: string,
    details?: Record<string, unknown>
  ) {
    super(message);
    this.name = "ApiClientError";
    this.statusCode = statusCode;
    this.code = code;
    this.details = details;
  }
}

export function getApiBaseUrl(): string {
  const configured =
    process.env.NEXT_PUBLIC_API_BASE_URL ||
    process.env.NEXT_PUBLIC_API_URL ||
    "http://localhost:8000/api/v1";
  return configured.replace(/\/+$/, "");
}

export function paiseToRupees(paise: number): number {
  return paise / 100;
}

export function isBackendObjectId(value: string): boolean {
  return /^[a-fA-F0-9]{24}$/.test(value.trim());
}

const CSRF_COOKIE_NAME = "auren_csrf";
const MUTATING_METHODS = new Set(["POST", "PATCH", "PUT", "DELETE"]);

function readCookie(name: string): string | null {
  if (typeof document === "undefined") return null;
  const prefix = `${name}=`;
  const parts = document.cookie.split(";");
  for (const part of parts) {
    const trimmed = part.trim();
    if (trimmed.startsWith(prefix)) {
      return decodeURIComponent(trimmed.slice(prefix.length));
    }
  }
  return null;
}

export async function ensureCsrfToken(): Promise<string> {
  const existing = readCookie(CSRF_COOKIE_NAME);
  if (existing) {
    return existing;
  }

  const res = await fetch(`${getApiBaseUrl()}/auth/csrf`, {
    method: "GET",
    credentials: "include",
  });

  if (!res.ok) {
    throw new ApiClientError(
      res.status,
      "CSRF_BOOTSTRAP_FAILED",
      "Unable to initialize secure session. Please refresh and try again."
    );
  }

  const json = (await res.json()) as {
    success: boolean;
    data?: { csrfToken?: string };
  };
  const token = readCookie(CSRF_COOKIE_NAME) || json.data?.csrfToken;
  if (!token) {
    throw new ApiClientError(
      500,
      "CSRF_TOKEN_MISSING",
      "Security token could not be established."
    );
  }
  return token;
}

function normalizeErrorMessage(status: number, fallbackMessage: string): string {
  if (status === 401) {
    return fallbackMessage || "Your session has expired. Please sign in or retry.";
  }
  if (status === 403) {
    return fallbackMessage || "Request could not be authorized. Please refresh and retry.";
  }
  if (status === 422) {
    return fallbackMessage || "Please check your submitted details and try again.";
  }
  if (status >= 500) {
    return fallbackMessage || "A server error occurred. Please try again shortly.";
  }
  return fallbackMessage || "Request failed.";
}

export async function apiRequest<T>(
  path: string,
  options: {
    method?: "GET" | "POST" | "PATCH" | "PUT" | "DELETE";
    body?: unknown;
    headers?: Record<string, string>;
    signal?: AbortSignal;
  } = {}
): Promise<T> {
  const method = (options.method || "GET").toUpperCase();
  const headers: Record<string, string> = {
    Accept: "application/json",
    ...(options.body !== undefined ? { "Content-Type": "application/json" } : {}),
    ...options.headers,
  };

  if (MUTATING_METHODS.has(method)) {
    const csrfToken = await ensureCsrfToken();
    headers["X-CSRF-Token"] = csrfToken;
  }

  let response: Response;
  try {
    response = await fetch(`${getApiBaseUrl()}${path}`, {
      method,
      credentials: "include",
      headers,
      signal: options.signal,
      body: options.body !== undefined ? JSON.stringify(options.body) : undefined,
    });
  } catch (error) {
    if (error instanceof Error && error.name === "AbortError") {
      throw error;
    }
    throw new ApiClientError(
      0,
      "NETWORK_ERROR",
      "Unable to connect to the server. Please check your connection and try again."
    );
  }

  let parsed: unknown = null;
  try {
    parsed = await response.json();
  } catch {
    parsed = null;
  }

  if (!response.ok) {
    const errPayload = parsed as Partial<ApiErrorPayload> | null;
    const code = errPayload?.error?.code || `HTTP_${response.status}`;
    const rawMessage = errPayload?.error?.message || "";
    throw new ApiClientError(
      response.status,
      code,
      normalizeErrorMessage(response.status, rawMessage),
      errPayload?.error?.details
    );
  }

  const okPayload = parsed as { success: boolean; data: T };
  return okPayload.data;
}

// ---------------------------------------------------------------------------
// Checkout, Order & Payment Contracts (Matches Backend Phase 6 & 7A)
// ---------------------------------------------------------------------------

export interface PublicShippingTierConfig {
  isEnabled: boolean;
  label: string;
  feePaise: number | null;
  freeThresholdPaise: number | null;
}

export interface PublicStoreConfigDTO {
  currency: "INR";
  isPricingApproved: boolean;
  tax: {
    isApproved: boolean;
    gstRateBps: number | null;
    hsnDefault: string | null;
    isTaxInclusive: boolean;
  };
  shipping: {
    isApproved: boolean;
    tiers: Record<DeliveryTier, PublicShippingTierConfig>;
  };
  reservation: {
    isApproved: boolean;
    durationMinutes: number | null;
  };
  cod: {
    isApproved: boolean;
    isEnabled: boolean;
    maxOrderTotalPaise: number | null;
  };
}

export interface CheckoutQuoteItemInput {
  productId: string;
  variantId: string;
  quantity: number;
}

export interface CheckoutQuoteRequest {
  items: CheckoutQuoteItemInput[];
  deliveryTier: DeliveryTier;
  shippingAddress?: {
    city?: string;
    state?: string;
    postalCode?: string;
    country?: "India";
  };
}

export interface CheckoutQuoteLineItem {
  productId: string;
  slug: string;
  name: string;
  variantId: string;
  sku: string;
  variantName: string;
  quantity: number;
  isPriceApproved: boolean;
  unitPricePaise: number | null;
  originalUnitPricePaise: number | null;
  lineTotalPaise: number | null;
}

export interface CheckoutQuoteResponse {
  currency: "INR";
  canPlaceOrder: boolean;
  canInitiatePayment: boolean;
  blockingReasons: string[];
  items: CheckoutQuoteLineItem[];
  provisionalMerchandiseSubtotalPaise: number | null;
  provisionalSavingsPaise: number | null;
  shipping: {
    tier: DeliveryTier;
    isConfigured: boolean;
    label: string;
    feePaise: number | null;
    isFree: boolean;
  };
  tax: {
    isConfigured: boolean;
    label: string;
    gstRateBps: number | null;
    taxPaise: number | null;
    isTaxInclusive: boolean;
  };
  payableTotalPaise: number | null;
}

export interface CreateOrderRequest {
  customer: {
    firstName: string;
    lastName: string;
    studioName?: string;
    email: string;
    phone: string;
  };
  shippingAddress: {
    addressLine1: string;
    addressLine2?: string;
    city: string;
    state: string;
    postalCode: string;
    country: "India";
  };
  delivery: {
    tier: DeliveryTier;
    window?: string;
    notes?: string;
  };
  paymentMethod: PaymentMethod;
  poReference?: string;
  items: CheckoutQuoteItemInput[];
}

export interface OrderDTO {
  id: string;
  orderReference: string;
  orderStatus:
    | "awaiting_payment"
    | "placed"
    | "confirmed"
    | "processing"
    | "shipped"
    | "delivered"
    | "cancelled"
    | "expired"
    | "manual_review";
  paymentStatus:
    | "awaiting_initiation"
    | "cod_pending"
    | "paid"
    | "failed"
    | "expired"
    | "paid_after_expiry";
  paymentMethod: PaymentMethod;
  currency: "INR";
  merchandiseSubtotalPaise: number;
  savingsPaise: number;
  shippingFeePaise: number;
  taxPaise: number;
  gstRateBps: number;
  isTaxInclusive: boolean;
  totalPaise: number;
  customer: CreateOrderRequest["customer"];
  shippingAddress: CreateOrderRequest["shippingAddress"];
  delivery: {
    tier: DeliveryTier;
    label: string;
    window?: string;
    notes?: string;
  };
  shipment?: {
    carrier: string;
    trackingNumber: string;
    trackingUrl?: string;
    dispatchedAt?: string;
    estimatedDelivery?: string;
    notes?: string;
  };
  poReference?: string;
  items: {
    productId: string;
    productName: string;
    productSlug: string;
    variantId: string;
    sku: string;
    variantName: string;
    variantHex: string;
    image?: string;
    quantity: number;
    unitPricePaise: number;
    originalUnitPricePaise: number | null;
    lineTotalPaise: number;
  }[];
  reservationExpiresAt: string | null;
  inventoryReleased: boolean;
  createdAt: string;
}

export interface PaymentInitiationResponse {
  paymentReference: string;
  orderReference: string;
  provider: "cashfree";
  environment: "sandbox";
  paymentSessionId: string;
  amountPaise: number;
  currency: "INR";
  status: string;
  expiresAt: string | null;
}

export interface PaymentStatusResponse {
  paymentReference: string;
  orderReference: string;
  provider: "cashfree";
  status: "initiated" | "pending" | "paid" | "failed" | "expired" | "paid_after_expiry";
  orderStatus: OrderDTO["orderStatus"];
  orderPaymentStatus: OrderDTO["paymentStatus"];
  amountPaise: number;
  currency: "INR";
  verifiedMethod?: string;
  paidAt: string | null;
}

export function fetchPublicStoreConfig(
  signal?: AbortSignal
): Promise<PublicStoreConfigDTO> {
  return apiRequest<PublicStoreConfigDTO>("/store-config", {
    method: "GET",
    signal,
  });
}

export function fetchCheckoutQuote(
  payload: CheckoutQuoteRequest,
  signal?: AbortSignal
): Promise<CheckoutQuoteResponse> {
  return apiRequest<CheckoutQuoteResponse>("/checkout/quote", {
    method: "POST",
    body: payload,
    signal,
  });
}

export function createOrder(
  payload: CreateOrderRequest,
  idempotencyKey: string
): Promise<{ order: OrderDTO; idempotentReplay: boolean }> {
  return apiRequest<{ order: OrderDTO; idempotentReplay: boolean }>("/orders", {
    method: "POST",
    body: payload,
    headers: { "Idempotency-Key": idempotencyKey },
  });
}

export function fetchCustomerOrders(
  signal?: AbortSignal
): Promise<{ orders: OrderDTO[] }> {
  return apiRequest<{ orders: OrderDTO[] }>("/orders", {
    method: "GET",
    signal,
  });
}

export function getOrderByReference(
  orderReference: string,
  signal?: AbortSignal
): Promise<{ order: OrderDTO }> {
  return apiRequest<{ order: OrderDTO }>(
    `/orders/${encodeURIComponent(orderReference)}`,
    { method: "GET", signal }
  );
}

export function initiatePayment(
  orderReference: string,
  idempotencyKey: string
): Promise<PaymentInitiationResponse> {
  return apiRequest<PaymentInitiationResponse>("/payments/initiate", {
    method: "POST",
    body: { orderReference },
    headers: { "Idempotency-Key": idempotencyKey },
  });
}

export function getPaymentStatus(
  paymentReference: string
): Promise<PaymentStatusResponse> {
  return apiRequest<PaymentStatusResponse>(
    `/payments/${encodeURIComponent(paymentReference)}/status`,
    { method: "GET" }
  );
}

// ---------------------------------------------------------------------------
// Public Inquiries & Newsletter Contracts (Phase 10D)
// ---------------------------------------------------------------------------

export interface CreateInquiryRequest {
  name: string;
  email: string;
  phone?: string;
  subject: string;
  category?: string;
  message: string;
}

export interface InquiryReceiptDTO {
  reference: string;
  status: "new" | "in_progress" | "resolved" | "closed";
  submittedAt: string;
}

export interface SubscribeNewsletterRequest {
  email: string;
  source?: string;
}

export interface NewsletterSubscriptionDTO {
  status: "subscribed" | "unsubscribed";
  subscribedAt: string;
}

export function submitPublicInquiry(
  payload: CreateInquiryRequest
): Promise<InquiryReceiptDTO> {
  return apiRequest<InquiryReceiptDTO>("/inquiries", {
    method: "POST",
    body: payload,
  });
}

export function subscribeNewsletter(
  payload: SubscribeNewsletterRequest
): Promise<NewsletterSubscriptionDTO> {
  return apiRequest<NewsletterSubscriptionDTO>("/newsletter/subscribe", {
    method: "POST",
    body: payload,
  });
}
