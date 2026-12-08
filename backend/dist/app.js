import path from "node:path";
import express from "express";
import cors from "cors";
import helmet from "helmet";
import cookieParser from "cookie-parser";
import mongoose from "mongoose";
import { createCorsOptions } from "./config/cors.js";
import { apiRateLimiter } from "./middleware/rateLimiter.js";
import { globalErrorHandler, notFoundHandler } from "./middleware/errorHandler.js";
import { categoryRouter } from "./modules/categories/category.routes.js";
import { productRouter } from "./modules/products/product.routes.js";
import { searchRouter } from "./modules/search/search.routes.js";
import { authRouter } from "./modules/auth/auth.routes.js";
import { cartRouter } from "./modules/cart/cart.routes.js";
import { wishlistRouter } from "./modules/wishlist/wishlist.routes.js";
import { inquiryRouter } from "./modules/inquiries/inquiry.routes.js";
import { newsletterRouter } from "./modules/newsletter/newsletter.routes.js";
import { storeConfigRouter } from "./modules/storeConfig/storeConfig.routes.js";
import { checkoutRouter } from "./modules/checkout/checkout.routes.js";
import { orderRouter } from "./modules/orders/order.routes.js";
import { paymentRouter } from "./modules/payments/payment.routes.js";
import { adminRouter } from "./modules/admin/admin.routes.js";
export const app = express();
app.set("trust proxy", 1);
app.use(helmet({ crossOriginResourcePolicy: { policy: "cross-origin" } }));
app.use(cors(createCorsOptions()));
app.use("/uploads", express.static(path.resolve("uploads")));
// Capture raw request body for payment webhook HMAC verification before general JSON parsing
app.use("/api/v1/payments/webhook", express.raw({ type: "application/json", limit: "1mb" }));
app.use(express.json({ limit: "1mb" }));
app.use(express.urlencoded({ extended: true, limit: "1mb" }));
app.use(cookieParser());
app.use("/api/v1", apiRateLimiter);
app.get("/api/v1/health", (_req, res) => {
    const isDbConnected = mongoose.connection.readyState === 1;
    if (!isDbConnected) {
        res.status(503).json({
            success: false,
            message: "Service unavailable: database not connected",
            database: "disconnected",
        });
        return;
    }
    res.status(200).json({
        success: true,
        message: "AUREN LIVING API is running",
        database: "connected",
    });
});
app.use("/api/v1/categories", categoryRouter);
app.use("/api/v1/products", productRouter);
app.use("/api/v1/search", searchRouter);
app.use("/api/v1/auth", authRouter);
app.use("/api/v1/cart", cartRouter);
app.use("/api/v1/wishlist", wishlistRouter);
app.use("/api/v1/inquiries", inquiryRouter);
app.use("/api/v1/newsletter", newsletterRouter);
app.use("/api/v1/store-config", storeConfigRouter);
app.use("/api/v1/checkout", checkoutRouter);
app.use("/api/v1/orders", orderRouter);
app.use("/api/v1/payments", paymentRouter);
app.use("/api/v1/admin", adminRouter);
app.use(notFoundHandler);
app.use(globalErrorHandler);
