import { Router } from "express";
import { validateRequest } from "../../middleware/validate.js";
import { getProductDetail, getProducts } from "./product.controller.js";
import {
  listProductsQuerySchema,
  productDetailParamsSchema,
  productDetailQuerySchema,
} from "./product.validator.js";

export const productRouter = Router();

productRouter.get(
  "/",
  validateRequest({ query: listProductsQuerySchema }),
  getProducts
);

productRouter.get(
  "/:idOrSlug",
  validateRequest({
    params: productDetailParamsSchema,
    query: productDetailQuerySchema,
  }),
  getProductDetail
);
