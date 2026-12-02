import { asyncHandler } from "../../utils/asyncHandler.js";
import { getProductByIdOrSlug, listProducts } from "./product.service.js";
export const getProducts = asyncHandler(async (_req, res) => {
    const query = res.locals.validated?.query;
    const result = await listProducts(query);
    res.status(200).json({
        success: true,
        data: result,
    });
});
export const getProductDetail = asyncHandler(async (_req, res) => {
    const params = res.locals.validated?.params;
    const query = (res.locals.validated?.query || { relatedLimit: 4 });
    const result = await getProductByIdOrSlug(params.idOrSlug, query.relatedLimit);
    res.status(200).json({
        success: true,
        data: result,
    });
});
