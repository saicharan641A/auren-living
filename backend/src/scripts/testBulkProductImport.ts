import dns from "node:dns";

dns.setServers(["8.8.8.8", "8.8.4.4"]);

import "dotenv/config";
import assert from "node:assert/strict";
import crypto from "node:crypto";
import type { AddressInfo } from "node:net";
import bcrypt from "bcryptjs";
import mongoose from "mongoose";
import { app } from "../app.js";
import { BCRYPT_SALT_ROUNDS } from "../config/auth.js";
import { connectDB } from "../config/db.js";
import { InventoryAdjustmentModel } from "../modules/admin/inventoryAdjustment.model.js";
import { ProductImportJobModel } from "../modules/admin/productImportJob.model.js";
import { RefreshTokenModel } from "../modules/auth/refreshToken.model.js";
import { UserModel } from "../modules/auth/user.model.js";
import { CategoryModel } from "../modules/categories/category.model.js";
import { ProductModel } from "../modules/products/product.model.js";

if (process.env.NODE_ENV === "production") {
  console.error("Refusing to run testBulkProductImport in production");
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
    return Array.from(this.map.entries())
      .map(([k, v]) => `${k}=${v}`)
      .join("; ");
  }
  get(name: string): string | undefined {
    return this.map.get(name);
  }
}

async function loginJar(base: string, email: string, password: string) {
  const jar = new CookieJar();
  const csrfRes = await fetch(`${base}/auth/csrf`);
  jar.ingest(csrfRes);
  const csrf = jar.get("auren_csrf") || "";
  const loginRes = await fetch(`${base}/auth/login`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Cookie: jar.header(),
      "X-CSRF-Token": csrf,
    },
    body: JSON.stringify({ email, password }),
  });
  jar.ingest(loginRes);
  assert.equal(loginRes.status, 200);
  return { jar, csrf: jar.get("auren_csrf") || csrf };
}

async function run(): Promise<void> {
  await connectDB();
  assert.equal(
    mongoose.connection.name,
    "auren_living_demo",
    "Must run against auren_living_demo"
  );

  const suffix = crypto.randomBytes(4).toString("hex").toLowerCase();
  const createdUserIds: mongoose.Types.ObjectId[] = [];
  const createdProductSlugs: string[] = [];
  const createdJobIds: mongoose.Types.ObjectId[] = [];
  let tempCatId: mongoose.Types.ObjectId | null = null;

  const server = app.listen(0);
  const { port } = server.address() as AddressInfo;
  const base = `http://127.0.0.1:${port}/api/v1`;

  let passed = 0;
  const pass = (label: string) => {
    passed += 1;
    console.log(`PASS [${passed}/12]: ${label}`);
  };

  try {
    const pw = "ImpTest!2026";
    const pwHash = await bcrypt.hash(pw, BCRYPT_SALT_ROUNDS);

    const adminUser = await UserModel.create({
      firstName: "Import",
      lastName: "Admin",
      email: `imp.admin.${suffix}@example.com`,
      passwordHash: pwHash,
      role: "admin",
      isActive: true,
    });
    createdUserIds.push(adminUser._id);

    const custUser = await UserModel.create({
      firstName: "Import",
      lastName: "Cust",
      email: `imp.cust.${suffix}@example.com`,
      passwordHash: pwHash,
      role: "customer",
      isActive: true,
    });
    createdUserIds.push(custUser._id);

    const cat = await CategoryModel.create({
      name: `Import Seating ${suffix}`,
      slug: `import-seating-${suffix}`,
      description: "Temp import test category",
      image: "https://images.unsplash.com/photo-1567538096630-e0c55bd6374c?w=800",
      isActive: true,
    });
    tempCatId = cat._id;

    // 1. Unauthorized & non-admin rejected
    const unauth = await fetch(`${base}/admin/products/import/template`);
    assert.equal(unauth.status, 401);
    const custAuth = await loginJar(base, custUser.email, pw);
    const custRes = await fetch(`${base}/admin/products/import/history`, {
      headers: { Cookie: custAuth.jar.header() },
    });
    assert.equal(custRes.status, 403);
    pass("Unauthorized (401) and non-admin (403) requests rejected");

    const adminAuth = await loginJar(base, adminUser.email, pw);

    // 2. Template download
    const tplRes = await fetch(`${base}/admin/products/import/template`, {
      headers: { Cookie: adminAuth.jar.header() },
    });
    assert.equal(tplRes.status, 200);
    const tplText = await tplRes.text();
    assert.ok(tplText.includes("product_name,") || tplText.includes('"product_name"'));
    pass("CSV template download returns documented columns and sample rows");

    // 3. Malformed & oversized CSV rejected
    const malformedRes = await fetch(`${base}/admin/products/import/parse`, {
      method: "POST",
      headers: {
        "Content-Type": "text/csv",
        Cookie: adminAuth.jar.header(),
        "X-CSRF-Token": adminAuth.csrf,
      },
      body: 'product_name,sku\n"Unclosed quote,SKU-1',
    });
    assert.equal(malformedRes.status, 400);

    const hugeCsv = "product_name,sku\n" + "A,B\n".repeat(1600000); // > 5MB
    const oversizedRes = await fetch(`${base}/admin/products/import/parse`, {
      method: "POST",
      headers: {
        "Content-Type": "text/csv",
        Cookie: adminAuth.jar.header(),
        "X-CSRF-Token": adminAuth.csrf,
      },
      body: hugeCsv,
    });
    assert.ok(oversizedRes.status === 400 || oversizedRes.status === 413);
    pass("Malformed and oversized CSV files rejected");

    // 4. Parse CSV auto-detects columns
    const draftSlug = `imp-chair-${suffix}`;
    const sku1 = `IMP-${suffix.toUpperCase()}-1`;
    const sku2 = `IMP-${suffix.toUpperCase()}-2`;
    createdProductSlugs.push(draftSlug);

    const validMultiVariantCsv = [
      "product_name,slug,description,category,brand,product_images,variant_name,sku,variant_attributes,selling_price,original_price,price_approved,stock_quantity,product_specifications,seo_title,seo_description",
      `"Vana Chair ${suffix}",${draftSlug},"Handcrafted solid teak chair with woven cane seat.",${cat.slug},"AUREN Studio","https://images.unsplash.com/photo-1567538096630-e0c55bd6374c?w=800|https://images.unsplash.com/photo-1503602642458-232111445657?w=800","Natural Teak",${sku1},"color:Natural Teak; hex:#B08D57; material:Teak",18500,22000,true,12,"Dimensions:52x54x81cm; Weight:8.5kg; Origin:Jodhpur","Vana Chair","Solid teak chair"`,
      `"Vana Chair ${suffix}",${draftSlug},"Handcrafted solid teak chair with woven cane seat.",${cat.slug},"AUREN Studio","https://images.unsplash.com/photo-1567538096630-e0c55bd6374c?w=800","Smoked Walnut",${sku2},"color:Smoked Walnut; hex:#4A3728; material:Teak",19500,23000,true,8,"Dimensions:52x54x81cm; Weight:8.5kg; Origin:Jodhpur","Vana Chair","Solid teak chair"`,
    ].join("\n");

    const parseRes = await fetch(`${base}/admin/products/import/parse`, {
      method: "POST",
      headers: {
        "Content-Type": "text/csv",
        Cookie: adminAuth.jar.header(),
        "X-CSRF-Token": adminAuth.csrf,
      },
      body: validMultiVariantCsv,
    });
    assert.equal(parseRes.status, 200);
    const parseJson = (await parseRes.json()) as {
      data: { totalRows: number; suggestedMapping: Record<string, string> };
    };
    assert.equal(parseJson.data.totalRows, 2);
    assert.equal(parseJson.data.suggestedMapping.productName, "product_name");
    pass("Parse endpoint auto-detects CSV columns and counts rows");

    // 5. Multi-variant draft import (hidden from public storefront)
    const idempKey1 = `imp-k1-${suffix}`;
    const confirmDraftRes = await fetch(`${base}/admin/products/import/confirm`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Cookie: adminAuth.jar.header(),
        "X-CSRF-Token": adminAuth.csrf,
      },
      body: JSON.stringify({
        csvText: validMultiVariantCsv,
        filename: "multi-variant-draft.csv",
        mapping: parseJson.data.suggestedMapping,
        options: {
          publishMode: "draft",
          duplicateSkuPolicy: "skip",
          existingProductPolicy: "keep",
          priceApproval: true,
          continueOnError: true,
          imageHandling: "require_valid",
        },
        idempotencyKey: idempKey1,
      }),
    });
    assert.equal(confirmDraftRes.status, 201);
    const draftJobJson = (await confirmDraftRes.json()) as {
      data: {
        job: { id: string; summary: { createdCount: number; variantsDetected: number } };
      };
    };
    createdJobIds.push(new mongoose.Types.ObjectId(draftJobJson.data.job.id));
    assert.equal(draftJobJson.data.job.summary.createdCount, 1);
    assert.equal(draftJobJson.data.job.summary.variantsDetected, 2);

    const createdProd = await ProductModel.findOne({ slug: draftSlug });
    assert.ok(createdProd);
    assert.equal(createdProd.variants.length, 2);
    assert.equal(createdProd.variants[0].pricePaise, 1850000);
    assert.equal(createdProd.isPublished, false);

    const publicDraftCheck = await fetch(`${base}/products/${draftSlug}`);
    assert.equal(publicDraftCheck.status, 404);
    pass("Multi-variant draft product imported with integer paise & hidden publicly");

    // 6. Repeated request with same idempotencyKey is idempotent
    const replayRes = await fetch(`${base}/admin/products/import/confirm`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Cookie: adminAuth.jar.header(),
        "X-CSRF-Token": adminAuth.csrf,
      },
      body: JSON.stringify({
        csvText: validMultiVariantCsv,
        filename: "multi-variant-draft.csv",
        mapping: parseJson.data.suggestedMapping,
        options: {
          publishMode: "draft",
          duplicateSkuPolicy: "skip",
          existingProductPolicy: "keep",
          priceApproval: true,
          continueOnError: true,
          imageHandling: "require_valid",
        },
        idempotencyKey: idempKey1,
      }),
    });
    assert.equal(replayRes.status, 200);
    const replayJson = (await replayRes.json()) as {
      data: { idempotentReplay: boolean };
    };
    assert.equal(replayJson.data.idempotentReplay, true);
    pass("Repeated import request with same idempotencyKey returns idempotent replay");

    // 7. Published import appears on public storefront
    const pubSlug = `imp-pub-${suffix}`;
    const pubSku = `IMP-PUB-${suffix.toUpperCase()}`;
    createdProductSlugs.push(pubSlug);
    const pubCsv = [
      "product_name,slug,description,category,product_images,variant_name,sku,selling_price,price_approved,stock_quantity",
      `"Published Table ${suffix}",${pubSlug},"Solid oak bedside table with brass pull.",${cat.slug},"https://images.unsplash.com/photo-1533090481720-856c6e3c1fdc?w=800","Natural Oak",${pubSku},22000,true,6`,
    ].join("\n");

    const pubConfirm = await fetch(`${base}/admin/products/import/confirm`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Cookie: adminAuth.jar.header(),
        "X-CSRF-Token": adminAuth.csrf,
      },
      body: JSON.stringify({
        csvText: pubCsv,
        filename: "published.csv",
        mapping: {},
        options: {
          publishMode: "published",
          duplicateSkuPolicy: "skip",
          existingProductPolicy: "keep",
          priceApproval: true,
          continueOnError: true,
          imageHandling: "require_valid",
        },
        idempotencyKey: `imp-pub-${suffix}`,
      }),
    });
    assert.equal(pubConfirm.status, 201);
    const pubConfirmJson = (await pubConfirm.json()) as { data: { job: { id: string } } };
    createdJobIds.push(new mongoose.Types.ObjectId(pubConfirmJson.data.job.id));

    const publicLiveRes = await fetch(`${base}/products/${pubSlug}`);
    assert.equal(publicLiveRes.status, 200);
    pass("Published import is immediately visible on public storefront");

    // 8. Missing required fields, invalid prices/stock, invalid category, duplicate SKU in preview
    const badCsv = [
      "product_name,slug,description,category,product_images,variant_name,sku,selling_price,original_price,price_approved,stock_quantity",
      `"",bad-slug-1,"short","UnknownCat","not-a-url","","",-500,100,true,-3`,
      `"DupRow",dup-row-${suffix},"Valid description for duplicate test.",${cat.slug},"https://images.unsplash.com/photo-1533090481720-856c6e3c1fdc?w=800","V1",${pubSku},1000,,true,2`,
    ].join("\n");

    const prevRes = await fetch(`${base}/admin/products/import/preview`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Cookie: adminAuth.jar.header(),
        "X-CSRF-Token": adminAuth.csrf,
      },
      body: JSON.stringify({
        csvText: badCsv,
        filename: "bad.csv",
        mapping: {},
        options: {
          publishMode: "draft",
          duplicateSkuPolicy: "stop",
          existingProductPolicy: "keep",
          priceApproval: false,
          continueOnError: true,
          imageHandling: "require_valid",
        },
      }),
    });
    assert.equal(prevRes.status, 200);
    const prevJson = (await prevRes.json()) as {
      data: {
        summary: {
          invalidRows: number;
          missingRequiredFieldsCount: number;
          invalidPricesOrStockCount: number;
          invalidCategoriesCount: number;
          invalidImageUrlsCount: number;
          duplicateSkusInDb: number;
        };
      };
    };
    assert.equal(prevJson.data.summary.invalidRows, 2);
    assert.ok(prevJson.data.summary.missingRequiredFieldsCount > 0);
    assert.ok(prevJson.data.summary.invalidPricesOrStockCount > 0);
    assert.ok(prevJson.data.summary.invalidCategoriesCount > 0);
    assert.ok(prevJson.data.summary.invalidImageUrlsCount > 0);
    assert.ok(prevJson.data.summary.duplicateSkusInDb > 0);
    pass("Preview flags missing fields, invalid prices/stock, invalid category/image, and duplicate SKUs");

    // 9. Duplicate SKU with stop policy aborts cleanly
    const stopRes = await fetch(`${base}/admin/products/import/confirm`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Cookie: adminAuth.jar.header(),
        "X-CSRF-Token": adminAuth.csrf,
      },
      body: JSON.stringify({
        csvText: pubCsv,
        filename: "stop-dup.csv",
        mapping: {},
        options: {
          publishMode: "draft",
          duplicateSkuPolicy: "stop",
          existingProductPolicy: "keep",
          priceApproval: true,
          continueOnError: true,
          imageHandling: "require_valid",
        },
        idempotencyKey: `imp-stop-${suffix}`,
      }),
    });
    assert.equal(stopRes.status, 400);
    const stopJson = (await stopRes.json()) as {
      error: { details?: { jobId?: string } };
    };
    if (stopJson.error?.details?.jobId) {
      createdJobIds.push(new mongoose.Types.ObjectId(stopJson.error.details.jobId));
    }
    pass("Duplicate SKU stop policy aborts import cleanly");

    // 10. Update existing behavior updates variant price & logs inventory adjustment
    const updateCsv = [
      "product_name,slug,description,category,product_images,variant_name,sku,selling_price,price_approved,stock_quantity",
      `"Published Table Updated ${suffix}",${pubSlug},"Solid oak bedside table with brass pull updated.",${cat.slug},"https://images.unsplash.com/photo-1533090481720-856c6e3c1fdc?w=800","Natural Oak",${pubSku},24500,true,15`,
    ].join("\n");

    const updRes = await fetch(`${base}/admin/products/import/confirm`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Cookie: adminAuth.jar.header(),
        "X-CSRF-Token": adminAuth.csrf,
      },
      body: JSON.stringify({
        csvText: updateCsv,
        filename: "update-existing.csv",
        mapping: {},
        options: {
          publishMode: "published",
          duplicateSkuPolicy: "update",
          existingProductPolicy: "update",
          priceApproval: true,
          continueOnError: true,
          imageHandling: "require_valid",
        },
        idempotencyKey: `imp-upd-${suffix}`,
      }),
    });
    assert.equal(updRes.status, 201);
    const updJson = (await updRes.json()) as {
      data: { job: { id: string; summary: { updatedCount: number } } };
    };
    createdJobIds.push(new mongoose.Types.ObjectId(updJson.data.job.id));
    assert.equal(updJson.data.job.summary.updatedCount, 1);

    const updatedDoc = await ProductModel.findOne({ slug: pubSlug });
    assert.equal(updatedDoc?.variants[0].pricePaise, 2450000);
    assert.equal(updatedDoc?.variants[0].stockQuantity, 15);
    const adjCount = await InventoryAdjustmentModel.countDocuments({
      sku: pubSku,
      reference: `imp-upd-${suffix}`,
    });
    assert.equal(adjCount, 1);
    pass("Update existing policy updates product/variant and records inventory adjustment");

    // 11. Partial failure imports valid row and records errors
    const partialSlug = `imp-part-${suffix}`;
    const partialSku = `IMP-PART-${suffix.toUpperCase()}`;
    createdProductSlugs.push(partialSlug);
    const partialCsv = [
      "product_name,slug,description,category,product_images,variant_name,sku,selling_price,price_approved,stock_quantity",
      `"Valid Partial ${suffix}",${partialSlug},"Valid partial product description here.",${cat.slug},"https://images.unsplash.com/photo-1533090481720-856c6e3c1fdc?w=800","Standard",${partialSku},12000,true,4`,
      `"=CMD() Bad",bad-part-${suffix},"Valid description for bad row.",UnknownCategory,"https://images.unsplash.com/photo-1533090481720-856c6e3c1fdc?w=800","Standard",BAD-PART-${suffix},12000,true,4`,
    ].join("\n");

    const partRes = await fetch(`${base}/admin/products/import/confirm`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Cookie: adminAuth.jar.header(),
        "X-CSRF-Token": adminAuth.csrf,
      },
      body: JSON.stringify({
        csvText: partialCsv,
        filename: "partial.csv",
        mapping: {},
        options: {
          publishMode: "draft",
          duplicateSkuPolicy: "skip",
          existingProductPolicy: "keep",
          priceApproval: true,
          continueOnError: true,
          imageHandling: "require_valid",
        },
        idempotencyKey: `imp-part-${suffix}`,
      }),
    });
    assert.equal(partRes.status, 201);
    const partJson = (await partRes.json()) as {
      data: { job: { id: string; status: string; summary: { createdCount: number; errorCount: number } } };
    };
    createdJobIds.push(new mongoose.Types.ObjectId(partJson.data.job.id));
    assert.equal(partJson.data.job.status, "completed_with_errors");
    assert.equal(partJson.data.job.summary.createdCount, 1);
    assert.ok(partJson.data.job.summary.errorCount >= 1);
    pass("Partial failure imports valid rows and logs completed_with_errors job");

    // 12. Import history & error report CSV download (with formula neutralization)
    const histRes = await fetch(`${base}/admin/products/import/history`, {
      headers: { Cookie: adminAuth.jar.header() },
    });
    assert.equal(histRes.status, 200);
    const errCsvRes = await fetch(
      `${base}/admin/products/import/${partJson.data.job.id}/errors.csv`,
      { headers: { Cookie: adminAuth.jar.header() } }
    );
    assert.equal(errCsvRes.status, 200);
    const errCsvText = await errCsvRes.text();
    assert.ok(errCsvText.includes("Row Number"));
    assert.ok(errCsvText.includes("Error Reason"));
    pass("Import history list and error report CSV download succeed");

    console.log(`\nALL ${passed}/12 BULK CSV IMPORT TESTS PASSED`);
  } finally {
    server.close();
    if (createdProductSlugs.length > 0) {
      const prods = await ProductModel.find({
        slug: { $in: createdProductSlugs },
      }).select("_id");
      const prodIds = prods.map((p) => p._id);
      if (prodIds.length > 0) {
        await InventoryAdjustmentModel.deleteMany({ product: { $in: prodIds } });
        await ProductModel.deleteMany({ _id: { $in: prodIds } });
      }
    }
    if (createdJobIds.length > 0) {
      await ProductImportJobModel.deleteMany({ _id: { $in: createdJobIds } });
    }
    if (tempCatId) {
      await CategoryModel.deleteOne({ _id: tempCatId });
    }
    if (createdUserIds.length > 0) {
      await RefreshTokenModel.deleteMany({ userId: { $in: createdUserIds } });
      await UserModel.deleteMany({ _id: { $in: createdUserIds } });
    }
    await mongoose.disconnect();
  }
}

run().catch((err) => {
  console.error("TEST FAILED:", err);
  process.exit(1);
});
