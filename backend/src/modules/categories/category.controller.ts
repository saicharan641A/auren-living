import type { Request, Response } from "express";
import { asyncHandler } from "../../utils/asyncHandler.js";
import { listPublicCategories } from "./category.service.js";
import type { ListCategoriesQuery } from "./category.validator.js";

export const getCategories = asyncHandler(async (_req: Request, res: Response) => {
  const query = (res.locals.validated?.query || {}) as ListCategoriesQuery;
  const categories = await listPublicCategories(query);

  res.status(200).json({
    success: true,
    data: { categories },
  });
});
