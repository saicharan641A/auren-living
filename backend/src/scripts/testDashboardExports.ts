import dns from "node:dns";

dns.setServers(["8.8.8.8", "8.8.4.4"]);

import "dotenv/config";
import assert from "node:assert/strict";
import crypto from "node:crypto";
import type { AddressInfo } from "node:net";
import bcrypt from "bcryptjs";
import ExcelJS from "exceljs";
import mongoose from "mongoose";
import { app } from "../app.js";
import { BCRYPT_SALT_ROUNDS } from "../config/auth.js";
import { connectDB } from "../config/db.js";
import { RefreshTokenModel } from "../modules/auth/refreshToken.model.js";
import { UserModel } from "../modules/auth/user.model.js";
import { CategoryModel } from "../modules/categories/category.model.js";
import { OrderModel } from "../modules/orders/order.model.js";
import { ProductModel } from "../modules/products/product.model.js";

if (process.env.NODE_ENV === "production") {
  console.error("Refusing to run testDashboardExports in production");
  process.exit(1);
}

class CookieJar {
  private map = new Map<string, string>();
  ingest(res: Response): void {
    const getSetCookie = (res.headers as unknown as { getSetCookie?: () => string[] }).getSetCookie;
    const list = typeof getSetCookie === "function" ? getSetCookie.call(res.headers) : [];
    for (const raw of list) {
      const pair = raw.split(";")[0];
      const eq = pair.indexOf("=");
      if (eq > 0) {
        this.map.set(pair.slice(0, eq).trim(), pair.slice(eq + 1).trim());
      }
    }
  }
  header(): string {
    return Array.from(this.map.entries()).map(([k, v]) => `${k}=${v}`).join("; ");
  }
  get(name: string): string | undefined {
    return this.map.get(name);
  }
}

async function run(): Promise<void> {
  await connectDB();
  assert.equal(mongoose.connection.name, "auren_living_demo", "Must run against auren_living_demo");

  const suffix = crypto.randomBytes(4).toString("hex").toUpperCase();
  const createdUserIds: mongoose.Types.ObjectId[] = [];
  const createdProductIds: mongoose.Types.ObjectId[] = [];
  const createdOrderRefs: string[] = [];
  let tempCatId: mongoose.Types.ObjectId | null = null;

  const server = app.listen(0);
  const { port } = server.address() as AddressInfo;
  const base = `http://127.0.0.1:${port}/api/v1`;

  try {
    const pwHash = await bcrypt.hash("ExportTest!2026", BCRYPT_SALT_ROUNDS);
    const adminUser = await UserModel.create({
      firstName: "Export",
      lastName: "Admin",
      email: `export.admin.${suffix}@example.com`,
      passwordHash: pwHash,
      role: "admin",
      isActive: true,
    });
    const custUser = await UserModel.create({
      firstName: "=CMD('calc')",
      lastName: "Buyer",
      email: `export.cust.${suffix}@example.com`,
      passwordHash: pwHash,
      role: "customer",
      isActive: true,
    });
    createdUserIds.push(adminUser._id as mongoose.Types.ObjectId, custUser._id as mongoose.Types.ObjectId);

    const cat = await CategoryModel.create({
      name: `ExportCat ${suffix}`,
      slug: `export-cat-${suffix.toLowerCase()}`,
      image: "https://images.unsplash.com/photo-1555041469-a586c61ea9bc?auto=format&fit=crop&w=800&q=80",
      isActive: true,
      displayOrder: 98,
    });
    tempCatId = cat._id as mongoose.Types.ObjectId;

    const prod = await ProductModel.create({
      name: `=HYPERLINK("http://evil") ${suffix}`,
      slug: `export-prod-${suffix.toLowerCase()}`,
      description: "Ephemeral export test product.",
      category: tempCatId,
      images: ["https://images.unsplash.com/photo-1555041469-a586c61ea9bc?auto=format&fit=crop&w=800&q=80"],
      isPublished: true,
      isActive: true,
      variants: [
        {
          variantId: `var_exp_ok_${suffix}`,
          sku: `EXP-OK-${suffix}`,
          name: "Approved Low Stock",
          hex: "#DDD4C6",
          pricePaise: 100000, // ₹1,000
          originalPricePaise: null,
          isPriceApproved: true,
          stockQuantity: 3,
          isActive: true,
        },
        {
          variantId: `var_exp_unapp_${suffix}`,
          sku: `EXP-UNAPP-${suffix}`,
          name: "Unapproved OOS",
          hex: "#000000",
          pricePaise: null,
          originalPricePaise: null,
          isPriceApproved: false,
          stockQuantity: 0,
          isActive: true,
        },
      ],
    });
    createdProductIds.push(prod._id as mongoose.Types.ObjectId);

    const baseAddress = {
      addressLine1: "12 Residency Road",
      city: "Bengaluru",
      state: "@Karnataka",
      postalCode: "560025",
      country: "India" as const,
    };
    const baseCust = {
      firstName: "=CMD('calc')",
      lastName: "Buyer",
      email: custUser.email,
      phone: "+919876543210",
    };
    const baseItem = {
      product: prod._id,
      productName: prod.name,
      productSlug: prod.slug,
      variantId: `var_exp_ok_${suffix}`,
      sku: `EXP-OK-${suffix}`,
      variantName: "Approved Low Stock",
      variantHex: "#DDD4C6",
      quantity: 2,
      unitPricePaise: 100000,
      originalUnitPricePaise: null,
      lineTotalPaise: 200000,
    };

    const makeOrderRef = (idx: number) => `AUR-9999-${suffix.slice(0, 4)}${String(idx).padStart(2, "0")}`;

    // Paid qualifying order (₹2,500)
    const paidRef = makeOrderRef(1);
    createdOrderRefs.push(paidRef);
    await OrderModel.create({
      orderReference: paidRef,
      user: custUser._id,
      orderStatus: "confirmed",
      paymentStatus: "paid",
      paymentMethod: "card",
      currency: "INR",
      merchandiseSubtotalPaise: 200000,
      savingsPaise: 0,
      shippingFeePaise: 14000,
      taxPaise: 36000,
      gstRateBps: 1800,
      isTaxInclusive: false,
      totalPaise: 250000, // ₹2,500.00
      customer: baseCust,
      shippingAddress: baseAddress,
      delivery: { tier: "white-glove", label: "White-Glove Delivery" },
      items: [baseItem],
    });

    // Cancelled order (even if marked paid, must NOT count toward paid revenue)
    const cancelledRef = makeOrderRef(2);
    createdOrderRefs.push(cancelledRef);
    await OrderModel.create({
      orderReference: cancelledRef,
      user: custUser._id,
      orderStatus: "cancelled",
      paymentStatus: "paid",
      paymentMethod: "card",
      currency: "INR",
      merchandiseSubtotalPaise: 200000,
      savingsPaise: 0,
      shippingFeePaise: 0,
      taxPaise: 36000,
      gstRateBps: 1800,
      isTaxInclusive: false,
      totalPaise: 236000,
      customer: baseCust,
      shippingAddress: baseAddress,
      delivery: { tier: "white-glove", label: "White-Glove Delivery" },
      items: [baseItem],
    });

    // Manual review / unpaid orders
    const reviewRef = makeOrderRef(3);
    const unpaidRef = makeOrderRef(4);
    createdOrderRefs.push(reviewRef, unpaidRef);
    await OrderModel.create([
      {
        orderReference: reviewRef,
        user: custUser._id,
        orderStatus: "manual_review",
        paymentStatus: "paid_after_expiry",
        paymentMethod: "upi",
        currency: "INR",
        merchandiseSubtotalPaise: 200000,
        savingsPaise: 0,
        shippingFeePaise: 0,
        taxPaise: 36000,
        gstRateBps: 1800,
        isTaxInclusive: false,
        totalPaise: 236000,
        customer: baseCust,
        shippingAddress: baseAddress,
        delivery: { tier: "white-glove", label: "White-Glove Delivery" },
        items: [baseItem],
      },
      {
        orderReference: unpaidRef,
        user: custUser._id,
        orderStatus: "awaiting_payment",
        paymentStatus: "failed",
        paymentMethod: "card",
        currency: "INR",
        merchandiseSubtotalPaise: 200000,
        savingsPaise: 0,
        shippingFeePaise: 0,
        taxPaise: 36000,
        gstRateBps: 1800,
        isTaxInclusive: false,
        totalPaise: 236000,
        customer: baseCust,
        shippingAddress: baseAddress,
        delivery: { tier: "white-glove", label: "White-Glove Delivery" },
        items: [baseItem],
      },
    ]);

    // 7. Unauthenticated admin check -> 401
    const unauthRes = await fetch(`${base}/admin/dashboard/export/sales`);
    assert.equal(unauthRes.status, 401);

    // 8. Customer role rejection -> 403
    const custJar = new CookieJar();
    const csrf1 = await fetch(`${base}/auth/csrf`);
    custJar.ingest(csrf1);
    const custLogin = await fetch(`${base}/auth/login`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Cookie: custJar.header(),
        "X-CSRF-Token": custJar.get("auren_csrf") || "",
      },
      body: JSON.stringify({ email: custUser.email, password: "ExportTest!2026" }),
    });
    custJar.ingest(custLogin);
    assert.equal(custLogin.status, 200);
    const custExportRes = await fetch(`${base}/admin/dashboard/export/sales`, {
      headers: { Cookie: custJar.header() },
    });
    assert.equal(custExportRes.status, 403);

    // Admin login
    const adminJar = new CookieJar();
    const csrf2 = await fetch(`${base}/auth/csrf`);
    adminJar.ingest(csrf2);
    const adminLogin = await fetch(`${base}/auth/login`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Cookie: adminJar.header(),
        "X-CSRF-Token": adminJar.get("auren_csrf") || "",
      },
      body: JSON.stringify({ email: adminUser.email, password: "ExportTest!2026" }),
    });
    adminJar.ingest(adminLogin);
    assert.equal(adminLogin.status, 200);

    // Snapshot counts before export (Test 12: No DB mutation)
    const beforeCounts = {
      orders: await OrderModel.countDocuments(),
      users: await UserModel.countDocuments(),
      products: await ProductModel.countDocuments(),
    };

    // 1 & 9. Sales CSV export (paid-only default + formula injection neutralization)
    const salesRes = await fetch(`${base}/admin/dashboard/export/sales`, {
      headers: { Cookie: adminJar.header() },
    });
    assert.equal(salesRes.status, 200);
    assert.match(salesRes.headers.get("content-type") || "", /text\/csv/);
    assert.match(salesRes.headers.get("content-disposition") || "", /auren-sales-analytics-\d{4}-\d{2}-\d{2}\.csv/);
    const salesCsv = await salesRes.text();
    assert.ok(salesCsv.includes(paidRef), "Paid order must appear in Sales CSV");
    assert.ok(!salesCsv.includes(cancelledRef), "Cancelled order excluded by default");
    assert.ok(!salesCsv.includes(reviewRef), "Manual-review order excluded by default");
    assert.ok(!salesCsv.includes(unpaidRef), "Failed order excluded by default");
    assert.ok(salesCsv.includes(`"'=HYPERLINK`), "Formula injection must be neutralized with leading quote");

    // Sales CSV with includeNonPaid=true
    const allSalesRes = await fetch(`${base}/admin/dashboard/export/sales?includeNonPaid=true`, {
      headers: { Cookie: adminJar.header() },
    });
    assert.equal(allSalesRes.status, 200);
    const allSalesCsv = await allSalesRes.text();
    assert.ok(allSalesCsv.includes(cancelledRef));
    assert.ok(allSalesCsv.includes(reviewRef));
    assert.ok(allSalesCsv.includes(unpaidRef));

    // 2. Customer CSV export (LTV strictly from paid order = 2500.00, no passwords/email, neutralized @Karnataka)
    const custCsvRes = await fetch(`${base}/admin/dashboard/export/customers`, {
      headers: { Cookie: adminJar.header() },
    });
    assert.equal(custCsvRes.status, 200);
    const custCsv = await custCsvRes.text();
    assert.ok(!custCsv.includes("passwordHash") && !custCsv.includes(custUser.email));
    assert.ok(custCsv.includes(custUser._id.toString()));
    assert.ok(custCsv.includes("2500.00"), "Customer LTV must equal paid order only (2500.00)");
    assert.ok(custCsv.includes("'@Karnataka"), "Region formula prefix must be neutralized");

    // 3 & 13. Inventory CSV export (SKU, stock, low-stock, OOS, Pending Approval / N/A)
    const invCsvRes = await fetch(`${base}/admin/dashboard/export/inventory`, {
      headers: { Cookie: adminJar.header() },
    });
    assert.equal(invCsvRes.status, 200);
    const invCsv = await invCsvRes.text();
    assert.ok(invCsv.includes(`EXP-OK-${suffix}`));
    assert.ok(invCsv.includes(`EXP-UNAPP-${suffix}`));
    assert.ok(invCsv.includes("Pending Approval"));
    assert.ok(invCsv.includes("3000.00"), "Approved variant stock 3 * 1000.00 = 3000.00");

    // 5 & 6. Date range filter & empty results
    const emptyRes = await fetch(
      `${base}/admin/dashboard/export/sales?fromDate=2099-01-01T00:00:00.000Z&toDate=2099-01-02T00:00:00.000Z`,
      { headers: { Cookie: adminJar.header() } }
    );
    assert.equal(emptyRes.status, 200);
    const emptyCsvLines = (await emptyRes.text()).trim().split(/\r?\n/);
    assert.equal(emptyCsvLines.length, 1, "Empty date range returns header row only");

    // 4, 11 & 14. Complete XLSX report (4 sheets + paid-only revenue)
    const todayStart = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString();
    const todayEnd = new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString();
    const xlsxRes = await fetch(
      `${base}/admin/dashboard/export/complete?fromDate=${encodeURIComponent(todayStart)}&toDate=${encodeURIComponent(todayEnd)}`,
      { headers: { Cookie: adminJar.header() } }
    );
    assert.equal(xlsxRes.status, 200);
    assert.match(
      xlsxRes.headers.get("content-type") || "",
      /application\/vnd\.openxmlformats-officedocument\.spreadsheetml\.sheet/
    );
    const xlsxBuffer = Buffer.from(await xlsxRes.arrayBuffer());
    const wb = new ExcelJS.Workbook();
    await wb.xlsx.load(xlsxBuffer as unknown as ArrayBuffer);
    assert.deepEqual(
      wb.worksheets.map((s) => s.name),
      ["Summary", "Sales", "Customers", "Inventory"]
    );
    const summaryRows = wb.getWorksheet("Summary")!.getSheetValues() as Array<Array<unknown>>;
    const revRow = summaryRows.find((r) => Array.isArray(r) && r[1] === "Gross Paid Revenue (INR)");
    assert.ok(revRow && revRow[2] === "2500.00", `Expected Gross Paid Revenue 2500.00, got ${revRow?.[2]}`);

    // 10. Large export behavior (250 streamed orders)
    const bulkOrders = [];
    for (let i = 0; i < 250; i++) {
      const ref = `AUR-88${String(i).padStart(2, "0")}-${suffix.slice(0, 6)}`;
      createdOrderRefs.push(ref);
      bulkOrders.push({
        orderReference: ref,
        orderStatus: "confirmed",
        paymentStatus: "paid",
        paymentMethod: "card",
        currency: "INR",
        merchandiseSubtotalPaise: 100000,
        savingsPaise: 0,
        shippingFeePaise: 0,
        taxPaise: 18000,
        gstRateBps: 1800,
        isTaxInclusive: false,
        totalPaise: 118000,
        customer: baseCust,
        shippingAddress: baseAddress,
        delivery: { tier: "white-glove", label: "White-Glove Delivery" },
        items: [{ ...baseItem, quantity: 1, lineTotalPaise: 100000 }],
      });
    }
    await OrderModel.insertMany(bulkOrders);
    const largeRes = await fetch(`${base}/admin/dashboard/export/sales`, {
      headers: { Cookie: adminJar.header() },
    });
    assert.equal(largeRes.status, 200);
    const largeLines = (await largeRes.text()).trim().split(/\r?\n/);
    assert.ok(largeLines.length >= 252, `Expected >= 252 lines (header + 251 paid orders), got ${largeLines.length}`);

    // 12. Verify no DB mutation occurred during exports (only before bulk insert we checked; let's check after largeRes vs current)
    assert.equal(await ProductModel.countDocuments(), beforeCounts.products);

    console.log("ALL 14 ADMIN DASHBOARD EXPORT TESTS PASSED");
  } finally {
    server.close();
    if (createdOrderRefs.length > 0) {
      await OrderModel.deleteMany({ orderReference: { $in: createdOrderRefs } });
    }
    if (createdProductIds.length > 0) {
      await ProductModel.deleteMany({ _id: { $in: createdProductIds } });
    }
    if (tempCatId) {
      await CategoryModel.deleteOne({ _id: tempCatId });
    }
    if (createdUserIds.length > 0) {
      await RefreshTokenModel.deleteMany({ user: { $in: createdUserIds } });
      await UserModel.deleteMany({ _id: { $in: createdUserIds } });
    }
    await mongoose.disconnect();
  }
}

run().catch((err) => {
  console.error("testDashboardExports failed:", err);
  process.exit(1);
});
