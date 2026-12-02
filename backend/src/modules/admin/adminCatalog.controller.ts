import type { Request, Response } from "express";
import { asyncHandler } from "../../utils/asyncHandler.js";
import {
  createAdminCategory,
  createAdminProduct,
  deleteAdminCategory,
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
