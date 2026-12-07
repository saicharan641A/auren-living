import type { Response } from "express";
import ExcelJS from "exceljs";
import mongoose from "mongoose";
import { addPaise, isValidPaise, multiplyPaise } from "../../utils/money.js";
import { UserModel } from "../auth/user.model.js";
import { CategoryModel } from "../categories/category.model.js";
import {
  OrderModel,
  type OrderStatus,
  type PaymentMethod,
  type PaymentStatus,
} from "../orders/order.model.js";
import { ProductModel } from "../products/product.model.js";
import { ELIGIBLE_PAID_ORDER_STATUSES } from "./adminDashboard.service.js";
import type {
  DashboardExportCompleteQuery,
  DashboardExportCustomersQuery,
  DashboardExportInventoryQuery,
  DashboardExportSalesQuery,
} from "./adminDashboard.validator.js";
import {
  buildExportDateStamp,
  formatCsvRow,
  formatExcelCell,
  formatPaiseDecimal,
  writeStreamChunk,
} from "./adminExport.utils.js";

function buildDateRangeFilter(
  fromDate?: Date,
  toDate?: Date
): Record<string, Date> | null {
  if (!fromDate && !toDate) return null;
  const range: Record<string, Date> = {};
  if (fromDate) range.$gte = fromDate;
  if (toDate) range.$lte = toDate;
  return range;
}

function isQualifyingPaidOrder(
  orderStatus: OrderStatus,
  paymentStatus: PaymentStatus
): boolean {
  return (
    paymentStatus === "paid" &&
    ELIGIBLE_PAID_ORDER_STATUSES.includes(orderStatus)
  );
}

async function buildProductCategoryNameMap(): Promise<Map<string, string>> {
  const [products, categories] = await Promise.all([
    ProductModel.find({}).select("_id category").lean(),
    CategoryModel.find({}).select("_id name").lean(),
  ]);

  const categoryNameById = new Map<string, string>();
  for (const c of categories) {
    categoryNameById.set(c._id.toString(), c.name);
  }

  const productCategoryName = new Map<string, string>();
  for (const p of products) {
    const catName =
      categoryNameById.get(p.category.toString()) ?? "Uncategorized";
    productCategoryName.set(p._id.toString(), catName);
  }
  return productCategoryName;
}

const SALES_HEADERS = [
  "Order Reference",
  "Order Date",
  "Order Status",
  "Payment Status",
  "Product Name",
  "SKU",
  "Category",
  "Quantity",
  "Unit Price (INR)",
  "Merchandise Subtotal (INR)",
  "Tax (INR)",
  "Shipping (INR)",
  "Order Total (INR)",
  "Currency",
  "Payment Method",
  "Qualifies for Paid Revenue",
];

const CUSTOMER_HEADERS = [
  "Customer Reference",
  "Registration Date",
  "Total Orders",
  "Completed/Paid Orders",
  "Customer Status",
  "Region",
  "Lifetime Value (INR)",
];

const INVENTORY_HEADERS = [
  "Product ID",
  "Product Name",
  "Category",
  "Variant ID",
  "SKU",
  "Variant Name",
  "Current Stock Quantity",
  "Low-Stock Status",
  "Out-of-Stock Status",
  "Active/Inactive Status",
  "Price (INR)",
  "Inventory Value (INR)",
];

function buildSalesMatchFilter(query: DashboardExportSalesQuery): Record<string, unknown> {
  const match: Record<string, unknown> = {};
  const dateRange = buildDateRangeFilter(query.fromDate, query.toDate);
  if (dateRange) {
    match.createdAt = dateRange;
  }
  if (!query.includeNonPaid) {
    match.paymentStatus = "paid";
    match.orderStatus = { $in: [...ELIGIBLE_PAID_ORDER_STATUSES] };
  }
  return match;
}

/**
 * Streams Sales Analytics CSV directly from MongoDB cursor.
 */
export async function streamSalesExportCsv(
  query: DashboardExportSalesQuery,
  res: Response
): Promise<void> {
  const filename = `auren-sales-analytics-${buildExportDateStamp()}.csv`;
  res.setHeader("Content-Type", "text/csv; charset=utf-8");
  res.setHeader("Content-Disposition", `attachment; filename="${filename}"`);
  res.setHeader("Cache-Control", "no-store");

  const productCategoryName = await buildProductCategoryNameMap();
  const match = buildSalesMatchFilter(query);

  await writeStreamChunk(res, formatCsvRow(SALES_HEADERS));

  const cursor = OrderModel.find(match)
    .sort({ createdAt: -1, _id: -1 })
    .lean()
    .cursor();

  for await (const order of cursor) {
    const qualifying = isQualifyingPaidOrder(
      order.orderStatus as OrderStatus,
      order.paymentStatus as PaymentStatus
    );
    const orderDate = new Date(order.createdAt).toISOString();
    const subtotalInr = formatPaiseDecimal(order.merchandiseSubtotalPaise);
    const taxInr = formatPaiseDecimal(order.taxPaise);
    const shippingInr = formatPaiseDecimal(order.shippingFeePaise);
    const totalInr = formatPaiseDecimal(order.totalPaise);

    for (const item of order.items) {
      const categoryName =
        productCategoryName.get(item.product.toString()) ?? "Uncategorized";
      await writeStreamChunk(
        res,
        formatCsvRow([
          order.orderReference,
          orderDate,
          order.orderStatus,
          order.paymentStatus,
          item.productName,
          item.sku,
          categoryName,
          item.quantity,
          formatPaiseDecimal(item.unitPricePaise),
          subtotalInr,
          taxInr,
          shippingInr,
          totalInr,
          order.currency,
          order.paymentMethod as PaymentMethod,
          qualifying ? "Yes" : "No",
        ])
      );
    }
  }

  res.end();
}

interface CustomerOrderStats {
  totalOrders: number;
  paidOrders: number;
  lifetimeValuePaise: number;
  region: string;
}

async function computeCustomerOrderStatsMap(
  fromDate?: Date,
  toDate?: Date
): Promise<Map<string, CustomerOrderStats>> {
  const match: Record<string, unknown> = {
    user: { $ne: null },
  };
  const dateRange = buildDateRangeFilter(fromDate, toDate);
  if (dateRange) {
    match.createdAt = dateRange;
  }

  const rows = await OrderModel.aggregate<{
    _id: mongoose.Types.ObjectId;
    totalOrders: number;
    paidOrders: number;
    lifetimeValuePaise: number;
    latestState: string | null;
  }>([
    { $match: match },
    { $sort: { createdAt: -1 } },
    {
      $group: {
        _id: "$user",
        totalOrders: { $sum: 1 },
        paidOrders: {
          $sum: {
            $cond: [
              {
                $and: [
                  { $eq: ["$paymentStatus", "paid"] },
                  { $in: ["$orderStatus", [...ELIGIBLE_PAID_ORDER_STATUSES]] },
                ],
              },
              1,
              0,
            ],
          },
        },
        lifetimeValuePaise: {
          $sum: {
            $cond: [
              {
                $and: [
                  { $eq: ["$paymentStatus", "paid"] },
                  { $in: ["$orderStatus", [...ELIGIBLE_PAID_ORDER_STATUSES]] },
                ],
              },
              "$totalPaise",
              0,
            ],
          },
        },
        latestState: { $first: "$shippingAddress.state" },
      },
    },
  ]);

  const map = new Map<string, CustomerOrderStats>();
  for (const r of rows) {
    if (!r._id) continue;
    map.set(r._id.toString(), {
      totalOrders: r.totalOrders,
      paidOrders: r.paidOrders,
      lifetimeValuePaise: r.lifetimeValuePaise,
      region: r.latestState ?? "",
    });
  }
  return map;
}

/**
 * Streams Customer Analytics CSV directly from MongoDB cursor without exposing
 * passwords, hashes, tokens, or unnecessary personal details.
 */
export async function streamCustomersExportCsv(
  query: DashboardExportCustomersQuery,
  res: Response
): Promise<void> {
  const filename = `auren-customers-analytics-${buildExportDateStamp()}.csv`;
  res.setHeader("Content-Type", "text/csv; charset=utf-8");
  res.setHeader("Content-Disposition", `attachment; filename="${filename}"`);
  res.setHeader("Cache-Control", "no-store");

  const statsMap = await computeCustomerOrderStatsMap(query.fromDate, query.toDate);
  const userMatch: Record<string, unknown> = { role: "customer" };
  const dateRange = buildDateRangeFilter(query.fromDate, query.toDate);
  if (dateRange) {
    userMatch.createdAt = dateRange;
  }

  await writeStreamChunk(res, formatCsvRow(CUSTOMER_HEADERS));

  const cursor = UserModel.find(userMatch)
    .select("_id isActive createdAt")
    .sort({ createdAt: -1, _id: -1 })
    .lean()
    .cursor();

  for await (const user of cursor) {
    const id = user._id.toString();
    const stats = statsMap.get(id);
    await writeStreamChunk(
      res,
      formatCsvRow([
        id,
        new Date(user.createdAt).toISOString(),
        stats?.totalOrders ?? 0,
        stats?.paidOrders ?? 0,
        user.isActive ? "Active" : "Inactive",
        stats?.region ?? "",
        formatPaiseDecimal(stats?.lifetimeValuePaise ?? 0),
      ])
    );
  }

  res.end();
}

/**
 * Streams Inventory Analytics CSV directly from MongoDB product & category records.
 */
export async function streamInventoryExportCsv(
  query: DashboardExportInventoryQuery,
  res: Response
): Promise<void> {
  const filename = `auren-inventory-analytics-${buildExportDateStamp()}.csv`;
  res.setHeader("Content-Type", "text/csv; charset=utf-8");
  res.setHeader("Content-Disposition", `attachment; filename="${filename}"`);
  res.setHeader("Cache-Control", "no-store");

  const categories = await CategoryModel.find({}).select("_id name").lean();
  const categoryNameById = new Map<string, string>();
  for (const c of categories) {
    categoryNameById.set(c._id.toString(), c.name);
  }

  await writeStreamChunk(res, formatCsvRow(INVENTORY_HEADERS));

  const cursor = ProductModel.find({})
    .sort({ name: 1, _id: 1 })
    .lean()
    .cursor();

  for await (const product of cursor) {
    const categoryName =
      categoryNameById.get(product.category.toString()) ?? "Uncategorized";
    const productId = product._id.toString();

    for (const variant of product.variants) {
      const stockQty = variant.stockQuantity;
      const isOos = stockQty <= 0;
      const isLow = stockQty > 0 && stockQty <= query.lowStockThreshold;
      const isActive = Boolean(product.isActive && variant.isActive);
      const hasApprovedPrice =
        variant.isPriceApproved === true &&
        isValidPaise(variant.pricePaise, { allowZero: false });

      const priceCell = hasApprovedPrice
        ? formatPaiseDecimal(variant.pricePaise as number)
        : "Pending Approval";
      const valueCell = hasApprovedPrice
        ? formatPaiseDecimal(multiplyPaise(variant.pricePaise as number, stockQty))
        : "N/A";

      await writeStreamChunk(
        res,
        formatCsvRow([
          productId,
          product.name,
          categoryName,
          variant.variantId,
          variant.sku,
          variant.name,
          stockQty,
          isLow ? "Yes" : "No",
          isOos ? "Yes" : "No",
          isActive ? "Active" : "Inactive",
          priceCell,
          valueCell,
        ])
      );
    }
  }

  res.end();
}

/**
 * Generates a multi-sheet XLSX Complete Analytics Report (Sales, Customers,
 * Inventory, Summary) using consistent reporting period filters.
 */
export async function generateCompleteAnalyticsWorkbook(
  query: DashboardExportCompleteQuery
): Promise<Buffer> {
  const workbook = new ExcelJS.Workbook();
  workbook.creator = "AUREN LIVING Admin";
  workbook.created = new Date();

  const summarySheet = workbook.addWorksheet("Summary");
  const salesSheet = workbook.addWorksheet("Sales");
  const customersSheet = workbook.addWorksheet("Customers");
  const inventorySheet = workbook.addWorksheet("Inventory");

  salesSheet.addRow(SALES_HEADERS);
  customersSheet.addRow(CUSTOMER_HEADERS);
  inventorySheet.addRow(INVENTORY_HEADERS);

  const [productCategoryName, categories, customerStatsMap] = await Promise.all([
    buildProductCategoryNameMap(),
    CategoryModel.find({}).select("_id name").lean(),
    computeCustomerOrderStatsMap(query.fromDate, query.toDate),
  ]);

  const categoryNameById = new Map<string, string>();
  for (const c of categories) {
    categoryNameById.set(c._id.toString(), c.name);
  }

  // 1. Sales Sheet + Qualifying Paid Revenue Metrics
  const salesMatch = buildSalesMatchFilter({
    fromDate: query.fromDate,
    toDate: query.toDate,
    includeNonPaid: query.includeNonPaid,
  });

  const orders = await OrderModel.find(salesMatch)
    .sort({ createdAt: -1, _id: -1 })
    .lean();

  let paidOrdersCount = 0;
  const paidOrderTotals: number[] = [];

  for (const order of orders) {
    const qualifying = isQualifyingPaidOrder(
      order.orderStatus as OrderStatus,
      order.paymentStatus as PaymentStatus
    );
    if (qualifying) {
      paidOrdersCount += 1;
      paidOrderTotals.push(order.totalPaise);
    }

    const orderDate = new Date(order.createdAt).toISOString();
    const subtotalInr = formatPaiseDecimal(order.merchandiseSubtotalPaise);
    const taxInr = formatPaiseDecimal(order.taxPaise);
    const shippingInr = formatPaiseDecimal(order.shippingFeePaise);
    const totalInr = formatPaiseDecimal(order.totalPaise);

    for (const item of order.items) {
      const categoryName =
        productCategoryName.get(item.product.toString()) ?? "Uncategorized";
      salesSheet.addRow([
        formatExcelCell(order.orderReference),
        formatExcelCell(orderDate),
        formatExcelCell(order.orderStatus),
        formatExcelCell(order.paymentStatus),
        formatExcelCell(item.productName),
        formatExcelCell(item.sku),
        formatExcelCell(categoryName),
        item.quantity,
        formatExcelCell(formatPaiseDecimal(item.unitPricePaise)),
        formatExcelCell(subtotalInr),
        formatExcelCell(taxInr),
        formatExcelCell(shippingInr),
        formatExcelCell(totalInr),
        formatExcelCell(order.currency),
        formatExcelCell(order.paymentMethod),
        qualifying ? "Yes" : "No",
      ]);
    }
  }

  const grossPaidRevenuePaise =
    paidOrderTotals.length > 0 ? addPaise(...paidOrderTotals) : 0;
  const averageOrderValuePaise =
    paidOrdersCount > 0 ? Math.round(grossPaidRevenuePaise / paidOrdersCount) : 0;

  // 2. Customers Sheet
  const userMatch: Record<string, unknown> = { role: "customer" };
  const dateRange = buildDateRangeFilter(query.fromDate, query.toDate);
  if (dateRange) {
    userMatch.createdAt = dateRange;
  }

  const customers = await UserModel.find(userMatch)
    .select("_id isActive createdAt")
    .sort({ createdAt: -1, _id: -1 })
    .lean();

  for (const user of customers) {
    const id = user._id.toString();
    const stats = customerStatsMap.get(id);
    customersSheet.addRow([
      formatExcelCell(id),
      formatExcelCell(new Date(user.createdAt).toISOString()),
      stats?.totalOrders ?? 0,
      stats?.paidOrders ?? 0,
      user.isActive ? "Active" : "Inactive",
      formatExcelCell(stats?.region ?? ""),
      formatExcelCell(formatPaiseDecimal(stats?.lifetimeValuePaise ?? 0)),
    ]);
  }

  // 3. Inventory Sheet
  const products = await ProductModel.find({})
    .sort({ name: 1, _id: 1 })
    .lean();

  let totalVariants = 0;
  let lowStockVariants = 0;
  let outOfStockVariants = 0;
  let unapprovedVariants = 0;
  const approvedInventoryValues: number[] = [];

  for (const product of products) {
    const categoryName =
      categoryNameById.get(product.category.toString()) ?? "Uncategorized";
    const productId = product._id.toString();

    for (const variant of product.variants) {
      totalVariants += 1;
      const stockQty = variant.stockQuantity;
      const isOos = stockQty <= 0;
      const isLow = stockQty > 0 && stockQty <= query.lowStockThreshold;
      const isActive = Boolean(product.isActive && variant.isActive);
      const hasApprovedPrice =
        variant.isPriceApproved === true &&
        isValidPaise(variant.pricePaise, { allowZero: false });

      if (isOos) outOfStockVariants += 1;
      else if (isLow) lowStockVariants += 1;

      if (hasApprovedPrice) {
        approvedInventoryValues.push(
          multiplyPaise(variant.pricePaise as number, stockQty)
        );
      } else {
        unapprovedVariants += 1;
      }

      inventorySheet.addRow([
        formatExcelCell(productId),
        formatExcelCell(product.name),
        formatExcelCell(categoryName),
        formatExcelCell(variant.variantId),
        formatExcelCell(variant.sku),
        formatExcelCell(variant.name),
        stockQty,
        isLow ? "Yes" : "No",
        isOos ? "Yes" : "No",
        isActive ? "Active" : "Inactive",
        hasApprovedPrice
          ? formatExcelCell(formatPaiseDecimal(variant.pricePaise as number))
          : "Pending Approval",
        hasApprovedPrice
          ? formatExcelCell(
              formatPaiseDecimal(
                multiplyPaise(variant.pricePaise as number, stockQty)
              )
            )
          : "N/A",
      ]);
    }
  }

  const totalInventoryValuePaise =
    approvedInventoryValues.length > 0 ? addPaise(...approvedInventoryValues) : 0;

  // 4. Summary Sheet
  const periodLabel =
    query.fromDate || query.toDate
      ? `${query.fromDate ? query.fromDate.toISOString() : "Beginning"} to ${query.toDate ? query.toDate.toISOString() : "Now"}`
      : "All Time";

  summarySheet.addRow(["Metric", "Value"]);
  summarySheet.addRow(["Report Generated At (UTC)", new Date().toISOString()]);
  summarySheet.addRow(["Reporting Period", periodLabel]);
  summarySheet.addRow(["Currency", "INR"]);
  summarySheet.addRow(["Qualifying Paid Orders", paidOrdersCount]);
  summarySheet.addRow([
    "Gross Paid Revenue (INR)",
    formatPaiseDecimal(grossPaidRevenuePaise),
  ]);
  summarySheet.addRow([
    "Average Paid Order Value (INR)",
    formatPaiseDecimal(averageOrderValuePaise),
  ]);
  summarySheet.addRow(["Total Exported Order Records", orders.length]);
  summarySheet.addRow(["Registered Customers in Period", customers.length]);
  summarySheet.addRow(["Total Catalog Variants", totalVariants]);
  summarySheet.addRow([
    `Low-Stock Variants (<= ${query.lowStockThreshold})`,
    lowStockVariants,
  ]);
  summarySheet.addRow(["Out-of-Stock Variants", outOfStockVariants]);
  summarySheet.addRow(["Unapproved-Price Variants", unapprovedVariants]);
  summarySheet.addRow([
    "Approved Inventory Valuation (INR)",
    formatPaiseDecimal(totalInventoryValuePaise),
  ]);

  for (const sheet of [summarySheet, salesSheet, customersSheet, inventorySheet]) {
    sheet.getRow(1).font = { bold: true };
  }

  const buffer = await workbook.xlsx.writeBuffer();
  return Buffer.from(buffer);
}
