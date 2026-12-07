import dns from "node:dns";

dns.setServers(["8.8.8.8", "8.8.4.4"]);

import "dotenv/config";
import assert from "node:assert/strict";
import crypto from "node:crypto";
import type { AddressInfo } from "node:net";
import mongoose from "mongoose";
import { app } from "../app.js";
import { connectDB } from "../config/db.js";
import { OrderModel } from "../modules/orders/order.model.js";
import { ProductModel } from "../modules/products/product.model.js";
import { PaymentModel } from "../modules/payments/payment.model.js";
import { PaymentWebhookEventModel } from "../modules/payments/paymentWebhookEvent.model.js";

if (process.env.NODE_ENV === "production") {
  console.error("Refusing to run testCashfreeReadiness in production");
  process.exit(1);
}

function signWebhook(rawBody: string, timestamp: string, secret: string): string {
  return crypto
    .createHmac("sha256", secret)
    .update(`${timestamp}${rawBody}`, "utf8")
    .digest("base64");
}

async function run(): Promise<void> {
  await connectDB();
  assert.equal(mongoose.connection.name, "auren_living_demo", "Must run against auren_living_demo");

  const suffix = crypto.randomBytes(4).toString("hex").toUpperCase();
  const createdOrderRefs: string[] = [];
  const originalFetch = globalThis.fetch;
  const server = app.listen(0);
  const { port } = server.address() as AddressInfo;
  const base = `http://127.0.0.1:${port}/api/v1`;

  const TEST_SECRET = "test_sandbox_secret_only_in_memory";
  const savedEnv = {
    CASHFREE_ENV: process.env.CASHFREE_ENV,
    CASHFREE_CLIENT_ID: process.env.CASHFREE_CLIENT_ID,
    CASHFREE_CLIENT_SECRET: process.env.CASHFREE_CLIENT_SECRET,
    CASHFREE_RETURN_URL: process.env.CASHFREE_RETURN_URL,
    CASHFREE_WEBHOOK_URL: process.env.CASHFREE_WEBHOOK_URL,
  };

  try {
    const product = await ProductModel.findOne({ slug: "sienna-travertine-coffee-table" });
    assert.ok(product, "Demo product sienna-travertine-coffee-table must exist");
    const variant = product.variants[0];

    // Helper to create an isolated awaiting_payment card order
    async function createTempCardOrder(expired = false): Promise<{
      orderReference: string;
      cookies: string[];
      csrfToken: string;
    }> {
      const csrfRes = await originalFetch(`${base}/auth/csrf`);
      const csrfCookies = csrfRes.headers.getSetCookie();
      const csrfToken = ((await csrfRes.json()) as { data: { csrfToken: string } }).data.csrfToken;

      const orderRes = await originalFetch(`${base}/orders`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Cookie: csrfCookies.map((c) => c.split(";")[0]).join("; "),
          "X-CSRF-Token": csrfToken,
          "Idempotency-Key": `cf-test-order-${suffix}-${createdOrderRefs.length}`,
        },
        body: JSON.stringify({
          customer: {
            firstName: "Cashfree",
            lastName: "Tester",
            email: "cf.tester@example.com",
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
          items: [{ productId: product!._id.toString(), variantId: variant.variantId, quantity: 1 }],
        }),
      });
      assert.equal(orderRes.status, 201);
      const orderJson = (await orderRes.json()) as { data: { order: { orderReference: string } } };
      const orderReference = orderJson.data.order.orderReference;
      createdOrderRefs.push(orderReference);

      if (expired) {
        await OrderModel.updateOne(
          { orderReference },
          {
            $set: {
              orderStatus: "expired",
              paymentStatus: "expired",
              inventoryReleased: true,
              reservationExpiresAt: new Date(Date.now() - 60_000),
            },
          }
        );
      }

      const orderCookies = orderRes.headers.getSetCookie();
      return {
        orderReference,
        cookies: [...csrfCookies, ...orderCookies],
        csrfToken,
      };
    }

    // 1. Payment initiation failure when Cashfree config is missing
    delete process.env.CASHFREE_CLIENT_ID;
    delete process.env.CASHFREE_CLIENT_SECRET;
    const missingCfgOrder = await createTempCardOrder();
    const failCfgRes = await originalFetch(`${base}/payments/initiate`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Cookie: missingCfgOrder.cookies.map((c) => c.split(";")[0]).join("; "),
        "X-CSRF-Token": missingCfgOrder.csrfToken,
        "Idempotency-Key": `cf-fail-cfg-${suffix}`,
      },
      body: JSON.stringify({ orderReference: missingCfgOrder.orderReference }),
    });
    assert.equal(failCfgRes.status, 500);
    const failCfgJson = (await failCfgRes.json()) as { error?: { code?: string } };
    assert.equal(failCfgJson.error?.code, "CASHFREE_CONFIG_ERROR");

    // Set isolated in-memory sandbox test config & mock outbound Cashfree fetch
    process.env.CASHFREE_ENV = "sandbox";
    process.env.CASHFREE_CLIENT_ID = "test_sandbox_client_id";
    process.env.CASHFREE_CLIENT_SECRET = TEST_SECRET;
    process.env.CASHFREE_RETURN_URL = "http://localhost:3000/checkout/status?order_id={order_id}";
    process.env.CASHFREE_WEBHOOK_URL = "http://localhost:8000/api/v1/payments/webhook";

    let cashfreeCreateCalls = 0;
    globalThis.fetch = async (input: string | URL | Request, init?: RequestInit): Promise<Response> => {
      const url = typeof input === "string" ? input : input instanceof URL ? input.toString() : input.url;
      if (url.startsWith("https://sandbox.cashfree.com/pg/orders")) {
        cashfreeCreateCalls += 1;
        const reqBody = JSON.parse(String(init?.body || "{}")) as { order_id: string };
        return new Response(
          JSON.stringify({
            cf_order_id: `cf_mock_${cashfreeCreateCalls}`,
            order_id: reqBody.order_id,
            payment_session_id: `session_mock_${cashfreeCreateCalls}`,
            order_status: "ACTIVE",
          }),
          { status: 200, headers: { "Content-Type": "application/json" } }
        );
      }
      return originalFetch(input, init);
    };

    // 2. Duplicate initiation request (same Idempotency-Key replays without second Cashfree call)
    const idemKey = `cf-idem-pay-${suffix}`;
    const init1 = await originalFetch(`${base}/payments/initiate`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Cookie: missingCfgOrder.cookies.map((c) => c.split(";")[0]).join("; "),
        "X-CSRF-Token": missingCfgOrder.csrfToken,
        "Idempotency-Key": idemKey,
      },
      body: JSON.stringify({ orderReference: missingCfgOrder.orderReference }),
    });
    assert.equal(init1.status, 200);
    const init1Data = ((await init1.json()) as { data: { paymentSessionId: string; paymentReference: string } }).data;

    const init2 = await originalFetch(`${base}/payments/initiate`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Cookie: missingCfgOrder.cookies.map((c) => c.split(";")[0]).join("; "),
        "X-CSRF-Token": missingCfgOrder.csrfToken,
        "Idempotency-Key": idemKey,
      },
      body: JSON.stringify({ orderReference: missingCfgOrder.orderReference }),
    });
    assert.equal(init2.status, 200);
    const init2Data = ((await init2.json()) as { data: { paymentSessionId: string } }).data;
    assert.equal(init2Data.paymentSessionId, init1Data.paymentSessionId);
    assert.equal(cashfreeCreateCalls, 1, "Duplicate initiation must not call Cashfree twice");

    const paymentDoc = await PaymentModel.findOne({ paymentReference: init1Data.paymentReference });
    assert.ok(paymentDoc);

    // 3. Invalid webhook signature -> 401
    const ts = String(Math.floor(Date.now() / 1000));
    const successPayload = JSON.stringify({
      type: "PAYMENT_SUCCESS_WEBHOOK",
      data: {
        order: { order_id: paymentDoc.cashfreeOrderId, order_amount: 49581, order_currency: "INR" },
        payment: {
          cf_payment_id: `cf_pay_ok_${suffix}`,
          payment_status: "SUCCESS",
          payment_amount: 49581,
          payment_currency: "INR",
          payment_group: "upi",
        },
      },
    });
    const badSigRes = await originalFetch(`${base}/payments/webhook`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-webhook-timestamp": ts,
        "x-webhook-signature": "invalid-signature",
      },
      body: successPayload,
    });
    assert.equal(badSigRes.status, 401);

    // 4. Successful payment webhook verification -> 200 duplicate:false, order confirmed+paid
    const okSig = signWebhook(successPayload, ts, TEST_SECRET);
    const okWebhookRes = await originalFetch(`${base}/payments/webhook`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-webhook-timestamp": ts,
        "x-webhook-signature": okSig,
      },
      body: successPayload,
    });
    assert.equal(okWebhookRes.status, 200);
    const okWebhookJson = (await okWebhookRes.json()) as { data: { received: boolean; duplicate: boolean } };
    assert.equal(okWebhookJson.data.duplicate, false);

    const confirmedOrder = await OrderModel.findOne({ orderReference: missingCfgOrder.orderReference });
    assert.equal(confirmedOrder?.orderStatus, "confirmed");
    assert.equal(confirmedOrder?.paymentStatus, "paid");

    // 5. Duplicate webhook -> 200 duplicate:true
    const dupWebhookRes = await originalFetch(`${base}/payments/webhook`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-webhook-timestamp": ts,
        "x-webhook-signature": okSig,
      },
      body: successPayload,
    });
    assert.equal(dupWebhookRes.status, 200);
    const dupWebhookJson = (await dupWebhookRes.json()) as { data: { duplicate: boolean } };
    assert.equal(dupWebhookJson.data.duplicate, true);

    // 6. Failed payment & 7. Cancelled (USER_DROPPED) payment
    for (const cfStatus of ["FAILED", "USER_DROPPED"] as const) {
      const ord = await createTempCardOrder();
      const initRes = await originalFetch(`${base}/payments/initiate`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Cookie: ord.cookies.map((c) => c.split(";")[0]).join("; "),
          "X-CSRF-Token": ord.csrfToken,
          "Idempotency-Key": `cf-${cfStatus}-${suffix}`,
        },
        body: JSON.stringify({ orderReference: ord.orderReference }),
      });
      const payRef = ((await initRes.json()) as { data: { paymentReference: string } }).data.paymentReference;
      const pDoc = await PaymentModel.findOne({ paymentReference: payRef });
      assert.ok(pDoc);

      const whBody = JSON.stringify({
        type: "PAYMENT_FAILED_WEBHOOK",
        data: {
          order: { order_id: pDoc.cashfreeOrderId },
          payment: {
            cf_payment_id: `cf_pay_${cfStatus}_${suffix}`,
            payment_status: cfStatus,
            payment_amount: 49581,
            payment_currency: "INR",
          },
        },
      });
      const whRes = await originalFetch(`${base}/payments/webhook`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-webhook-timestamp": ts,
          "x-webhook-signature": signWebhook(whBody, ts, TEST_SECRET),
        },
        body: whBody,
      });
      assert.equal(whRes.status, 200);
      const updatedOrd = await OrderModel.findOne({ orderReference: ord.orderReference });
      assert.equal(updatedOrd?.paymentStatus, "failed");
      assert.equal(updatedOrd?.orderStatus, "awaiting_payment");
    }

    // 8. Late payment after reservation expiry -> paid_after_expiry / manual_review
    const expiredOrd = await createTempCardOrder(false);
    const lateInitRes = await originalFetch(`${base}/payments/initiate`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Cookie: expiredOrd.cookies.map((c) => c.split(";")[0]).join("; "),
        "X-CSRF-Token": expiredOrd.csrfToken,
        "Idempotency-Key": `cf-late-${suffix}`,
      },
      body: JSON.stringify({ orderReference: expiredOrd.orderReference }),
    });
    assert.equal(lateInitRes.status, 200);
    const latePayRef = ((await lateInitRes.json()) as { data: { paymentReference: string } }).data.paymentReference;
    const latePayDoc = await PaymentModel.findOne({ paymentReference: latePayRef });
    assert.ok(latePayDoc);

    // Expire reservation before webhook arrives
    await OrderModel.updateOne(
      { orderReference: expiredOrd.orderReference },
      {
        $set: {
          orderStatus: "expired",
          paymentStatus: "expired",
          inventoryReleased: true,
          reservationExpiresAt: new Date(Date.now() - 60_000),
        },
      }
    );

    const lateBody = JSON.stringify({
      type: "PAYMENT_SUCCESS_WEBHOOK",
      data: {
        order: { order_id: latePayDoc.cashfreeOrderId, order_amount: 49581, order_currency: "INR" },
        payment: {
          cf_payment_id: `cf_pay_late_${suffix}`,
          payment_status: "SUCCESS",
          payment_amount: 49581,
          payment_currency: "INR",
        },
      },
    });
    const lateWhRes = await originalFetch(`${base}/payments/webhook`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-webhook-timestamp": ts,
        "x-webhook-signature": signWebhook(lateBody, ts, TEST_SECRET),
      },
      body: lateBody,
    });
    assert.equal(lateWhRes.status, 200);
    const lateOrdUpdated = await OrderModel.findOne({ orderReference: expiredOrd.orderReference });
    assert.equal(lateOrdUpdated?.paymentStatus, "paid_after_expiry");
    assert.equal(lateOrdUpdated?.orderStatus, "manual_review");

    console.log("ALL 8 CASHFREE SANDBOX READINESS & WEBHOOK TESTS PASSED");
  } finally {
    globalThis.fetch = originalFetch;
    for (const [k, v] of Object.entries(savedEnv)) {
      if (v === undefined) delete process.env[k];
      else process.env[k] = v;
    }
    server.close();
    if (createdOrderRefs.length > 0) {
      const payments = await PaymentModel.find({ orderReference: { $in: createdOrderRefs } }).lean();
      const cfIds = payments.map((p) => p.cashfreeOrderId);
      if (cfIds.length > 0) {
        await PaymentWebhookEventModel.deleteMany({ cashfreeOrderId: { $in: cfIds } });
      }
      await PaymentModel.deleteMany({ orderReference: { $in: createdOrderRefs } });
      await OrderModel.deleteMany({ orderReference: { $in: createdOrderRefs } });
      await mongoose.connection.db!.collection("orderactivities").deleteMany({
        orderReference: { $in: createdOrderRefs },
      });
      await mongoose.connection.db!.collection("idempotencyrecords").deleteMany({
        orderReference: { $in: createdOrderRefs },
      });
    }
    await ProductModel.updateOne(
      { slug: "sienna-travertine-coffee-table", "variants.variantId": "var_sienna_alabaster" },
      { $set: { "variants.$.stockQuantity": 6 } }
    );
    await mongoose.disconnect();
  }
}

run().catch((err) => {
  console.error("testCashfreeReadiness failed:", err);
  process.exit(1);
});
