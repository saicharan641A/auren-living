import type mongoose from "mongoose";
import { UserModel } from "../auth/user.model.js";
import {
  ORDER_STATUSES,
  OrderModel,
  PAYMENT_METHODS,
  PAYMENT_STATUSES,
  type OrderStatus,
  type PaymentMethod,
  type PaymentStatus,
} from "../orders/order.model.js";
import { ProductModel } from "../products/product.model.js";
import type {
  DashboardCustomersQuery,
  DashboardInventoryQuery,
  DashboardOrdersQuery,
  DashboardOverviewQuery,
  DashboardRevenueQuery,
} from "./adminDashboard.validator.js";

/**
 * Only orders with confirmed payment ("paid") and non-cancelled/non-expired/non-review
 * fulfilment states are eligible for gross paid revenue and AOV calculations.
 */
export const ELIGIBLE_PAID_ORDER_STATUSES: readonly OrderStatus[] = [
  "placed",
  "confirmed",
  "processing",
  "shipped",
  "delivered",
];

function buildEligiblePaidOrderMatch(extraFilter: Record<string, unknown> = {}) {
  return {
    ...extraFilter,
    paymentStatus: "paid",
    orderStatus: { $in: [...ELIGIBLE_PAID_ORDER_STATUSES] },
  };
}

function buildDateRangeFilter(fromDate?: Date, toDate?: Date): Record<string, Date> | null {
  if (!fromDate && !toDate) return null;
  const range: Record<string, Date> = {};
  if (fromDate) range.$gte = fromDate;
  if (toDate) range.$lte = toDate;
  return range;
}

function initRecord<K extends string>(keys: readonly K[]): Record<K, number> {
  const out = {} as Record<K, number>;
  for (const k of keys) {
    out[k] = 0;
  }
  return out;
}

function mapRecentOrders(
  orders: Array<{
    _id: mongoose.Types.ObjectId;
    orderReference: string;
    orderStatus: OrderStatus;
    paymentStatus: PaymentStatus;
    paymentMethod: PaymentMethod;
    currency: "INR";
    totalPaise: number;
    customer: { firstName: string; lastName: string; email: string };
    createdAt: Date;
  }>
) {
  return orders.map((order) => ({
    id: order._id.toString(),
    orderReference: order.orderReference,
    orderStatus: order.orderStatus,
    paymentStatus: order.paymentStatus,
    paymentMethod: order.paymentMethod,
    currency: order.currency,
    totalPaise: order.totalPaise,
    customerName: `${order.customer.firstName} ${order.customer.lastName}`.trim(),
    customerEmail: order.customer.email,
    createdAt: order.createdAt.toISOString(),
  }));
}

function mapRecentCustomers(
  users: Array<{
    _id: mongoose.Types.ObjectId;
    firstName: string;
    lastName: string;
    email: string;
    studioName?: string;
    role: string;
    isActive: boolean;
    createdAt: Date;
  }>
) {
  return users.map((u) => ({
    id: u._id.toString(),
    firstName: u.firstName,
    lastName: u.lastName,
    email: u.email,
    ...(u.studioName ? { studioName: u.studioName } : {}),
    role: u.role,
    isActive: Boolean(u.isActive),
    createdAt: u.createdAt.toISOString(),
  }));
}

export async function getDashboardOverview(query: DashboardOverviewQuery) {
  const [
    customerStats,
    orderStats,
    inventoryStats,
    recentOrders,
    recentCustomers,
  ] = await Promise.all([
    UserModel.aggregate<{
      total: number;
      active: number;
      inactive: number;
      customerCount: number;
      tradeCount: number;
    }>([
      { $match: { role: { $in: ["customer", "trade"] } } },
      {
        $group: {
          _id: null,
          total: { $sum: 1 },
          active: { $sum: { $cond: [{ $eq: ["$isActive", true] }, 1, 0] } },
          inactive: { $sum: { $cond: [{ $eq: ["$isActive", false] }, 1, 0] } },
          customerCount: { $sum: { $cond: [{ $eq: ["$role", "customer"] }, 1, 0] } },
          tradeCount: { $sum: { $cond: [{ $eq: ["$role", "trade"] }, 1, 0] } },
        },
      },
    ]),
    OrderModel.aggregate<{
      total: Array<{ count: number }>;
      byOrderStatus: Array<{ _id: OrderStatus; count: number }>;
      byPaymentStatus: Array<{ _id: PaymentStatus; count: number }>;
    }>([
      {
        $facet: {
          total: [{ $count: "count" }],
          byOrderStatus: [{ $group: { _id: "$orderStatus", count: { $sum: 1 } } }],
          byPaymentStatus: [{ $group: { _id: "$paymentStatus", count: { $sum: 1 } } }],
        },
      },
    ]),
    Promise.all([
      ProductModel.countDocuments({ isPublished: true, isActive: true }),
      ProductModel.aggregate<{
        lowStockVariants: number;
        outOfStockVariants: number;
      }>([
        { $unwind: "$variants" },
        {
          $group: {
            _id: null,
            lowStockVariants: {
              $sum: {
                $cond: [
                  {
                    $and: [
                      { $gt: ["$variants.stockQuantity", 0] },
                      { $lt: ["$variants.stockQuantity", query.lowStockThreshold] },
                    ],
                  },
                  1,
                  0,
                ],
              },
            },
            outOfStockVariants: {
              $sum: {
                $cond: [{ $lte: ["$variants.stockQuantity", 0] }, 1, 0],
              },
            },
          },
        },
      ]),
    ]),
    OrderModel.find({})
      .select(
        "orderReference orderStatus paymentStatus paymentMethod currency totalPaise customer.firstName customer.lastName customer.email createdAt"
      )
      .sort({ createdAt: -1 })
      .limit(query.recentLimit)
      .lean(),
    UserModel.find({ role: { $in: ["customer", "trade"] } })
      .select("firstName lastName email studioName role isActive createdAt")
      .sort({ createdAt: -1 })
      .limit(query.recentLimit)
      .lean(),
  ]);

  const cStat = customerStats[0] ?? {
    total: 0,
    active: 0,
    inactive: 0,
    customerCount: 0,
    tradeCount: 0,
  };

  const oFacet = orderStats[0] ?? {
    total: [],
    byOrderStatus: [],
    byPaymentStatus: [],
  };
  const byOrderStatus = initRecord(ORDER_STATUSES);
  for (const row of oFacet.byOrderStatus) {
    if (row._id in byOrderStatus) byOrderStatus[row._id] = row.count;
  }
  const byPaymentStatus = initRecord(PAYMENT_STATUSES);
  for (const row of oFacet.byPaymentStatus) {
    if (row._id in byPaymentStatus) byPaymentStatus[row._id] = row.count;
  }

  const [publishedProducts, variantStats] = inventoryStats;
  const vStat = variantStats[0] ?? { lowStockVariants: 0, outOfStockVariants: 0 };

  return {
    customers: {
      total: cStat.total,
      active: cStat.active,
      inactive: cStat.inactive,
      customerCount: cStat.customerCount,
      tradeCount: cStat.tradeCount,
    },
    orders: {
      total: oFacet.total[0]?.count ?? 0,
      byOrderStatus,
      byPaymentStatus,
    },
    catalog: {
      publishedProducts,
      lowStockVariants: vStat.lowStockVariants,
      outOfStockVariants: vStat.outOfStockVariants,
      lowStockThreshold: query.lowStockThreshold,
    },
    recentOrders: mapRecentOrders(recentOrders),
    recentCustomers: mapRecentCustomers(recentCustomers),
  };
}

export async function getDashboardRevenue(query: DashboardRevenueQuery) {
  const dateFilter = buildDateRangeFilter(query.fromDate, query.toDate);
  const match = buildEligiblePaidOrderMatch(
    dateFilter ? { createdAt: dateFilter } : {}
  );

  const formatByGroup: Record<DashboardRevenueQuery["groupBy"], string> = {
    day: "%Y-%m-%d",
    week: "%G-W%V",
    month: "%Y-%m",
  };

  const [facet] = await OrderModel.aggregate<{
    summary: Array<{
      paidOrderCount: number;
      grossPaidOrderValuePaise: number;
      merchandiseSubtotalPaise: number;
      shippingFeePaise: number;
      taxPaise: number;
    }>;
    series: Array<{
      _id: string;
      paidOrderCount: number;
      grossPaidOrderValuePaise: number;
    }>;
  }>([
    { $match: match },
    {
      $facet: {
        summary: [
          {
            $group: {
              _id: null,
              paidOrderCount: { $sum: 1 },
              grossPaidOrderValuePaise: { $sum: "$totalPaise" },
              merchandiseSubtotalPaise: { $sum: "$merchandiseSubtotalPaise" },
              shippingFeePaise: { $sum: "$shippingFeePaise" },
              taxPaise: { $sum: "$taxPaise" },
            },
          },
        ],
        series: [
          {
            $group: {
              _id: {
                $dateToString: {
                  format: formatByGroup[query.groupBy],
                  date: "$createdAt",
                  timezone: "UTC",
                },
              },
              paidOrderCount: { $sum: 1 },
              grossPaidOrderValuePaise: { $sum: "$totalPaise" },
            },
          },
          { $sort: { _id: 1 } },
        ],
      },
    },
  ]);

  const summary = facet?.summary[0] ?? {
    paidOrderCount: 0,
    grossPaidOrderValuePaise: 0,
    merchandiseSubtotalPaise: 0,
    shippingFeePaise: 0,
    taxPaise: 0,
  };

  return {
    measure: "gross_paid_order_value" as const,
    currency: "INR" as const,
    groupBy: query.groupBy,
    summary: {
      paidOrderCount: summary.paidOrderCount,
      grossPaidOrderValuePaise: summary.grossPaidOrderValuePaise,
      merchandiseSubtotalPaise: summary.merchandiseSubtotalPaise,
      shippingFeePaise: summary.shippingFeePaise,
      taxPaise: summary.taxPaise,
    },
    series: (facet?.series ?? []).map((row) => ({
      period: row._id,
      paidOrderCount: row.paidOrderCount,
      grossPaidOrderValuePaise: row.grossPaidOrderValuePaise,
    })),
  };
}

export async function getDashboardOrders(query: DashboardOrdersQuery) {
  const filter: Record<string, unknown> = {};
  const dateFilter = buildDateRangeFilter(query.fromDate, query.toDate);
  if (dateFilter) filter.createdAt = dateFilter;
  if (query.orderStatus) filter.orderStatus = query.orderStatus;
  if (query.paymentStatus) filter.paymentStatus = query.paymentStatus;

  const eligiblePaidMatch = buildEligiblePaidOrderMatch(filter);

  const [facet, paidAggregate, recentOrders] = await Promise.all([
    OrderModel.aggregate<{
      total: Array<{ count: number }>;
      byOrderStatus: Array<{ _id: OrderStatus; count: number }>;
      byPaymentStatus: Array<{ _id: PaymentStatus; count: number }>;
      byPaymentMethod: Array<{ _id: PaymentMethod; count: number }>;
    }>([
      { $match: filter },
      {
        $facet: {
          total: [{ $count: "count" }],
          byOrderStatus: [{ $group: { _id: "$orderStatus", count: { $sum: 1 } } }],
          byPaymentStatus: [{ $group: { _id: "$paymentStatus", count: { $sum: 1 } } }],
          byPaymentMethod: [{ $group: { _id: "$paymentMethod", count: { $sum: 1 } } }],
        },
      },
    ]),
    OrderModel.aggregate<{
      eligiblePaidOrderCount: number;
      grossPaidOrderValuePaise: number;
    }>([
      { $match: eligiblePaidMatch },
      {
        $group: {
          _id: null,
          eligiblePaidOrderCount: { $sum: 1 },
          grossPaidOrderValuePaise: { $sum: "$totalPaise" },
        },
      },
    ]),
    OrderModel.find(filter)
      .select(
        "orderReference orderStatus paymentStatus paymentMethod currency totalPaise customer.firstName customer.lastName customer.email createdAt"
      )
      .sort({ createdAt: -1 })
      .limit(query.recentLimit)
      .lean(),
  ]);

  const f = facet[0] ?? {
    total: [],
    byOrderStatus: [],
    byPaymentStatus: [],
    byPaymentMethod: [],
  };

  const totalOrders = f.total[0]?.count ?? 0;
  const byOrderStatus = initRecord(ORDER_STATUSES);
  for (const row of f.byOrderStatus) {
    if (row._id in byOrderStatus) byOrderStatus[row._id] = row.count;
  }
  const byPaymentStatus = initRecord(PAYMENT_STATUSES);
  for (const row of f.byPaymentStatus) {
    if (row._id in byPaymentStatus) byPaymentStatus[row._id] = row.count;
  }
  const methodBreakdown = initRecord(PAYMENT_METHODS);
  for (const row of f.byPaymentMethod) {
    if (row._id in methodBreakdown) methodBreakdown[row._id] = row.count;
  }

  const paidStats = paidAggregate[0] ?? {
    eligiblePaidOrderCount: 0,
    grossPaidOrderValuePaise: 0,
  };
  const averageOrderValuePaise =
    paidStats.eligiblePaidOrderCount > 0
      ? Math.round(paidStats.grossPaidOrderValuePaise / paidStats.eligiblePaidOrderCount)
      : 0;

  return {
    totalOrders,
    byOrderStatus,
    byPaymentStatus,
    paidVsUnpaid: {
      paid: paidStats.eligiblePaidOrderCount,
      unpaid: Math.max(0, totalOrders - paidStats.eligiblePaidOrderCount),
    },
    byPaymentMethod: {
      online: methodBreakdown.card + methodBreakdown.upi,
      cod: methodBreakdown.cod,
      breakdown: methodBreakdown,
    },
    eligiblePaidOrderCount: paidStats.eligiblePaidOrderCount,
    averageOrderValuePaise,
    recentOrders: mapRecentOrders(recentOrders),
  };
}

export async function getDashboardInventory(query: DashboardInventoryQuery) {
  const [publishedProductCount, variantFacet] = await Promise.all([
    ProductModel.countDocuments({ isPublished: true, isActive: true }),
    ProductModel.aggregate<{
      summary: Array<{
        activeVariantCount: number;
        totalAvailableStockUnits: number;
        lowStockVariantCount: number;
        outOfStockVariantCount: number;
      }>;
      lowStockProducts: Array<{
        productId: mongoose.Types.ObjectId;
        productName: string;
        productSlug: string;
        isPublished: boolean;
        variantId: string;
        sku: string;
        variantName: string;
        stockQuantity: number;
        isVariantActive: boolean;
      }>;
    }>([
      { $unwind: "$variants" },
      {
        $facet: {
          summary: [
            {
              $group: {
                _id: null,
                activeVariantCount: {
                  $sum: { $cond: [{ $eq: ["$variants.isActive", true] }, 1, 0] },
                },
                totalAvailableStockUnits: {
                  $sum: {
                    $cond: [
                      { $eq: ["$variants.isActive", true] },
                      "$variants.stockQuantity",
                      0,
                    ],
                  },
                },
                lowStockVariantCount: {
                  $sum: {
                    $cond: [
                      {
                        $and: [
                          { $gt: ["$variants.stockQuantity", 0] },
                          { $lt: ["$variants.stockQuantity", query.lowStockThreshold] },
                        ],
                      },
                      1,
                      0,
                    ],
                  },
                },
                outOfStockVariantCount: {
                  $sum: {
                    $cond: [{ $lte: ["$variants.stockQuantity", 0] }, 1, 0],
                  },
                },
              },
            },
          ],
          lowStockProducts: [
            {
              $match: {
                "variants.stockQuantity": { $lt: query.lowStockThreshold },
              },
            },
            {
              $project: {
                _id: 0,
                productId: "$_id",
                productName: "$name",
                productSlug: "$slug",
                isPublished: "$isPublished",
                variantId: "$variants.variantId",
                sku: "$variants.sku",
                variantName: "$variants.name",
                stockQuantity: "$variants.stockQuantity",
                isVariantActive: "$variants.isActive",
              },
            },
            { $sort: { stockQuantity: 1, sku: 1 } },
            { $limit: query.lowStockLimit },
          ],
        },
      },
    ]),
  ]);

  const summary = variantFacet[0]?.summary[0] ?? {
    activeVariantCount: 0,
    totalAvailableStockUnits: 0,
    lowStockVariantCount: 0,
    outOfStockVariantCount: 0,
  };

  return {
    publishedProductCount,
    activeVariantCount: summary.activeVariantCount,
    totalAvailableStockUnits: summary.totalAvailableStockUnits,
    lowStockThreshold: query.lowStockThreshold,
    lowStockVariantCount: summary.lowStockVariantCount,
    outOfStockVariantCount: summary.outOfStockVariantCount,
    lowStockProducts: (variantFacet[0]?.lowStockProducts ?? []).map((item) => ({
      productId: item.productId.toString(),
      productName: item.productName,
      productSlug: item.productSlug,
      isPublished: Boolean(item.isPublished),
      variantId: item.variantId,
      sku: item.sku,
      variantName: item.variantName,
      stockQuantity: item.stockQuantity,
      isVariantActive: Boolean(item.isVariantActive),
    })),
  };
}

export async function getDashboardCustomers(query: DashboardCustomersQuery) {
  const dateFilter = buildDateRangeFilter(query.fromDate, query.toDate);
  const baseMatch: Record<string, unknown> = { role: { $in: ["customer", "trade"] } };
  const rangeMatch: Record<string, unknown> = dateFilter
    ? { ...baseMatch, createdAt: dateFilter }
    : baseMatch;

  const [overallStats, newRegistrationsInRange, recentRegistrations] =
    await Promise.all([
      UserModel.aggregate<{
        totalCustomers: number;
        activeCustomers: number;
        inactiveCustomers: number;
        customerCount: number;
        tradeCount: number;
      }>([
        { $match: baseMatch },
        {
          $group: {
            _id: null,
            totalCustomers: { $sum: 1 },
            activeCustomers: {
              $sum: { $cond: [{ $eq: ["$isActive", true] }, 1, 0] },
            },
            inactiveCustomers: {
              $sum: { $cond: [{ $eq: ["$isActive", false] }, 1, 0] },
            },
            customerCount: {
              $sum: { $cond: [{ $eq: ["$role", "customer"] }, 1, 0] },
            },
            tradeCount: {
              $sum: { $cond: [{ $eq: ["$role", "trade"] }, 1, 0] },
            },
          },
        },
      ]),
      UserModel.countDocuments(rangeMatch),
      UserModel.find(rangeMatch)
        .select("firstName lastName email studioName role isActive createdAt")
        .sort({ createdAt: -1 })
        .limit(query.recentLimit)
        .lean(),
    ]);

  const stat = overallStats[0] ?? {
    totalCustomers: 0,
    activeCustomers: 0,
    inactiveCustomers: 0,
    customerCount: 0,
    tradeCount: 0,
  };

  return {
    totalCustomers: stat.totalCustomers,
    activeCustomers: stat.activeCustomers,
    inactiveCustomers: stat.inactiveCustomers,
    byClassification: {
      customer: stat.customerCount,
      trade: stat.tradeCount,
    },
    newRegistrationsInRange,
    recentRegistrations: mapRecentCustomers(recentRegistrations),
  };
}
