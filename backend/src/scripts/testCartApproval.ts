import dns from "node:dns";

dns.setServers(["8.8.8.8", "8.8.4.4"]);

import "dotenv/config";
import assert from "node:assert/strict";
import crypto from "node:crypto";
import type { AddressInfo } from "node:net";
import mongoose from "mongoose";
import { app } from "../app.js";
import { connectDB } from "../config/db.js";
import { hashTokenSha256 } from "../utils/security.js";
import { UserModel } from "../modules/auth/user.model.js";
import { RefreshTokenModel } from "../modules/auth/refreshToken.model.js";
import { CartModel } from "../modules/cart/cart.model.js";
import { CategoryModel } from "../modules/categories/category.model.js";
import { ProductModel } from "../modules/products/product.model.js";

if (process.env.NODE_ENV === "production") {
  console.error("Refusing to run testCartApproval in production");
  process.exit(1);
}

class CookieJar {
  private map = new Map<string, string>();

  ingest(res: Response): void {
    const getSetCookie = (res.headers as unknown as { getSetCookie?: () => string[] }).getSetCookie;
    const rawList = typeof getSetCookie === "function" ? getSetCookie.call(res.headers) : [];
    for (const raw of rawList) {
      const pair = raw.split(";")[0];
      const eq = pair.indexOf("=");
      if (eq > 0) {
        const name = pair.slice(0, eq).trim();
        const val = pair.slice(eq + 1).trim();
        if (val === "") {
          this.map.delete(name);
        } else {
          this.map.set(name, val);
        }
      }
    }
  }

  header(): string {
    return Array.from(this.map.entries())
      .map(([k, v]) => `${k}=${v}`)
      .join("; ");
  }

  get(name: string): string | undefined {
    return this.map.get(name);
  }
}

async function run(): Promise<void> {
  await connectDB();

  const suffix = crypto.randomBytes(4).toString("hex");
  let tempCategoryId: mongoose.Types.ObjectId | null = null;
  const tempProductIds: mongoose.Types.ObjectId[] = [];
  let tempUserId: mongoose.Types.ObjectId | null = null;
  const tempGuestTokenHashes: string[] = [];

  const server = app.listen(0);
  const { port } = server.address() as AddressInfo;
  const baseUrl = `http://127.0.0.1:${port}/api/v1`;

  async function req(
    jar: CookieJar,
    method: string,
    path: string,
    body?: unknown,
    extraHeaders?: Record<string, string>
  ): Promise<{ status: number; json: Record<string, unknown> }> {
    const headers: Record<string, string> = {
      ...(jar.header() ? { Cookie: jar.header() } : {}),
      ...extraHeaders,
    };
    if (body !== undefined) {
      headers["Content-Type"] = "application/json";
    }
    const csrf = jar.get("auren_csrf");
    if (csrf && method !== "GET") {
      headers["X-CSRF-Token"] = csrf;
    }

    const res = await fetch(`${baseUrl}${path}`, {
      method,
      headers,
      body: body !== undefined ? JSON.stringify(body) : undefined,
    });
    jar.ingest(res);
    const json = (await res.json()) as Record<string, unknown>;
    return { status: res.status, json };
  }

  function errCode(json: Record<string, unknown>): string | undefined {
    const err = json.error as { code?: string } | undefined;
    return err?.code ?? (json.code as string | undefined);
  }

  try {
    const category = await CategoryModel.create({
      name: `Test Cat ${suffix}`,
      slug: `test-cat-${suffix}`,
      image: "https://images.unsplash.com/photo-1555041469-a586c61ea9bc?auto=format&fit=crop&w=800&q=80",
      isActive: true,
      displayOrder: 99,
    });
    tempCategoryId = category._id as mongoose.Types.ObjectId;

    const testProduct = await ProductModel.create({
      name: `Test Product ${suffix}`,
      slug: `test-product-${suffix}`,
      description: "Ephemeral test product for cart approval verification.",
      category: tempCategoryId,
      images: ["https://images.unsplash.com/photo-1555041469-a586c61ea9bc?auto=format&fit=crop&w=800&q=80"],
      isPublished: true,
      isActive: true,
      variants: [
        {
          variantId: `var_approved_${suffix}`,
          sku: `TEST-APP-${suffix}`,
          name: "Approved Finish",
          hex: "#DDD4C6",
          pricePaise: 250000,
          originalPricePaise: null,
          isPriceApproved: true,
          stockQuantity: 5,
          isActive: true,
        },
        {
          variantId: `var_unapproved_${suffix}`,
          sku: `TEST-UNAPP-${suffix}`,
          name: "Unapproved Finish",
          hex: "#B8AEA2",
          pricePaise: 250000,
          originalPricePaise: null,
          isPriceApproved: false,
          stockQuantity: 5,
          isActive: true,
        },
        {
          variantId: `var_nullprice_${suffix}`,
          sku: `TEST-NULL-${suffix}`,
          name: "Null Price Finish",
          hex: "#8C7E72",
          pricePaise: null,
          originalPricePaise: null,
          isPriceApproved: false,
          stockQuantity: 5,
          isActive: true,
        },
        {
          variantId: `var_oos_${suffix}`,
          sku: `TEST-OOS-${suffix}`,
          name: "OOS Finish",
          hex: "#5A524A",
          pricePaise: 250000,
          originalPricePaise: null,
          isPriceApproved: true,
          stockQuantity: 0,
          isActive: true,
        },
      ],
    });
    tempProductIds.push(testProduct._id as mongoose.Types.ObjectId);

    const inactiveProduct = await ProductModel.create({
      name: `Inactive Product ${suffix}`,
      slug: `inactive-product-${suffix}`,
      description: "Ephemeral inactive product.",
      category: tempCategoryId,
      images: ["https://images.unsplash.com/photo-1555041469-a586c61ea9bc?auto=format&fit=crop&w=800&q=80"],
      isPublished: true,
      isActive: false,
      variants: [
        {
          variantId: `var_inactive_${suffix}`,
          sku: `TEST-INACT-${suffix}`,
          name: "Inactive Finish",
          hex: "#111111",
          pricePaise: 100000,
          originalPricePaise: null,
          isPriceApproved: true,
          stockQuantity: 5,
          isActive: true,
        },
      ],
    });
    tempProductIds.push(inactiveProduct._id as mongoose.Types.ObjectId);

    const pid = testProduct._id.toString();
    const inactivePid = inactiveProduct._id.toString();

    const guestJar = new CookieJar();
    const csrfInit = await req(guestJar, "GET", "/auth/csrf");
    assert.equal(csrfInit.status, 200);

    // 1. Adding an approved and purchasable variant (guest cart) -> 200
    const addApproved = await req(guestJar, "POST", "/cart/items", {
      productId: pid,
      variantId: `var_approved_${suffix}`,
      quantity: 2,
    });
    assert.equal(addApproved.status, 200);
    const approvedCartData = addApproved.json.data as {
      items: Array<{ pricePaise: number; lineTotalPaise: number }>;
      subtotalPaise: number;
      hasUnapprovedPrices: boolean;
    };
    assert.equal(approvedCartData.items.length, 1);
    assert.equal(approvedCartData.items[0].pricePaise, 250000);
    assert.equal(approvedCartData.subtotalPaise, 500000);
    assert.equal(approvedCartData.hasUnapprovedPrices, false);
    const guestCookieToken = guestJar.get("auren_guest_cart");
    assert.ok(guestCookieToken, "Guest cart cookie must be set");
    tempGuestTokenHashes.push(hashTokenSha256(guestCookieToken));

    // 2. Adding an unapproved variant -> 409 CART_PRICE_NOT_APPROVED
    const addUnapproved = await req(guestJar, "POST", "/cart/items", {
      productId: pid,
      variantId: `var_unapproved_${suffix}`,
      quantity: 1,
    });
    assert.equal(addUnapproved.status, 409);
    assert.equal(errCode(addUnapproved.json), "CART_PRICE_NOT_APPROVED");

    // 3. Adding a variant with null price -> 409 CART_PRICE_NOT_APPROVED
    const addNullPrice = await req(guestJar, "POST", "/cart/items", {
      productId: pid,
      variantId: `var_nullprice_${suffix}`,
      quantity: 1,
    });
    assert.equal(addNullPrice.status, 409);
    assert.equal(errCode(addNullPrice.json), "CART_PRICE_NOT_APPROVED");

    // 4. Adding an out-of-stock variant -> 409 INSUFFICIENT_STOCK
    const addOos = await req(guestJar, "POST", "/cart/items", {
      productId: pid,
      variantId: `var_oos_${suffix}`,
      quantity: 1,
    });
    assert.equal(addOos.status, 409);
    assert.equal(errCode(addOos.json), "INSUFFICIENT_STOCK");

    // 5. Adding an inactive product -> 404 CART_PRODUCT_UNAVAILABLE
    const addInactive = await req(guestJar, "POST", "/cart/items", {
      productId: inactivePid,
      variantId: `var_inactive_${suffix}`,
      quantity: 1,
    });
    assert.equal(addInactive.status, 404);
    assert.equal(errCode(addInactive.json), "CART_PRODUCT_UNAVAILABLE");

    // 6. Cart merge involving a pre-existing unapproved variant in guest cart
    await CartModel.updateOne(
      { guestTokenHash: hashTokenSha256(guestCookieToken) },
      {
        $push: {
          items: {
            product: testProduct._id,
            variantId: `var_unapproved_${suffix}`,
            quantity: 1,
            addedAt: new Date(),
            updatedAt: new Date(),
          },
        },
      }
    );

    const regRes = await req(guestJar, "POST", "/auth/register", {
      firstName: "Cart",
      lastName: "Tester",
      email: `cart.test.${suffix}@example.com`,
      password: "TestPass!2026",
    });
    assert.equal(regRes.status, 201);
    const regData = regRes.json.data as {
      user: { id: string };
      cartMerge?: {
        merged: boolean;
        addedCount: number;
        skippedItems: Array<{ variantId: string; reason: string }>;
        cart: { items: Array<{ variant: { variantId: string } }> };
      };
    };
    tempUserId = new mongoose.Types.ObjectId(regData.user.id);
    assert.equal(regData.cartMerge?.merged, true);
    assert.equal(regData.cartMerge?.addedCount, 1);
    assert.ok(
      regData.cartMerge?.skippedItems.some(
        (s) => s.variantId === `var_unapproved_${suffix}` && s.reason === "UNAVAILABLE"
      ),
      "Unapproved guest cart item must be skipped during merge"
    );
    assert.equal(regData.cartMerge?.cart.items.length, 1);

    // 7. Authenticated cart: reject unapproved item, allow approved item
    const authAddUnapproved = await req(guestJar, "POST", "/cart/items", {
      productId: pid,
      variantId: `var_unapproved_${suffix}`,
      quantity: 1,
    });
    assert.equal(authAddUnapproved.status, 409);
    assert.equal(errCode(authAddUnapproved.json), "CART_PRICE_NOT_APPROVED");

    // 8. Checkout quote & order gates remain enforced
    const quoteRes = await req(guestJar, "POST", "/checkout/quote", {
      items: [{ productId: pid, variantId: `var_unapproved_${suffix}`, quantity: 1 }],
      deliveryTier: "white-glove",
    });
    assert.equal(quoteRes.status, 200);
    const quoteData = quoteRes.json.data as {
      canPlaceOrder: boolean;
      canInitiatePayment: boolean;
    };
    assert.equal(quoteData.canPlaceOrder, false);
    assert.equal(quoteData.canInitiatePayment, false);

    const orderRes = await req(
      guestJar,
      "POST",
      "/orders",
      {
        customer: {
          firstName: "Cart",
          lastName: "Tester",
          email: `cart.test.${suffix}@example.com`,
          phone: "+919876543210",
        },
        shippingAddress: {
          addressLine1: "12 Residency Road",
          city: "Bengaluru",
          state: "Karnataka",
          postalCode: "560025",
          country: "India",
        },
        delivery: { tier: "white-glove" },
        paymentMethod: "card",
        items: [{ productId: pid, variantId: `var_unapproved_${suffix}`, quantity: 1 }],
      },
      { "Idempotency-Key": `test-idem-${suffix}` }
    );
    assert.equal(orderRes.status, 409);

    console.log("ALL 8 CART APPROVAL & CHECKOUT GATE TESTS PASSED");
  } finally {
    server.close();
    if (tempUserId) {
      await CartModel.deleteMany({ user: tempUserId });
      await RefreshTokenModel.deleteMany({ user: tempUserId });
      await UserModel.deleteOne({ _id: tempUserId });
    }
    if (tempGuestTokenHashes.length > 0) {
      await CartModel.deleteMany({ guestTokenHash: { $in: tempGuestTokenHashes } });
    }
    if (tempProductIds.length > 0) {
      await ProductModel.deleteMany({ _id: { $in: tempProductIds } });
    }
    if (tempCategoryId) {
      await CategoryModel.deleteOne({ _id: tempCategoryId });
    }
    await mongoose.disconnect();
  }
}

run().catch((err) => {
  console.error("testCartApproval failed:", err);
  process.exit(1);
});
