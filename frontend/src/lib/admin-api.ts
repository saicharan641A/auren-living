import {
  ApiClientError,
  apiRequest,
  ensureCsrfToken,
  getApiBaseUrl,
  type DeliveryTier,
  type PaymentMethod,
} from "./api";

// ---------------------------------------------------------------------------
// Shared Admin / Auth Types (Matches Backend Phases 3, 6, 8A, 8G)
// ---------------------------------------------------------------------------

export type UserRole = "customer" | "trade" | "admin";

export type OrderStatus =
  | "awaiting_payment"
  | "placed"
  | "confirmed"
  | "processing"
  | "shipped"
  | "delivered"
  | "cancelled"
  | "expired"
  | "manual_review";

export type PaymentStatus =
  | "awaiting_initiation"
  | "cod_pending"
  | "paid"
  | "failed"
  | "expired"
  | "paid_after_expiry";

export interface PublicUserDTO {
  id: string;
  firstName: string;
  lastName: string;
  email: string;
  phone?: string;
  studioName?: string;
  role: UserRole;
}

export interface AdminLoginRequest {
  email: string;
  password: string;
}

export interface AdminLoginResponse {
  user: PublicUserDTO;
}

export interface AdminLogoutRequest {
  allDevices?: boolean;
}

export interface AdminMeResponse {
  admin: PublicUserDTO;
}

export interface AdminRefreshResponse {
  refreshed: boolean;
}

// ---------------------------------------------------------------------------
// Dashboard Analytics Contracts (Matches Backend Phase 8G)
// ---------------------------------------------------------------------------

export interface DashboardRecentOrderSummary {
  id: string;
  orderReference: string;
  orderStatus: OrderStatus;
  paymentStatus: PaymentStatus;
  paymentMethod: PaymentMethod;
  currency: "INR";
  totalPaise: number;
  customerName: string;
  customerEmail: string;
  createdAt: string;
}

export interface DashboardRecentCustomerSummary {
  id: string;
  firstName: string;
  lastName: string;
  email: string;
  studioName?: string;
  role: UserRole;
  isActive: boolean;
  createdAt: string;
}

export interface DashboardOverviewQuery {
  lowStockThreshold?: number;
  recentLimit?: number;
}

export interface DashboardOverviewResponse {
  customers: {
    total: number;
    active: number;
    inactive: number;
    customerCount: number;
    tradeCount: number;
  };
  orders: {
    total: number;
    byOrderStatus: Record<OrderStatus, number>;
    byPaymentStatus: Record<PaymentStatus, number>;
  };
  catalog: {
    publishedProducts: number;
    lowStockVariants: number;
    outOfStockVariants: number;
    lowStockThreshold: number;
  };
  recentOrders: DashboardRecentOrderSummary[];
  recentCustomers: DashboardRecentCustomerSummary[];
}

export type RevenueGroupBy = "day" | "week" | "month";

export interface DashboardRevenueQuery {
  fromDate?: string;
  toDate?: string;
  groupBy?: RevenueGroupBy;
}

export interface DashboardRevenueSeriesPoint {
  period: string;
  paidOrderCount: number;
  grossPaidOrderValuePaise: number;
}

export interface DashboardRevenueResponse {
  measure: "gross_paid_order_value";
  currency: "INR";
  groupBy: RevenueGroupBy;
  summary: {
    paidOrderCount: number;
    grossPaidOrderValuePaise: number;
    merchandiseSubtotalPaise: number;
    shippingFeePaise: number;
    taxPaise: number;
  };
  series: DashboardRevenueSeriesPoint[];
}

export interface DashboardOrdersQuery {
  fromDate?: string;
  toDate?: string;
  orderStatus?: OrderStatus;
  paymentStatus?: PaymentStatus;
  recentLimit?: number;
}

export interface DashboardOrdersResponse {
  totalOrders: number;
  byOrderStatus: Record<OrderStatus, number>;
  byPaymentStatus: Record<PaymentStatus, number>;
  paidVsUnpaid: {
    paid: number;
    unpaid: number;
  };
  byPaymentMethod: {
    online: number;
    cod: number;
    breakdown: Record<PaymentMethod, number>;
  };
  eligiblePaidOrderCount: number;
  averageOrderValuePaise: number;
  recentOrders: DashboardRecentOrderSummary[];
}

export interface DashboardInventoryQuery {
  lowStockThreshold?: number;
  lowStockLimit?: number;
}

export interface DashboardLowStockProductItem {
  productId: string;
  productName: string;
  productSlug: string;
  isPublished: boolean;
  variantId: string;
  sku: string;
  variantName: string;
  stockQuantity: number;
  isVariantActive: boolean;
}

export interface DashboardInventoryResponse {
  publishedProductCount: number;
  activeVariantCount: number;
  totalAvailableStockUnits: number;
  lowStockThreshold: number;
  lowStockVariantCount: number;
  outOfStockVariantCount: number;
  lowStockProducts: DashboardLowStockProductItem[];
}

export interface DashboardCustomersQuery {
  fromDate?: string;
  toDate?: string;
  recentLimit?: number;
}

export interface DashboardCustomersResponse {
  totalCustomers: number;
  activeCustomers: number;
  inactiveCustomers: number;
  byClassification: {
    customer: number;
    trade: number;
  };
  newRegistrationsInRange: number;
  recentRegistrations: DashboardRecentCustomerSummary[];
}

// ---------------------------------------------------------------------------
// Admin Orders Contracts (Matches Backend Phase 8D)
// ---------------------------------------------------------------------------

export interface AdminOrderItemDTO {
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
}

export interface AdminOrderDTO {
  id: string;
  orderReference: string;
  orderStatus: OrderStatus;
  paymentStatus: PaymentStatus;
  paymentMethod: PaymentMethod;
  currency: "INR";
  merchandiseSubtotalPaise: number;
  savingsPaise: number;
  shippingFeePaise: number;
  taxPaise: number;
  gstRateBps: number;
  isTaxInclusive: boolean;
  totalPaise: number;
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
  items: AdminOrderItemDTO[];
  reservationExpiresAt: string | null;
  inventoryReleased: boolean;
  createdAt: string;
}

export interface AdminPaginationMeta {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
}

export interface AdminListOrdersQuery {
  orderStatus?: OrderStatus;
  paymentStatus?: PaymentStatus;
  orderReference?: string;
  customerEmail?: string;
  fromDate?: string;
  toDate?: string;
  sortBy?: "createdAt" | "totalPaise";
  sortOrder?: "asc" | "desc";
  page?: number;
  limit?: number;
}

export interface AdminListOrdersResponse {
  items: AdminOrderDTO[];
  pagination: AdminPaginationMeta;
}

export interface AdminOrderPaymentSummaryDTO {
  paymentReference: string;
  provider: "cashfree";
  status: string;
  amountPaise: number;
  currency: "INR";
  verifiedMethod?: string;
  paidAt: string | null;
}

export interface AdminOrderDetailResponse {
  order: AdminOrderDTO;
  payments: AdminOrderPaymentSummaryDTO[];
}

export type AdminOrderActivityType = "status_changed" | "shipment_updated";

export interface AdminOrderActivityDTO {
  id: string;
  orderReference: string;
  activityType: AdminOrderActivityType;
  previousValue: Record<string, unknown>;
  newValue: Record<string, unknown>;
  reason: string;
  note?: string;
  adminUserId: string;
  createdAt: string;
}

export interface AdminOrderActivityResponse {
  activities: AdminOrderActivityDTO[];
}

export type AdminFulfilmentTargetStatus =
  | "confirmed"
  | "processing"
  | "shipped"
  | "delivered";

export interface AdminUpdateOrderStatusRequest {
  orderStatus: AdminFulfilmentTargetStatus;
  expectedCurrentStatus?: OrderStatus;
  reason: string;
  note?: string;
}

export interface AdminUpdateOrderShipmentRequest {
  carrier: string;
  trackingNumber: string;
  trackingUrl?: string;
  estimatedDelivery?: string;
  notes?: string;
  reason?: string;
}

export interface AdminOrderMutationResponse {
  order: AdminOrderDTO;
}

// ---------------------------------------------------------------------------
// Admin Catalog Contracts (Matches Backend Phase 8B)
// ---------------------------------------------------------------------------

export interface AdminCategoryChildDTO {
  name: string;
  slug: string;
  description?: string;
}

export interface AdminCategoryDTO {
  id: string;
  name: string;
  slug: string;
  description: string;
  image: string;
  displayOrder: number;
  isFeatured: boolean;
  isActive: boolean;
  children: AdminCategoryChildDTO[];
  itemCount: number;
  createdAt: string;
  updatedAt: string;
}

export interface AdminListCategoriesQuery {
  q?: string;
  isActive?: boolean;
  page?: number;
  limit?: number;
}

export interface AdminListCategoriesResponse {
  items: AdminCategoryDTO[];
  pagination: AdminPaginationMeta;
}

export interface AdminCreateCategoryRequest {
  name: string;
  slug: string;
  description?: string;
  image: string;
  displayOrder?: number;
  isFeatured?: boolean;
  isActive?: boolean;
  children?: AdminCategoryChildDTO[];
}

export interface AdminUpdateCategoryRequest {
  name?: string;
  slug?: string;
  description?: string;
  image?: string;
  displayOrder?: number;
  isFeatured?: boolean;
  isActive?: boolean;
  children?: AdminCategoryChildDTO[];
}

export interface AdminCategoryMutationResponse {
  category: AdminCategoryDTO;
}

// ---------------------------------------------------------------------------
// Admin Inventory Contracts (Matches Backend Phase 8C)
// ---------------------------------------------------------------------------

export type InventoryStockStatus = "in_stock" | "low_stock" | "out_of_stock";
export type InventoryAdjustmentType = "add" | "remove" | "set";

export interface AdminInventoryVariantItemDTO {
  productId: string;
  productName: string;
  productSlug: string;
  categoryName: string;
  isPublished: boolean;
  isProductActive: boolean;
  variantId: string;
  sku: string;
  variantName: string;
  hex: string;
  stockQuantity: number;
  isVariantActive: boolean;
  stockStatus: InventoryStockStatus;
}

export interface AdminInventoryListQuery {
  q?: string;
  category?: string;
  stockStatus?: "all" | InventoryStockStatus;
  lowStockThreshold?: number;
  page?: number;
  limit?: number;
}

export interface AdminInventoryListResponse {
  items: AdminInventoryVariantItemDTO[];
  pagination: AdminPaginationMeta;
}

export interface AdminInventoryAdjustmentDTO {
  id: string;
  productId: string;
  variantId: string;
  sku: string;
  adjustmentType: InventoryAdjustmentType;
  quantityBefore: number;
  adjustmentQuantity: number;
  quantityAfter: number;
  reason: string;
  reference?: string;
  note?: string;
  adminUserId: string;
  createdAt: string;
}

export interface AdminProductInventoryDetailResponse {
  product: {
    id: string;
    name: string;
    slug: string;
    isPublished: boolean;
    isActive: boolean;
    variants: Array<{
      variantId: string;
      sku: string;
      name: string;
      hex: string;
      stockQuantity: number;
      isActive: boolean;
    }>;
  };
  adjustments: AdminInventoryAdjustmentDTO[];
}

export interface AdminInventoryAdjustmentRequest {
  productId: string;
  variantId: string;
  adjustmentType: InventoryAdjustmentType;
  quantity: number;
  expectedQuantityBefore?: number;
  reason: string;
  reference?: string;
  note?: string;
}

export interface AdminInventoryAdjustmentResponse {
  variant: {
    productId: string;
    variantId: string;
    sku: string;
    stockQuantity: number;
  };
  adjustment: AdminInventoryAdjustmentDTO;
}

// ---------------------------------------------------------------------------
// Admin Customer Contracts (Matches Backend Phase 8F)
// ---------------------------------------------------------------------------

export type CustomerClassification = "customer" | "trade";

export interface AdminCustomerDTO {
  id: string;
  firstName: string;
  lastName: string;
  email: string;
  phone?: string;
  studioName?: string;
  role: CustomerClassification;
  isActive: boolean;
  version: number;
  orderCount: number;
  createdAt: string;
  updatedAt: string;
}

export interface AdminListCustomersQuery {
  page?: number;
  limit?: number;
  search?: string;
  status?: "active" | "inactive";
  role?: CustomerClassification;
  fromDate?: string;
  toDate?: string;
  sortBy?: "createdAt" | "updatedAt" | "firstName" | "lastName" | "email";
  sortOrder?: "asc" | "desc";
}

export interface AdminListCustomersResponse {
  items: AdminCustomerDTO[];
  pagination: AdminPaginationMeta;
}

export interface AdminCustomerDetailResponse {
  customer: AdminCustomerDTO;
}

export interface AdminCustomerOrderSummaryDTO {
  id: string;
  orderReference: string;
  orderStatus: OrderStatus;
  paymentStatus: PaymentStatus;
  paymentMethod: PaymentMethod;
  currency: "INR";
  merchandiseSubtotalPaise: number;
  shippingFeePaise: number;
  taxPaise: number;
  totalPaise: number;
  itemCount: number;
  createdAt: string;
  updatedAt: string;
}

export interface AdminCustomerOrdersResponse {
  items: AdminCustomerOrderSummaryDTO[];
  pagination: AdminPaginationMeta;
}

export interface AdminUpdateCustomerStatusRequest {
  isActive: boolean;
  expectedVersion?: number;
  reason: string;
  note?: string;
}

export interface AdminUpdateCustomerTypeRequest {
  role: CustomerClassification;
  expectedVersion?: number;
  reason: string;
  note?: string;
}

// ---------------------------------------------------------------------------
// Admin Store Configuration Contracts (Matches Backend Phase 8E)
// ---------------------------------------------------------------------------

export interface AdminShippingTierConfigDTO {
  isEnabled: boolean;
  feePaise: number | null;
  complimentaryThresholdPaise: number | null;
  label: string;
}

export interface AdminStoreConfigDTO {
  currency: "INR";
  locale: "en-IN";
  version: number;
  isPricingApproved: boolean;
  tax: {
    isApproved: boolean;
    gstRateBps: number | null;
    hsnDefault: string | null;
    isTaxInclusive: boolean;
  };
  shipping: {
    isApproved: boolean;
    tiers: Record<DeliveryTier, AdminShippingTierConfigDTO>;
  };
  reservation: {
    isApproved: boolean;
    durationMinutes: number | null;
  };
  delayedPayment: {
    autoRefundOnLateCapture: boolean;
    gracePeriodMinutes: number | null;
  };
  cod: {
    isApproved: boolean;
    isEnabled: boolean;
    maxOrderTotalPaise: number | null;
  };
  paymentGateway: {
    provider: "cashfree";
    environment: "sandbox";
    livePaymentsEnabled: false;
  };
}

export interface AdminStoreConfigResponse {
  config: AdminStoreConfigDTO;
}

export interface AdminShippingTierPatch {
  isEnabled?: boolean;
  feePaise?: number | null;
  complimentaryThresholdPaise?: number | null;
  label?: string;
}

export interface AdminUpdateStoreConfigRequest {
  isPricingApproved?: boolean;
  tax?: {
    isApproved?: boolean;
    gstRateBps?: number | null;
    hsnDefault?: string | null;
    isTaxInclusive?: boolean;
  };
  shipping?: {
    isApproved?: boolean;
    tiers?: Partial<Record<DeliveryTier, AdminShippingTierPatch>>;
  };
  reservation?: {
    isApproved?: boolean;
    durationMinutes?: number | null;
  };
  delayedPayment?: {
    autoRefundOnLateCapture?: boolean;
    gracePeriodMinutes?: number | null;
  };
  cod?: {
    isApproved?: boolean;
    isEnabled?: boolean;
    maxOrderTotalPaise?: number | null;
  };
  expectedVersion?: number;
  reason: string;
  note?: string;
}

export interface AdminStoreConfigAuditDTO {
  id: string;
  configKey: string;
  changedFields: string[];
  previousValue: Record<string, unknown>;
  newValue: Record<string, unknown>;
  reason: string;
  note?: string;
  adminUserId: string;
  createdAt: string;
}

export interface AdminStoreConfigHistoryResponse {
  items: AdminStoreConfigAuditDTO[];
  pagination: AdminPaginationMeta;
}

export interface AdminProductVariantDTO {
  variantId: string;
  sku: string;
  name: string;
  colorName?: string;
  hex: string;
  image?: string;
  pricePaise: number | null;
  originalPricePaise: number | null;
  isPriceApproved: boolean;
  stockQuantity: number;
  isActive: boolean;
}

export interface AdminProductSeoDTO {
  metaTitle?: string;
  metaDescription?: string;
  ogImage?: string;
}

export interface AdminProductDTO {
  id: string;
  name: string;
  slug: string;
  subtitle: string;
  description: string;
  category: {
    id: string;
    name: string;
    slug: string;
  } | null;
  subCategorySlug?: string;
  images: string[];
  materials: string[];
  dimensions: string;
  weight?: string;
  specs: Record<string, string>;
  seo?: AdminProductSeoDTO;
  careInstructions: string;
  origin: string;
  leadTime: string;
  rating: number;
  reviewCount: number;
  isNewArrival: boolean;
  isBestseller: boolean;
  isPublished: boolean;
  isActive: boolean;
  variants: AdminProductVariantDTO[];
  createdAt: string;
  updatedAt: string;
}

export interface AdminListProductsQuery {
  q?: string;
  category?: string;
  isPublished?: boolean;
  isActive?: boolean;
  page?: number;
  limit?: number;
}

export interface AdminListProductsResponse {
  items: AdminProductDTO[];
  pagination: AdminPaginationMeta;
}

export interface AdminProductDetailResponse {
  product: AdminProductDTO;
}

export interface AdminProductVariantInput {
  variantId: string;
  sku: string;
  name: string;
  colorName?: string;
  hex: string;
  image?: string;
  pricePaise: number | null;
  originalPricePaise: number | null;
  isPriceApproved: boolean;
  stockQuantity: number;
  isActive: boolean;
}

export interface AdminCreateProductRequest {
  name: string;
  slug: string;
  subtitle?: string;
  description: string;
  category: string;
  subCategorySlug?: string;
  images: string[];
  materials?: string[];
  dimensions?: string;
  weight?: string;
  specs?: Record<string, string>;
  seo?: AdminProductSeoDTO;
  careInstructions?: string;
  origin?: string;
  leadTime?: string;
  isNewArrival?: boolean;
  isBestseller?: boolean;
  isPublished?: boolean;
  isActive?: boolean;
  variants: AdminProductVariantInput[];
}

export interface AdminUpdateProductInfoRequest {
  name?: string;
  slug?: string;
  subtitle?: string;
  description?: string;
  category?: string;
  subCategorySlug?: string;
  images?: string[];
  materials?: string[];
  dimensions?: string;
  weight?: string;
  specs?: Record<string, string>;
  seo?: AdminProductSeoDTO;
  careInstructions?: string;
  origin?: string;
  leadTime?: string;
  isNewArrival?: boolean;
  isBestseller?: boolean;
  isPublished?: boolean;
  isActive?: boolean;
  variants?: AdminProductVariantInput[];
}

export interface AdminUpdateProductStatusRequest {
  isPublished?: boolean;
  isActive?: boolean;
}

export interface AdminProductImageUploadResponse {
  url: string;
  storage: "cloudinary" | "local";
}

// ---------------------------------------------------------------------------
// Helpers & Admin API Functions
// ---------------------------------------------------------------------------

function buildQueryString(params?: Record<string, string | number | undefined>): string {
  if (!params) return "";
  const searchParams = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (value !== undefined && value !== "") {
      searchParams.set(key, String(value));
    }
  }
  const qs = searchParams.toString();
  return qs ? `?${qs}` : "";
}

export async function getAdminMe(signal?: AbortSignal): Promise<AdminMeResponse> {
  return apiRequest<AdminMeResponse>("/admin/me", {
    method: "GET",
    signal,
  });
}

export async function adminLogin(
  payload: AdminLoginRequest,
  signal?: AbortSignal
): Promise<AdminLoginResponse> {
  return apiRequest<AdminLoginResponse>("/auth/login", {
    method: "POST",
    body: payload,
    signal,
  });
}

export async function adminLogout(
  payload?: AdminLogoutRequest,
  signal?: AbortSignal
): Promise<void> {
  await apiRequest<undefined>("/auth/logout", {
    method: "POST",
    body: payload ?? {},
    signal,
  });
}

export async function refreshAdminSession(
  signal?: AbortSignal
): Promise<AdminRefreshResponse> {
  return apiRequest<AdminRefreshResponse>("/auth/refresh", {
    method: "POST",
    signal,
  });
}

export async function getAdminDashboardOverview(
  query?: DashboardOverviewQuery,
  signal?: AbortSignal
): Promise<DashboardOverviewResponse> {
  const qs = buildQueryString({
    lowStockThreshold: query?.lowStockThreshold,
    recentLimit: query?.recentLimit,
  });
  return apiRequest<DashboardOverviewResponse>(`/admin/dashboard/overview${qs}`, {
    method: "GET",
    signal,
  });
}

export async function getAdminDashboardRevenue(
  query?: DashboardRevenueQuery,
  signal?: AbortSignal
): Promise<DashboardRevenueResponse> {
  const qs = buildQueryString({
    fromDate: query?.fromDate,
    toDate: query?.toDate,
    groupBy: query?.groupBy,
  });
  return apiRequest<DashboardRevenueResponse>(`/admin/dashboard/revenue${qs}`, {
    method: "GET",
    signal,
  });
}

export async function getAdminDashboardOrders(
  query?: DashboardOrdersQuery,
  signal?: AbortSignal
): Promise<DashboardOrdersResponse> {
  const qs = buildQueryString({
    fromDate: query?.fromDate,
    toDate: query?.toDate,
    orderStatus: query?.orderStatus,
    paymentStatus: query?.paymentStatus,
    recentLimit: query?.recentLimit,
  });
  return apiRequest<DashboardOrdersResponse>(`/admin/dashboard/orders${qs}`, {
    method: "GET",
    signal,
  });
}

export async function getAdminDashboardInventory(
  query?: DashboardInventoryQuery,
  signal?: AbortSignal
): Promise<DashboardInventoryResponse> {
  const qs = buildQueryString({
    lowStockThreshold: query?.lowStockThreshold,
    lowStockLimit: query?.lowStockLimit,
  });
  return apiRequest<DashboardInventoryResponse>(`/admin/dashboard/inventory${qs}`, {
    method: "GET",
    signal,
  });
}

export async function getAdminDashboardCustomers(
  query?: DashboardCustomersQuery,
  signal?: AbortSignal
): Promise<DashboardCustomersResponse> {
  const qs = buildQueryString({
    fromDate: query?.fromDate,
    toDate: query?.toDate,
    recentLimit: query?.recentLimit,
  });
  return apiRequest<DashboardCustomersResponse>(`/admin/dashboard/customers${qs}`, {
    method: "GET",
    signal,
  });
}

export type DashboardExportKind = "sales" | "customers" | "inventory" | "complete";

export interface DashboardExportQuery {
  fromDate?: string;
  toDate?: string;
  lowStockThreshold?: number;
  includeNonPaid?: boolean;
}

export async function downloadAdminDashboardExport(
  kind: DashboardExportKind,
  query?: DashboardExportQuery
): Promise<{ filename: string }> {
  const qs = buildQueryString({
    fromDate: kind === "inventory" ? undefined : query?.fromDate,
    toDate: kind === "inventory" ? undefined : query?.toDate,
    lowStockThreshold:
      kind === "inventory" || kind === "complete"
        ? query?.lowStockThreshold
        : undefined,
    includeNonPaid:
      (kind === "sales" || kind === "complete") && query?.includeNonPaid
        ? "true"
        : undefined,
  });

  const url = `${getApiBaseUrl()}/admin/dashboard/export/${kind}${qs}`;
  const res = await fetch(url, {
    method: "GET",
    credentials: "include",
  });

  if (!res.ok) {
    let message = "Unable to export analytics report right now.";
    let code = "EXPORT_FAILED";
    try {
      const json = (await res.json()) as {
        message?: string;
        error?: { code?: string; message?: string };
      };
      message = json.error?.message || json.message || message;
      code = json.error?.code || code;
    } catch {
      // Non-JSON error response
    }
    throw new ApiClientError(res.status, code, message);
  }

  const disposition = res.headers.get("content-disposition") || "";
  const match = /filename="?([^";\n]+)"?/i.exec(disposition);
  const ext = kind === "complete" ? "xlsx" : "csv";
  const filename = match?.[1] || `auren-${kind}-analytics.${ext}`;

  const blob = await res.blob();
  const objectUrl = window.URL.createObjectURL(blob);
  try {
    const anchor = document.createElement("a");
    anchor.href = objectUrl;
    anchor.download = filename;
    document.body.appendChild(anchor);
    anchor.click();
    anchor.remove();
  } finally {
    window.URL.revokeObjectURL(objectUrl);
  }

  return { filename };
}

export async function getAdminOrders(
  query?: AdminListOrdersQuery,
  signal?: AbortSignal
): Promise<AdminListOrdersResponse> {
  const qs = buildQueryString({
    orderStatus: query?.orderStatus,
    paymentStatus: query?.paymentStatus,
    orderReference: query?.orderReference,
    customerEmail: query?.customerEmail,
    fromDate: query?.fromDate,
    toDate: query?.toDate,
    sortBy: query?.sortBy,
    sortOrder: query?.sortOrder,
    page: query?.page,
    limit: query?.limit,
  });
  return apiRequest<AdminListOrdersResponse>(`/admin/orders${qs}`, {
    method: "GET",
    signal,
  });
}

export async function getAdminOrderDetail(
  orderReference: string,
  signal?: AbortSignal
): Promise<AdminOrderDetailResponse> {
  return apiRequest<AdminOrderDetailResponse>(
    `/admin/orders/${encodeURIComponent(orderReference)}`,
    {
      method: "GET",
      signal,
    }
  );
}

export async function getAdminOrderActivity(
  orderReference: string,
  signal?: AbortSignal
): Promise<AdminOrderActivityResponse> {
  return apiRequest<AdminOrderActivityResponse>(
    `/admin/orders/${encodeURIComponent(orderReference)}/activity`,
    {
      method: "GET",
      signal,
    }
  );
}

export async function updateAdminOrderStatus(
  orderReference: string,
  payload: AdminUpdateOrderStatusRequest
): Promise<AdminOrderMutationResponse> {
  return apiRequest<AdminOrderMutationResponse>(
    `/admin/orders/${encodeURIComponent(orderReference)}/status`,
    {
      method: "PATCH",
      body: payload,
    }
  );
}

export async function updateAdminOrderShipment(
  orderReference: string,
  payload: AdminUpdateOrderShipmentRequest
): Promise<AdminOrderMutationResponse> {
  return apiRequest<AdminOrderMutationResponse>(
    `/admin/orders/${encodeURIComponent(orderReference)}/shipment`,
    {
      method: "PATCH",
      body: payload,
    }
  );
}

export async function getAdminCategories(
  query?: AdminListCategoriesQuery,
  signal?: AbortSignal
): Promise<AdminListCategoriesResponse> {
  const qs = buildQueryString({
    q: query?.q,
    isActive:
      query?.isActive !== undefined ? String(query.isActive) : undefined,
    page: query?.page,
    limit: query?.limit,
  });
  return apiRequest<AdminListCategoriesResponse>(`/admin/categories${qs}`, {
    method: "GET",
    signal,
  });
}

export async function createAdminCategory(
  payload: AdminCreateCategoryRequest
): Promise<AdminCategoryMutationResponse> {
  return apiRequest<AdminCategoryMutationResponse>("/admin/categories", {
    method: "POST",
    body: payload,
  });
}

export async function updateAdminCategory(
  categoryId: string,
  payload: AdminUpdateCategoryRequest
): Promise<AdminCategoryMutationResponse> {
  return apiRequest<AdminCategoryMutationResponse>(
    `/admin/categories/${encodeURIComponent(categoryId)}`,
    {
      method: "PATCH",
      body: payload,
    }
  );
}

export async function updateAdminCategoryStatus(
  categoryId: string,
  isActive: boolean
): Promise<AdminCategoryMutationResponse> {
  return apiRequest<AdminCategoryMutationResponse>(
    `/admin/categories/${encodeURIComponent(categoryId)}/status`,
    {
      method: "PATCH",
      body: { isActive },
    }
  );
}

export async function deleteAdminCategory(categoryId: string): Promise<void> {
  await apiRequest<undefined>(
    `/admin/categories/${encodeURIComponent(categoryId)}`,
    {
      method: "DELETE",
    }
  );
}

export async function getAdminInventory(
  query?: AdminInventoryListQuery,
  signal?: AbortSignal
): Promise<AdminInventoryListResponse> {
  const qs = buildQueryString({
    q: query?.q,
    category: query?.category,
    stockStatus: query?.stockStatus,
    lowStockThreshold: query?.lowStockThreshold,
    page: query?.page,
    limit: query?.limit,
  });
  return apiRequest<AdminInventoryListResponse>(`/admin/inventory${qs}`, {
    method: "GET",
    signal,
  });
}

export async function getAdminProductInventory(
  productId: string,
  signal?: AbortSignal
): Promise<AdminProductInventoryDetailResponse> {
  return apiRequest<AdminProductInventoryDetailResponse>(
    `/admin/inventory/${encodeURIComponent(productId)}`,
    {
      method: "GET",
      signal,
    }
  );
}

export async function adjustAdminInventory(
  payload: AdminInventoryAdjustmentRequest
): Promise<AdminInventoryAdjustmentResponse> {
  return apiRequest<AdminInventoryAdjustmentResponse>("/admin/inventory/adjustments", {
    method: "POST",
    body: payload,
  });
}

export async function getAdminCustomers(
  query?: AdminListCustomersQuery,
  signal?: AbortSignal
): Promise<AdminListCustomersResponse> {
  const qs = buildQueryString({
    page: query?.page,
    limit: query?.limit,
    search: query?.search,
    status: query?.status,
    role: query?.role,
    fromDate: query?.fromDate,
    toDate: query?.toDate,
    sortBy: query?.sortBy,
    sortOrder: query?.sortOrder,
  });
  return apiRequest<AdminListCustomersResponse>(`/admin/customers${qs}`, {
    method: "GET",
    signal,
  });
}

export async function getAdminCustomer(
  userId: string,
  signal?: AbortSignal
): Promise<AdminCustomerDetailResponse> {
  return apiRequest<AdminCustomerDetailResponse>(
    `/admin/customers/${encodeURIComponent(userId)}`,
    {
      method: "GET",
      signal,
    }
  );
}

export async function getAdminCustomerOrders(
  userId: string,
  query?: { page?: number; limit?: number },
  signal?: AbortSignal
): Promise<AdminCustomerOrdersResponse> {
  const qs = buildQueryString({
    page: query?.page,
    limit: query?.limit,
  });
  return apiRequest<AdminCustomerOrdersResponse>(
    `/admin/customers/${encodeURIComponent(userId)}/orders${qs}`,
    {
      method: "GET",
      signal,
    }
  );
}

export async function updateAdminCustomerStatus(
  userId: string,
  payload: AdminUpdateCustomerStatusRequest
): Promise<AdminCustomerDetailResponse> {
  return apiRequest<AdminCustomerDetailResponse>(
    `/admin/customers/${encodeURIComponent(userId)}/status`,
    {
      method: "PATCH",
      body: payload,
    }
  );
}

export async function updateAdminCustomerType(
  userId: string,
  payload: AdminUpdateCustomerTypeRequest
): Promise<AdminCustomerDetailResponse> {
  return apiRequest<AdminCustomerDetailResponse>(
    `/admin/customers/${encodeURIComponent(userId)}/type`,
    {
      method: "PATCH",
      body: payload,
    }
  );
}

export async function getAdminStoreConfig(
  signal?: AbortSignal
): Promise<AdminStoreConfigResponse> {
  return apiRequest<AdminStoreConfigResponse>("/admin/store-config", {
    method: "GET",
    signal,
  });
}

export async function updateAdminStoreConfig(
  payload: AdminUpdateStoreConfigRequest
): Promise<AdminStoreConfigResponse> {
  return apiRequest<AdminStoreConfigResponse>("/admin/store-config", {
    method: "PATCH",
    body: payload,
  });
}

export async function getAdminStoreConfigHistory(
  query?: { page?: number; limit?: number },
  signal?: AbortSignal
): Promise<AdminStoreConfigHistoryResponse> {
  const qs = buildQueryString({
    page: query?.page,
    limit: query?.limit,
  });
  return apiRequest<AdminStoreConfigHistoryResponse>(
    `/admin/store-config/history${qs}`,
    {
      method: "GET",
      signal,
    }
  );
}

export async function getAdminProducts(
  query?: AdminListProductsQuery,
  signal?: AbortSignal
): Promise<AdminListProductsResponse> {
  const qs = buildQueryString({
    q: query?.q,
    category: query?.category,
    isPublished:
      query?.isPublished !== undefined ? String(query.isPublished) : undefined,
    isActive:
      query?.isActive !== undefined ? String(query.isActive) : undefined,
    page: query?.page,
    limit: query?.limit,
  });
  return apiRequest<AdminListProductsResponse>(`/admin/products${qs}`, {
    method: "GET",
    signal,
  });
}

export async function getAdminProduct(
  productId: string,
  signal?: AbortSignal
): Promise<AdminProductDetailResponse> {
  return apiRequest<AdminProductDetailResponse>(
    `/admin/products/${encodeURIComponent(productId)}`,
    {
      method: "GET",
      signal,
    }
  );
}

export async function createAdminProduct(
  payload: AdminCreateProductRequest
): Promise<AdminProductDetailResponse> {
  return apiRequest<AdminProductDetailResponse>("/admin/products", {
    method: "POST",
    body: payload,
  });
}

export async function updateAdminProduct(
  productId: string,
  payload: AdminUpdateProductInfoRequest
): Promise<AdminProductDetailResponse> {
  return apiRequest<AdminProductDetailResponse>(
    `/admin/products/${encodeURIComponent(productId)}`,
    {
      method: "PATCH",
      body: payload,
    }
  );
}

export async function updateAdminProductStatus(
  productId: string,
  payload: AdminUpdateProductStatusRequest
): Promise<AdminProductDetailResponse> {
  return apiRequest<AdminProductDetailResponse>(
    `/admin/products/${encodeURIComponent(productId)}/status`,
    {
      method: "PATCH",
      body: payload,
    }
  );
}

export async function duplicateAdminProduct(
  productId: string
): Promise<AdminProductDetailResponse> {
  return apiRequest<AdminProductDetailResponse>(
    `/admin/products/${encodeURIComponent(productId)}/duplicate`,
    {
      method: "POST",
    }
  );
}

export async function uploadAdminProductImage(
  file: File
): Promise<AdminProductImageUploadResponse> {
  const allowedTypes = ["image/jpeg", "image/png", "image/webp"];
  if (!allowedTypes.includes(file.type)) {
    throw new ApiClientError(
      400,
      "UNSUPPORTED_MEDIA_TYPE",
      "Only JPEG, PNG, and WebP images are supported."
    );
  }
  if (file.size > 5 * 1024 * 1024) {
    throw new ApiClientError(
      400,
      "FILE_TOO_LARGE",
      "Image size must be 5 MB or smaller."
    );
  }

  const csrfToken = await ensureCsrfToken();
  const res = await fetch(`${getApiBaseUrl()}/admin/products/upload-image`, {
    method: "POST",
    credentials: "include",
    headers: {
      "Content-Type": file.type,
      "X-CSRF-Token": csrfToken,
    },
    body: file,
  });

  const payload = (await res.json().catch(() => null)) as
    | { success: true; data: AdminProductImageUploadResponse }
    | { success: false; error?: { code?: string; message?: string } }
    | null;

  if (!res.ok || !payload || !("success" in payload) || !payload.success) {
    const errObj =
      payload && "error" in payload ? payload.error : undefined;
    throw new ApiClientError(
      res.status,
      errObj?.code || "IMAGE_UPLOAD_FAILED",
      errObj?.message || `Failed to upload image (status ${res.status}).`
    );
  }

  return payload.data;
}

// ---------------------------------------------------------------------------
// Bulk Product CSV Import Types & API Functions
// ---------------------------------------------------------------------------

export type ImportTargetField =
  | "productName"
  | "slug"
  | "description"
  | "category"
  | "brand"
  | "productStatus"
  | "productImages"
  | "primaryImage"
  | "variantName"
  | "sku"
  | "variantAttributes"
  | "sellingPrice"
  | "originalPrice"
  | "stockQuantity"
  | "productSpecifications"
  | "seoTitle"
  | "seoDescription"
  | "priceApproved";

export type ImportColumnMapping = Partial<Record<ImportTargetField, string>>;

export interface ImportSupportedField {
  header: string;
  field: ImportTargetField;
  required: boolean;
  description: string;
}

export interface ProductImportParseResponse {
  headers: string[];
  totalRows: number;
  sampleRows: Array<{ rowNumber: number; values: Record<string, string> }>;
  suggestedMapping: ImportColumnMapping;
  supportedFields: ImportSupportedField[];
}

export interface ProductImportOptions {
  publishMode: "draft" | "published";
  duplicateSkuPolicy: "skip" | "update" | "stop";
  existingProductPolicy: "keep" | "update";
  priceApproval: boolean;
  continueOnError: boolean;
  imageHandling: "require_valid" | "skip_invalid";
}

export interface ProductImportErrorEntry {
  rowNumber: number;
  sku?: string;
  slug?: string;
  field?: string;
  message: string;
}

export interface ProductImportPreviewResponse {
  summary: {
    totalRows: number;
    productsDetected: number;
    variantsDetected: number;
    validRows: number;
    invalidRows: number;
    createdCount: number;
    updatedCount: number;
    skippedCount: number;
    errorCount: number;
    duplicateSkusInCsv: number;
    duplicateSkusInDb: number;
    missingRequiredFieldsCount: number;
    invalidPricesOrStockCount: number;
    invalidCategoriesCount: number;
    invalidImageUrlsCount: number;
  };
  errors: ProductImportErrorEntry[];
  previewProducts: Array<{
    name: string;
    slug: string;
    categoryName: string;
    action: "create" | "update" | "skip" | "error";
    variantCount: number;
    skus: string[];
    isPublished: boolean;
    firstRowNumber: number;
  }>;
  canConfirm: boolean;
}

export interface ProductImportJobDTO {
  id: string;
  filename: string;
  adminEmail: string;
  status: "completed" | "completed_with_errors" | "failed";
  options: ProductImportOptions;
  summary: {
    totalRows: number;
    productsDetected: number;
    variantsDetected: number;
    validRows: number;
    invalidRows: number;
    createdCount: number;
    updatedCount: number;
    skippedCount: number;
    errorCount: number;
  };
  errors: ProductImportErrorEntry[];
  createdAt: string;
}

export interface ProductImportConfirmResponse {
  job: ProductImportJobDTO;
  idempotentReplay: boolean;
}

export interface ProductImportHistoryResponse {
  items: ProductImportJobDTO[];
  pagination: AdminPaginationMeta;
}

export function getProductImportTemplateUrl(): string {
  return `${getApiBaseUrl()}/admin/products/import/template`;
}

export function getProductImportErrorsCsvUrl(jobId: string): string {
  return `${getApiBaseUrl()}/admin/products/import/${encodeURIComponent(jobId)}/errors.csv`;
}

export async function parseAdminProductCsv(
  csvText: string
): Promise<ProductImportParseResponse> {
  const csrfToken = await ensureCsrfToken();
  const res = await fetch(`${getApiBaseUrl()}/admin/products/import/parse`, {
    method: "POST",
    credentials: "include",
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "X-CSRF-Token": csrfToken,
    },
    body: csvText,
  });

  const payload = (await res.json().catch(() => null)) as
    | { success: true; data: ProductImportParseResponse }
    | { success: false; error?: { code?: string; message?: string } }
    | null;

  if (!res.ok || !payload || !("success" in payload) || !payload.success) {
    const errObj = payload && "error" in payload ? payload.error : undefined;
    throw new ApiClientError(
      res.status,
      errObj?.code || "CSV_PARSE_FAILED",
      errObj?.message || `Failed to parse CSV (status ${res.status}).`
    );
  }
  return payload.data;
}

export async function previewAdminProductImport(payload: {
  csvText: string;
  filename: string;
  mapping: ImportColumnMapping;
  options: ProductImportOptions;
}): Promise<ProductImportPreviewResponse> {
  return apiRequest<ProductImportPreviewResponse>(
    "/admin/products/import/preview",
    {
      method: "POST",
      body: payload,
    }
  );
}

export async function confirmAdminProductImport(payload: {
  csvText: string;
  filename: string;
  mapping: ImportColumnMapping;
  options: ProductImportOptions;
  idempotencyKey: string;
}): Promise<ProductImportConfirmResponse> {
  return apiRequest<ProductImportConfirmResponse>(
    "/admin/products/import/confirm",
    {
      method: "POST",
      body: payload,
    }
  );
}

export async function getAdminProductImportHistory(
  query?: { page?: number; limit?: number },
  signal?: AbortSignal
): Promise<ProductImportHistoryResponse> {
  const qs = buildQueryString({
    page: query?.page,
    limit: query?.limit,
  });
  return apiRequest<ProductImportHistoryResponse>(
    `/admin/products/import/history${qs}`,
    {
      method: "GET",
      signal,
    }
  );
}
