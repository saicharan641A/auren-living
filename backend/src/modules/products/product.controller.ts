import type { Request, Response } from "express";
import { asyncHandler } from "../../utils/asyncHandler.js";
import { getProductByIdOrSlug, listProducts } from "./product.service.js";
import type {
  ListProductsQuery,
  ProductDetailParams,
  ProductDetailQuery,
} from "./product.validator.js";

export const getProducts = asyncHandler(async (_req: Request, res: Response) => {
  const query = res.locals.validated?.query as ListProductsQuery;
  const result = await listProducts(query);

  res.status(200).json({
    success: true,
    data: result,
  });
});

export const getProductDetail = asyncHandler(async (_req: Request, res: Response) => {
  const params = res.locals.validated?.params as ProductDetailParams;
  const query = (res.locals.validated?.query || { relatedLimit: 4 }) as ProductDetailQuery;

  const result = await getProductByIdOrSlug(params.idOrSlug, query.relatedLimit);

  res.status(200).json({
    success: true,
    data: result,
  });
});
