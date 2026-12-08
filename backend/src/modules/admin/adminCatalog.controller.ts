import crypto from "node:crypto";
import fs from "node:fs/promises";
import path from "node:path";
import type { Request, Response } from "express";
import { ApiError } from "../../utils/apiError.js";
import { asyncHandler } from "../../utils/asyncHandler.js";
import {
  createAdminCategory,
  createAdminProduct,
  deleteAdminCategory,
  duplicateAdminProduct,
  getAdminProductById,
  listAdminCategories,
  listAdminProducts,
  updateAdminCategory,
  updateAdminCategoryStatus,
  updateAdminProduct,
  updateAdminProductStatus,
} from "./adminCatalog.service.js";
import type {
  AdminCategoryStatusInput,
  AdminCreateCategoryInput,
  AdminCreateProductInput,
  AdminListCategoriesQuery,
  AdminListProductsQuery,
  AdminProductStatusInput,
  AdminUpdateCategoryInput,
  AdminUpdateProductInput,
} from "./adminCatalog.validator.js";

export const getAdminCategories = asyncHandler(async (_req: Request, res: Response) => {
  const query = res.locals.validated?.query as AdminListCategoriesQuery;
  const data = await listAdminCategories(query);

  res.status(200).json({
    success: true,
    data,
  });
});

export const postAdminCategory = asyncHandler(async (_req: Request, res: Response) => {
  const input = res.locals.validated?.body as AdminCreateCategoryInput;
  const category = await createAdminCategory(input);

  res.status(201).json({
    success: true,
    data: { category },
  });
});

export const patchAdminCategory = asyncHandler(async (_req: Request, res: Response) => {
  const { categoryId } = res.locals.validated?.params as { categoryId: string };
  const input = res.locals.validated?.body as AdminUpdateCategoryInput;
  const category = await updateAdminCategory(categoryId, input);

  res.status(200).json({
    success: true,
    data: { category },
  });
});

export const patchAdminCategoryStatus = asyncHandler(
  async (_req: Request, res: Response) => {
    const { categoryId } = res.locals.validated?.params as { categoryId: string };
    const { isActive } = res.locals.validated?.body as AdminCategoryStatusInput;
    const category = await updateAdminCategoryStatus(categoryId, isActive);

    res.status(200).json({
      success: true,
      data: { category },
    });
  }
);

export const removeAdminCategory = asyncHandler(async (_req: Request, res: Response) => {
  const { categoryId } = res.locals.validated?.params as { categoryId: string };
  await deleteAdminCategory(categoryId);

  res.status(200).json({
    success: true,
    message: "Category deleted",
  });
});

export const getAdminProducts = asyncHandler(async (_req: Request, res: Response) => {
  const query = res.locals.validated?.query as AdminListProductsQuery;
  const data = await listAdminProducts(query);

  res.status(200).json({
    success: true,
    data,
  });
});

export const getAdminProduct = asyncHandler(async (_req: Request, res: Response) => {
  const { productId } = res.locals.validated?.params as { productId: string };
  const product = await getAdminProductById(productId);

  res.status(200).json({
    success: true,
    data: { product },
  });
});

export const postAdminProduct = asyncHandler(async (_req: Request, res: Response) => {
  const input = res.locals.validated?.body as AdminCreateProductInput;
  const product = await createAdminProduct(input);

  res.status(201).json({
    success: true,
    data: { product },
  });
});

export const patchAdminProduct = asyncHandler(async (_req: Request, res: Response) => {
  const { productId } = res.locals.validated?.params as { productId: string };
  const input = res.locals.validated?.body as AdminUpdateProductInput;
  const product = await updateAdminProduct(productId, input);

  res.status(200).json({
    success: true,
    data: { product },
  });
});

export const patchAdminProductStatus = asyncHandler(
  async (_req: Request, res: Response) => {
    const { productId } = res.locals.validated?.params as { productId: string };
    const input = res.locals.validated?.body as AdminProductStatusInput;
    const product = await updateAdminProductStatus(productId, input);

    res.status(200).json({
      success: true,
      data: { product },
    });
  }
);

export const postAdminProductDuplicate = asyncHandler(
  async (_req: Request, res: Response) => {
    const { productId } = res.locals.validated?.params as { productId: string };
    const product = await duplicateAdminProduct(productId);

    res.status(201).json({
      success: true,
      data: { product },
    });
  }
);

function detectImageExtension(buf: Buffer): { ext: "jpg" | "png" | "webp"; mime: string } | null {
  if (buf.length < 12) return null;
  if (buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) {
    return { ext: "jpg", mime: "image/jpeg" };
  }
  if (buf[0] === 0x89 && buf[1] === 0x50 && buf[2] === 0x4e && buf[3] === 0x47) {
    return { ext: "png", mime: "image/png" };
  }
  if (
    buf.subarray(0, 4).toString("ascii") === "RIFF" &&
    buf.subarray(8, 12).toString("ascii") === "WEBP"
  ) {
    return { ext: "webp", mime: "image/webp" };
  }
  return null;
}

export const postAdminProductImageUpload = asyncHandler(
  async (req: Request, res: Response) => {
    if (!Buffer.isBuffer(req.body) || req.body.length === 0) {
      throw ApiError.badRequest(
        "Binary image payload (JPEG, PNG, or WebP) is required",
        "INVALID_IMAGE_UPLOAD"
      );
    }

    const detected = detectImageExtension(req.body);
    if (!detected) {
      throw ApiError.badRequest(
        "Only valid JPEG, PNG, or WebP images are permitted",
        "UNSUPPORTED_IMAGE_TYPE"
      );
    }

    const cloudName = process.env.CLOUDINARY_CLOUD_NAME?.trim();
    const apiKey = process.env.CLOUDINARY_API_KEY?.trim();
    const apiSecret = process.env.CLOUDINARY_API_SECRET?.trim();

    if (cloudName && apiKey && apiSecret) {
      const timestamp = String(Math.floor(Date.now() / 1000));
      const folder = "auren-living/products";
      const signature = crypto
        .createHash("sha1")
        .update(`folder=${folder}&timestamp=${timestamp}${apiSecret}`)
        .digest("hex");

      const form = new FormData();
      form.append(
        "file",
        new Blob([new Uint8Array(req.body)], { type: detected.mime }),
        `product.${detected.ext}`
      );
      form.append("api_key", apiKey);
      form.append("timestamp", timestamp);
      form.append("folder", folder);
      form.append("signature", signature);

      const uploadRes = await fetch(
        `https://api.cloudinary.com/v1_1/${encodeURIComponent(cloudName)}/image/upload`,
        { method: "POST", body: form }
      );
      const uploadJson = (await uploadRes.json()) as { secure_url?: string };
      if (!uploadRes.ok || !uploadJson.secure_url) {
        throw new ApiError(502, "IMAGE_UPLOAD_FAILED", "Cloudinary upload failed");
      }

      res.status(201).json({
        success: true,
        data: { url: uploadJson.secure_url, storage: "cloudinary" },
      });
      return;
    }

    const uploadDir = path.resolve("uploads", "products");
    await fs.mkdir(uploadDir, { recursive: true });
    const filename = `${crypto.randomUUID()}.${detected.ext}`;
    await fs.writeFile(path.join(uploadDir, filename), req.body);

    const origin = `${req.protocol}://${req.get("host") || "localhost:8000"}`;
    res.status(201).json({
      success: true,
      data: {
        url: `${origin}/uploads/products/${filename}`,
        storage: "local",
      },
    });
  }
);
