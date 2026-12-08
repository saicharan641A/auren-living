import dns from "node:dns";

dns.setServers(["8.8.8.8", "8.8.4.4"]);

import "dotenv/config";
import assert from "node:assert/strict";
import crypto from "node:crypto";
import fs from "node:fs/promises";
import type { AddressInfo } from "node:net";
import path from "node:path";
import bcrypt from "bcryptjs";
import mongoose from "mongoose";
import { app } from "../app.js";
import { BCRYPT_SALT_ROUNDS } from "../config/auth.js";
import { connectDB } from "../config/db.js";
import { RefreshTokenModel } from "../modules/auth/refreshToken.model.js";
import { UserModel } from "../modules/auth/user.model.js";
import { CategoryModel } from "../modules/categories/category.model.js";
import { ProductModel } from "../modules/products/product.model.js";

if (process.env.NODE_ENV === "production") {
  console.error("Refusing to run testAdminProductManagement in production");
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

async function loginJar(
  base: string,
  email: string,
  password: string
): Promise<{ jar: CookieJar; csrf: string }> {
  const jar = new CookieJar();
  const csrfRes = await fetch(`${base}/auth/csrf`);
  jar.ingest(csrfRes);
  const csrf = jar.get("auren_csrf") || "";
  assert.ok(csrf.length > 0, "CSRF cookie must be issued");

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
  assert.equal(loginRes.status, 200, `Login failed for ${email}`);
  return { jar, csrf: jar.get("auren_csrf") || csrf };
}

// Minimal valid 1x1 PNG buffer (magic bytes 89 50 4E 47 0D 0A 1A 0A)
const VALID_1X1_PNG = Buffer.from(
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=",
  "base64"
);

async function run(): Promise<void> {
  await connectDB();
  assert.equal(
    mongoose.connection.name,
    "auren_living_demo",
    "Must run against auren_living_demo"
  );

  const suffix = crypto.randomBytes(4).toString("hex").toLowerCase();
  const createdUserIds: mongoose.Types.ObjectId[] = [];
  const createdProductIds: mongoose.Types.ObjectId[] = [];
  const uploadedLocalFiles: string[] = [];
  let tempCatId: mongoose.Types.ObjectId | null = null;

  const server = app.listen(0);
  const { port } = server.address() as AddressInfo;
  const origin = `http://127.0.0.1:${port}`;
  const base = `${origin}/api/v1`;

  let passed = 0;
  const pass = (label: string) => {
    passed += 1;
    console.log(`PASS [${passed}/15]: ${label}`);
  };

  try {
    const pw = "ProdTest!2026";
    const pwHash = await bcrypt.hash(pw, BCRYPT_SALT_ROUNDS);

    const adminUser = await UserModel.create({
      firstName: "Prod",
      lastName: "Admin",
      email: `prod.admin.${suffix}@example.com`,
      passwordHash: pwHash,
      role: "admin",
      isActive: true,
    });
    createdUserIds.push(adminUser._id);

    const custUser = await UserModel.create({
      firstName: "Prod",
      lastName: "Customer",
      email: `prod.cust.${suffix}@example.com`,
      passwordHash: pwHash,
      role: "customer",
      isActive: true,
    });
    createdUserIds.push(custUser._id);

    const cat = await CategoryModel.create({
      name: `Test Seating ${suffix}`,
      slug: `test-seating-${suffix}`,
      description: "Temporary test category",
      image: "https://images.unsplash.com/photo-1567538096630-e0c55bd6374c?w=800",
      isActive: true,
    });
    tempCatId = cat._id;

    // 1. Unauthenticated access rejected
    const unauthGet = await fetch(`${base}/admin/products`);
    assert.equal(unauthGet.status, 401);
    pass("Unauthenticated GET /admin/products returns 401");

    // 2. Customer role rejected with 403
    const custAuth = await loginJar(base, custUser.email, pw);
    const custCreate = await fetch(`${base}/admin/products`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Cookie: custAuth.jar.header(),
        "X-CSRF-Token": custAuth.csrf,
      },
      body: JSON.stringify({}),
    });
    assert.equal(custCreate.status, 403);
    pass("Customer role POST /admin/products returns 403");

    // 3. Admin login succeeds
    const adminAuth = await loginJar(base, adminUser.email, pw);
    pass("Admin login and CSRF session established");

    // 4. Valid PNG binary upload succeeds and is served via /uploads
    const uploadRes = await fetch(`${base}/admin/products/upload-image`, {
      method: "POST",
      headers: {
        "Content-Type": "image/png",
        Cookie: adminAuth.jar.header(),
        "X-CSRF-Token": adminAuth.csrf,
      },
      body: VALID_1X1_PNG,
    });
    assert.equal(uploadRes.status, 201, "Image upload should return 201");
    const uploadJson = (await uploadRes.json()) as {
      success: boolean;
      data: { url: string; storage: string };
    };
    assert.equal(uploadJson.success, true);
    assert.ok(uploadJson.data.url.includes("/uploads/products/"));
    const uploadedFilename = path.basename(new URL(uploadJson.data.url).pathname);
    uploadedLocalFiles.push(path.resolve("uploads", "products", uploadedFilename));

    const staticUrl = `${origin}/uploads/products/${uploadedFilename}`;
    const staticRes = await fetch(staticUrl);
    assert.equal(staticRes.status, 200);
    pass("Valid PNG upload returns URL and static /uploads route serves 200");

    // 5. Invalid binary payload / unsupported mime rejected
    const badUploadRes = await fetch(`${base}/admin/products/upload-image`, {
      method: "POST",
      headers: {
        "Content-Type": "text/plain",
        Cookie: adminAuth.jar.header(),
        "X-CSRF-Token": adminAuth.csrf,
      },
      body: "not-an-image",
    });
    assert.ok(
      badUploadRes.status === 400 || badUploadRes.status === 415,
      `Expected 400/415, got ${badUploadRes.status}`
    );
    pass("Unsupported image upload rejected");

    // 6. Create draft product with 2 variants, weight, seo, colorName
    const primarySlug = `teak-bench-${suffix}`;
    const primarySku = `AUR-BN-${suffix.toUpperCase()}-01`;
    const secondarySku = `AUR-BN-${suffix.toUpperCase()}-02`;

    const createRes = await fetch(`${base}/admin/products`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Cookie: adminAuth.jar.header(),
        "X-CSRF-Token": adminAuth.csrf,
      },
      body: JSON.stringify({
        name: `Teak Bench ${suffix}`,
        slug: primarySlug,
        subtitle: "Crafted solid teak entryway bench",
        description: "Handcrafted solid Burma teak entryway bench with mortise-and-tenon joinery.",
        category: String(cat._id),
        images: [uploadJson.data.url],
        materials: ["Solid Teak", "Natural Wax"],
        dimensions: "140 cm W x 40 cm D x 45 cm H",
        weight: "18.5 kg",
        specs: { Joinery: "Mortise & Tenon", Seating: "2 Adults" },
        seo: {
          metaTitle: `Teak Bench ${suffix} | AUREN LIVING`,
          metaDescription: "Solid teak bench handcrafted in Jodhpur.",
        },
        origin: "Jodhpur, Rajasthan",
        leadTime: "2-3 weeks",
        isPublished: false,
        isActive: true,
        variants: [
          {
            variantId: "natural-teak",
            sku: primarySku,
            name: "Natural Teak",
            colorName: "Warm Honey Teak",
            hex: "#B08D57",
            pricePaise: 2499000,
            originalPricePaise: 2999000,
            isPriceApproved: true,
            stockQuantity: 6,
            isActive: true,
          },
          {
            variantId: "smoked-walnut",
            sku: secondarySku,
            name: "Smoked Walnut",
            colorName: "Deep Smoked Walnut",
            hex: "#4A3728",
            pricePaise: null,
            originalPricePaise: null,
            isPriceApproved: false,
            stockQuantity: 2,
            isActive: true,
          },
        ],
      }),
    });
    assert.equal(createRes.status, 201, "Product create should return 201");
    const createJson = (await createRes.json()) as {
      data: {
        product: {
          id: string;
          weight?: string;
          seo?: { metaTitle?: string };
          variants: Array<{ pricePaise: number | null; colorName?: string }>;
        };
      };
    };
    const productId = createJson.data.product.id;
    createdProductIds.push(new mongoose.Types.ObjectId(productId));
    assert.equal(createJson.data.product.weight, "18.5 kg");
    assert.equal(
      createJson.data.product.seo?.metaTitle,
      `Teak Bench ${suffix} | AUREN LIVING`
    );
    assert.equal(createJson.data.product.variants[0].pricePaise, 2499000);
    assert.equal(createJson.data.product.variants[0].colorName, "Warm Honey Teak");
    pass("Create draft product stores exact integer paise, weight, seo, and colorName");

    // 7. Duplicate SKU rejected with 409
    const dupSkuRes = await fetch(`${base}/admin/products`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Cookie: adminAuth.jar.header(),
        "X-CSRF-Token": adminAuth.csrf,
      },
      body: JSON.stringify({
        name: `Dup SKU Bench ${suffix}`,
        slug: `dup-sku-bench-${suffix}`,
        description: "Duplicate SKU test description.",
        category: String(cat._id),
        images: [uploadJson.data.url],
        variants: [
          {
            variantId: "v1",
            sku: primarySku,
            name: "Natural",
            hex: "#B08D57",
            pricePaise: null,
            originalPricePaise: null,
            isPriceApproved: false,
            stockQuantity: 1,
            isActive: true,
          },
        ],
      }),
    });
    assert.equal(dupSkuRes.status, 409);
    pass("Duplicate SKU rejected with 409");

    // 8. Duplicate slug rejected with 409
    const dupSlugRes = await fetch(`${base}/admin/products`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Cookie: adminAuth.jar.header(),
        "X-CSRF-Token": adminAuth.csrf,
      },
      body: JSON.stringify({
        name: `Dup Slug Bench ${suffix}`,
        slug: primarySlug,
        description: "Duplicate slug test description.",
        category: String(cat._id),
        images: [uploadJson.data.url],
        variants: [
          {
            variantId: "v1",
            sku: `AUR-UNIQ-${suffix.toUpperCase()}`,
            name: "Natural",
            hex: "#B08D57",
            pricePaise: null,
            originalPricePaise: null,
            isPriceApproved: false,
            stockQuantity: 1,
            isActive: true,
          },
        ],
      }),
    });
    assert.equal(dupSlugRes.status, 409);
    pass("Duplicate slug rejected with 409");

    // 9. Draft product hidden from public storefront
    const draftPublicRes = await fetch(`${base}/products/${primarySlug}`);
    assert.equal(draftPublicRes.status, 404);
    pass("Draft product is hidden from public storefront (404)");

    // 10. Publish product -> visible on public storefront
    const publishRes = await fetch(`${base}/admin/products/${productId}/status`, {
      method: "PATCH",
      headers: {
        "Content-Type": "application/json",
        Cookie: adminAuth.jar.header(),
        "X-CSRF-Token": adminAuth.csrf,
      },
      body: JSON.stringify({ isPublished: true }),
    });
    assert.equal(publishRes.status, 200);
    const pubPublicRes = await fetch(`${base}/products/${primarySlug}`);
    assert.equal(pubPublicRes.status, 200);
    pass("Publishing product makes it visible on public storefront");

    // 11. Edit product updates fields cleanly
    const patchRes = await fetch(`${base}/admin/products/${productId}`, {
      method: "PATCH",
      headers: {
        "Content-Type": "application/json",
        Cookie: adminAuth.jar.header(),
        "X-CSRF-Token": adminAuth.csrf,
      },
      body: JSON.stringify({
        name: `Teak Bench Updated ${suffix}`,
        weight: "19.0 kg",
      }),
    });
    assert.equal(patchRes.status, 200);
    const patchJson = (await patchRes.json()) as {
      data: { product: { name: string; weight?: string } };
    };
    assert.equal(patchJson.data.product.name, `Teak Bench Updated ${suffix}`);
    assert.equal(patchJson.data.product.weight, "19.0 kg");
    pass("Edit product updates name and weight");

    // 12. Duplicate product creates unapproved draft clone with unique slug/SKUs & 0 stock
    const cloneRes = await fetch(`${base}/admin/products/${productId}/duplicate`, {
      method: "POST",
      headers: {
        Cookie: adminAuth.jar.header(),
        "X-CSRF-Token": adminAuth.csrf,
      },
    });
    assert.equal(cloneRes.status, 201);
    const cloneJson = (await cloneRes.json()) as {
      data: {
        product: {
          id: string;
          slug: string;
          isPublished: boolean;
          variants: Array<{
            sku: string;
            isPriceApproved: boolean;
            pricePaise: number | null;
            stockQuantity: number;
          }>;
        };
      };
    };
    createdProductIds.push(new mongoose.Types.ObjectId(cloneJson.data.product.id));
    assert.equal(cloneJson.data.product.isPublished, false);
    assert.notEqual(cloneJson.data.product.slug, primarySlug);
    assert.notEqual(cloneJson.data.product.variants[0].sku, primarySku);
    assert.equal(cloneJson.data.product.variants[0].isPriceApproved, false);
    assert.equal(cloneJson.data.product.variants[0].pricePaise, null);
    assert.equal(cloneJson.data.product.variants[0].stockQuantity, 0);
    pass("Duplicate product creates unapproved draft clone with unique slug/SKUs and 0 stock");

    // 13. Archive product hides from public storefront
    const archiveRes = await fetch(`${base}/admin/products/${productId}/status`, {
      method: "PATCH",
      headers: {
        "Content-Type": "application/json",
        Cookie: adminAuth.jar.header(),
        "X-CSRF-Token": adminAuth.csrf,
      },
      body: JSON.stringify({ isActive: false, isPublished: false }),
    });
    assert.equal(archiveRes.status, 200);
    const archivedPublicRes = await fetch(`${base}/products/${primarySlug}`);
    assert.equal(archivedPublicRes.status, 404);
    pass("Archive product hides it from public storefront");

    // 14. Restore product restores storefront visibility
    const restoreRes = await fetch(`${base}/admin/products/${productId}/status`, {
      method: "PATCH",
      headers: {
        "Content-Type": "application/json",
        Cookie: adminAuth.jar.header(),
        "X-CSRF-Token": adminAuth.csrf,
      },
      body: JSON.stringify({ isActive: true, isPublished: true }),
    });
    assert.equal(restoreRes.status, 200);
    const restoredPublicRes = await fetch(`${base}/products/${primarySlug}`);
    assert.equal(restoredPublicRes.status, 200);
    pass("Restore product re-enables public storefront visibility");

    // 15. Admin product search lists the created product
    const listRes = await fetch(
      `${base}/admin/products?q=${encodeURIComponent(suffix)}`,
      {
        headers: { Cookie: adminAuth.jar.header() },
      }
    );
    assert.equal(listRes.status, 200);
    const listJson = (await listRes.json()) as {
      data: { items: Array<{ id: string }> };
    };
    assert.ok(listJson.data.items.some((p) => p.id === productId));
    pass("Admin product search finds newly created product");

    console.log(`\nALL ${passed}/15 ADMIN PRODUCT MANAGEMENT TESTS PASSED`);
  } finally {
    server.close();
    if (createdProductIds.length > 0) {
      await ProductModel.deleteMany({ _id: { $in: createdProductIds } });
    }
    if (tempCatId) {
      await CategoryModel.deleteOne({ _id: tempCatId });
    }
    if (createdUserIds.length > 0) {
      await RefreshTokenModel.deleteMany({ userId: { $in: createdUserIds } });
      await UserModel.deleteMany({ _id: { $in: createdUserIds } });
    }
    for (const filePath of uploadedLocalFiles) {
      await fs.unlink(filePath).catch(() => undefined);
    }
    await mongoose.disconnect();
  }
}

run().catch((err) => {
  console.error("TEST FAILED:", err);
  process.exit(1);
});
