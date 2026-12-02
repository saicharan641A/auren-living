import type { Request, Response } from "express";
import { asyncHandler } from "../../utils/asyncHandler.js";
import { searchCatalog } from "./search.service.js";
import type { SearchQuery } from "./search.validator.js";

export const getSearchResults = asyncHandler(async (_req: Request, res: Response) => {
  const query = res.locals.validated?.query as SearchQuery;
  const result = await searchCatalog(query);

  res.status(200).json({
    success: true,
    data: result,
  });
});
