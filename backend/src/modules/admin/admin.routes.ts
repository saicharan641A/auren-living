import express, { Router } from "express";
import { requireAdmin } from "../../middleware/auth.js";
import { csrfProtection } from "../../middleware/csrf.js";
import { validateRequest } from "../../middleware/validate.js";
import { getAdminProfile } from "./admin.controller.js";
import { adminCustomersRouter } from "./adminCustomers.routes.js";
import { adminDashboardRouter } from "./adminDashboard.routes.js";
import { adminInventoryRouter } from "./adminInventory.routes.js";
import { adminOrdersRouter } from "./adminOrders.routes.js";
import { adminStoreConfigRouter } from "./adminStoreConfig.routes.js";
import {
  getAdminCategories,
  getAdminProduct,
  getAdminProducts,
  patchAdminCategory,
  patchAdminCategoryStatus,
  patchAdminProduct,
  patchAdminProductStatus,
  postAdminCategory,
  postAdminProduct,
  postAdminProductDuplicate,
  postAdminProductImageUpload,
  removeAdminCategory,
} from "./adminCatalog.controller.js";
import {
  adminCategoryStatusSchema,
  adminCreateCategorySchema,
  adminCreateProductSchema,
  adminListCategoriesQuerySchema,
  adminListProductsQuerySchema,
  adminProductStatusSchema,
  adminUpdateCategorySchema,
  adminUpdateProductSchema,
  categoryIdParamsSchema,
  productIdParamsSchema,
} from "./adminCatalog.validator.js";
import {
  getProductImportErrorsCsv,
  getProductImportHistory,
  getProductImportTemplate,
  postProductImportConfirm,
  postProductImportParse,
  postProductImportPreview,
} from "./adminProductImport.controller.js";
import {
  confirmImportBodySchema,
  importHistoryQuerySchema,
  importJobIdParamsSchema,
  previewImportBodySchema,
} from "./adminProductImport.validator.js";

export const adminRouter = Router();

// All routes under /api/v1/admin require an active authenticated admin account.
adminRouter.use(...requireAdmin);

adminRouter.get("/me", getAdminProfile);
adminRouter.use("/inventory", adminInventoryRouter);
adminRouter.use("/orders", adminOrdersRouter);
adminRouter.use("/store-config", adminStoreConfigRouter);
adminRouter.use("/customers", adminCustomersRouter);
adminRouter.use("/dashboard", adminDashboardRouter);

// Admin Category Management
adminRouter.get(
  "/categories",
  validateRequest({ query: adminListCategoriesQuerySchema }),
  getAdminCategories
);

adminRouter.post(
  "/categories",
  csrfProtection(),
  validateRequest({ body: adminCreateCategorySchema }),
  postAdminCategory
);

adminRouter.patch(
  "/categories/:categoryId",
  csrfProtection(),
  validateRequest({ params: categoryIdParamsSchema, body: adminUpdateCategorySchema }),
  patchAdminCategory
);

adminRouter.patch(
  "/categories/:categoryId/status",
  csrfProtection(),
  validateRequest({ params: categoryIdParamsSchema, body: adminCategoryStatusSchema }),
  patchAdminCategoryStatus
);

adminRouter.delete(
  "/categories/:categoryId",
  csrfProtection(),
  validateRequest({ params: categoryIdParamsSchema }),
  removeAdminCategory
);

// Admin Product Management
adminRouter.get(
  "/products",
  validateRequest({ query: adminListProductsQuerySchema }),
  getAdminProducts
);

adminRouter.post(
  "/products",
  csrfProtection(),
  validateRequest({ body: adminCreateProductSchema }),
  postAdminProduct
);

// Bulk CSV Product Import (must be mounted before /products/:productId)
adminRouter.get("/products/import/template", getProductImportTemplate);

adminRouter.post(
  "/products/import/parse",
  csrfProtection(),
  express.raw({
    type: ["text/csv", "application/csv", "application/vnd.ms-excel", "text/plain"],
    limit: "5mb",
  }),
  postProductImportParse
);

adminRouter.post(
  "/products/import/preview",
  csrfProtection(),
  express.json({ limit: "6mb" }),
  validateRequest({ body: previewImportBodySchema }),
  postProductImportPreview
);

adminRouter.post(
  "/products/import/confirm",
  csrfProtection(),
  express.json({ limit: "6mb" }),
  validateRequest({ body: confirmImportBodySchema }),
  postProductImportConfirm
);

adminRouter.get(
  "/products/import/history",
  validateRequest({ query: importHistoryQuerySchema }),
  getProductImportHistory
);

adminRouter.get(
  "/products/import/:jobId/errors.csv",
  validateRequest({ params: importJobIdParamsSchema }),
  getProductImportErrorsCsv
);

adminRouter.get(
  "/products/:productId",
  validateRequest({ params: productIdParamsSchema }),
  getAdminProduct
);

adminRouter.patch(
  "/products/:productId",
  csrfProtection(),
  validateRequest({ params: productIdParamsSchema, body: adminUpdateProductSchema }),
  patchAdminProduct
);

adminRouter.post(
  "/products/upload-image",
  csrfProtection(),
  express.raw({ type: ["image/jpeg", "image/png", "image/webp"], limit: "5mb" }),
  postAdminProductImageUpload
);

adminRouter.post(
  "/products/:productId/duplicate",
  csrfProtection(),
  validateRequest({ params: productIdParamsSchema }),
  postAdminProductDuplicate
);

adminRouter.patch(
  "/products/:productId/status",
  csrfProtection(),
  validateRequest({ params: productIdParamsSchema, body: adminProductStatusSchema }),
  patchAdminProductStatus
);
