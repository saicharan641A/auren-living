import { Router } from "express";
import { validateRequest } from "../../middleware/validate.js";
import { getSearchResults } from "./search.controller.js";
import { searchQuerySchema } from "./search.validator.js";

export const searchRouter = Router();

searchRouter.get(
  "/",
  validateRequest({ query: searchQuerySchema }),
  getSearchResults
);
