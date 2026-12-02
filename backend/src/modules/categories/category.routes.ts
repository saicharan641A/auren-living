import { Router } from "express";
import { validateRequest } from "../../middleware/validate.js";
import { getCategories } from "./category.controller.js";
import { listCategoriesQuerySchema } from "./category.validator.js";

export const categoryRouter = Router();

categoryRouter.get(
  "/",
  validateRequest({ query: listCategoriesQuerySchema }),
  getCategories
);
