import { Router } from "express";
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

adminRouter.patch(
  "/products/:productId/status",
  csrfProtection(),
  validateRequest({ params: productIdParamsSchema, body: adminProductStatusSchema }),
  patchAdminProductStatus
);
