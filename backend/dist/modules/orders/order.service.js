import crypto from "node:crypto";
import mongoose, { Types } from "mongoose";
import { GUEST_ORDER_TTL_SECONDS } from "../../config/auth.js";
import { ApiError } from "../../utils/apiError.js";
import { addPaise, calculateBpsPaise, isValidPaise, multiplyPaise, subtractPaise, } from "../../utils/money.js";
import { generateSecureToken, hashTokenSha256, timingSafeEqualStrings, } from "../../utils/security.js";
import { CategoryModel } from "../categories/category.model.js";
import { ProductModel } from "../products/product.model.js";
import { evaluateCheckoutReadiness, getEffectiveStoreConfig, } from "../storeConfig/storeConfig.service.js";
import { IdempotencyRecordModel } from "./idempotency.model.js";
import { OrderModel, } from "./order.model.js";
import { serializeOrder } from "./order.serializer.js";
const IDEMPOTENCY_TTL_MS = 24 * 60 * 60 * 1000;
const EXPIRY_SWEEP_INTERVAL_MS = 60 * 1000;
let expiryIntervalHandle = null;
let expirySweepInFlight = false;
function isTransactionUnsupportedError(error) {
    if (!error || typeof error !== "object")
        return false;
    const err = error;
    return (err.code === 20 ||
        (typeof err.message === "string" &&
            err.message.includes("Transaction numbers are only allowed")));
}
function generateOrderReference() {
    const year = new Date().getFullYear();
    const suffix = crypto.randomBytes(3).toString("hex").toUpperCase();
    return `AUR-${year}-${suffix}`;
}
export async function createOrder(input, context) {
    const idempotencyKey = context.idempotencyKey?.trim();
    if (!idempotencyKey) {
        throw ApiError.badRequest("Idempotency-Key header is required to create an order", "IDEMPOTENCY_KEY_REQUIRED");
    }
    const guestIdentitySeed = context.guestSessionToken || context.rawGuestOrderToken || input.customer.email;
    const scope = context.userId
        ? `user:${context.userId}`
        : `guest:${hashTokenSha256(guestIdentitySeed)}`;
    const requestHash = hashTokenSha256(JSON.stringify(input));
    const existingIdempotency = await IdempotencyRecordModel.findOne({
        scope,
        idempotencyKey,
    }).lean();
    if (existingIdempotency) {
        if (existingIdempotency.requestHash !== requestHash) {
            throw ApiError.conflict("Idempotency-Key was already used with a different order payload", "IDEMPOTENCY_KEY_MISMATCH");
        }
        const existingOrder = await OrderModel.findOne({
            orderReference: existingIdempotency.orderReference,
        });
        if (existingOrder) {
            return {
                order: serializeOrder(existingOrder),
                idempotentReplay: true,
            };
        }
    }
    const config = await getEffectiveStoreConfig();
    const readiness = evaluateCheckoutReadiness(config, input.delivery.tier, input.paymentMethod);
    if (readiness.blockingReasons.length > 0) {
        throw ApiError.conflict("Checkout configuration is pending approval", "CHECKOUT_CONFIGURATION_PENDING", { blockingReasons: readiness.blockingReasons });
    }
    // Aggregate duplicate (productId, variantId) quantities
    const aggregatedQty = new Map();
    for (const item of input.items) {
        const key = `${item.productId}::${item.variantId}`;
        aggregatedQty.set(key, (aggregatedQty.get(key) ?? 0) + item.quantity);
    }
    const session = await mongoose.startSession();
    let createdOrder = null;
    let guestOrderTokenToSet;
    try {
        await session.withTransaction(async () => {
            const productIds = Array.from(new Set(Array.from(aggregatedQty.keys()).map((k) => k.split("::")[0])));
            const products = await ProductModel.find({ _id: { $in: productIds } }).session(session);
            const productMap = new Map();
            const categoryIds = new Set();
            for (const product of products) {
                productMap.set(product._id.toString(), product);
                categoryIds.add(product.category.toString());
            }
            const categories = categoryIds.size > 0
                ? await CategoryModel.find({ _id: { $in: Array.from(categoryIds) } }).session(session)
                : [];
            const categoryMap = new Map();
            for (const category of categories) {
                categoryMap.set(category._id.toString(), category);
            }
            const orderItems = [];
            const lineTotals = [];
            const savingsList = [];
            for (const [key, quantity] of aggregatedQty.entries()) {
                const [productId, variantId] = key.split("::");
                const product = productMap.get(productId);
                if (!product || !product.isPublished || !product.isActive) {
                    throw ApiError.notFound("Product not found or unavailable", "ORDER_PRODUCT_UNAVAILABLE");
                }
                const category = categoryMap.get(product.category.toString());
                if (!category || !category.isActive) {
                    throw ApiError.notFound("Product category is unavailable", "ORDER_PRODUCT_UNAVAILABLE");
                }
                const variant = product.variants.find((v) => v.variantId === variantId);
                if (!variant || !variant.isActive) {
                    throw ApiError.notFound("Selected product variant is unavailable", "ORDER_VARIANT_UNAVAILABLE");
                }
                if (variant.isPriceApproved !== true ||
                    !isValidPaise(variant.pricePaise, { allowZero: false })) {
                    throw ApiError.conflict("Product pricing is pending approval", "CHECKOUT_CONFIGURATION_PENDING", { blockingReasons: ["UNAPPROVED_PRODUCT_PRICING"] });
                }
                // Conditional atomic stock decrement inside transaction
                const decremented = await ProductModel.findOneAndUpdate({
                    _id: product._id,
                    isPublished: true,
                    isActive: true,
                    variants: {
                        $elemMatch: {
                            variantId: variant.variantId,
                            isActive: true,
                            isPriceApproved: true,
                            stockQuantity: { $gte: quantity },
                        },
                    },
                }, {
                    $inc: { "variants.$.stockQuantity": -quantity },
                }, { session, returnDocument: "after" });
                if (!decremented) {
                    throw ApiError.conflict("Insufficient stock for requested quantity", "INSUFFICIENT_STOCK", {
                        productId,
                        variantId,
                        availableStock: variant.stockQuantity,
                    });
                }
                const unitPricePaise = variant.pricePaise;
                const lineTotalPaise = multiplyPaise(unitPricePaise, quantity);
                lineTotals.push(lineTotalPaise);
                let originalUnitPricePaise = null;
                if (isValidPaise(variant.originalPricePaise, { allowZero: false }) &&
                    variant.originalPricePaise > unitPricePaise) {
                    originalUnitPricePaise = variant.originalPricePaise;
                    savingsList.push(multiplyPaise(subtractPaise(originalUnitPricePaise, unitPricePaise), quantity));
                }
                orderItems.push({
                    product: product._id,
                    productName: product.name,
                    productSlug: product.slug,
                    variantId: variant.variantId,
                    sku: variant.sku,
                    variantName: variant.name,
                    variantHex: variant.hex,
                    ...(variant.image || product.images[0]
                        ? { image: variant.image || product.images[0] }
                        : {}),
                    quantity,
                    unitPricePaise,
                    originalUnitPricePaise,
                    lineTotalPaise,
                });
            }
            const merchandiseSubtotalPaise = addPaise(...lineTotals);
            const savingsPaise = addPaise(...savingsList);
            const threshold = readiness.tierConfig.complimentaryThresholdPaise;
            const shippingFeePaise = threshold !== null && merchandiseSubtotalPaise >= threshold
                ? 0
                : readiness.tierConfig.feePaise;
            const gstRateBps = config.tax.gstRateBps;
            const taxPaise = config.tax.isTaxInclusive
                ? Math.round((merchandiseSubtotalPaise * gstRateBps) / (10_000 + gstRateBps))
                : calculateBpsPaise(merchandiseSubtotalPaise, gstRateBps);
            const totalPaise = config.tax.isTaxInclusive
                ? addPaise(merchandiseSubtotalPaise, shippingFeePaise)
                : addPaise(merchandiseSubtotalPaise, shippingFeePaise, taxPaise);
            if (input.paymentMethod === "cod" &&
                config.cod.maxOrderTotalPaise !== null &&
                totalPaise > config.cod.maxOrderTotalPaise) {
                throw ApiError.conflict("Order total exceeds maximum Cash on Delivery limit", "COD_LIMIT_EXCEEDED");
            }
            const isCod = input.paymentMethod === "cod";
            const reservationExpiresAt = isCod
                ? null
                : new Date(Date.now() + config.reservation.durationMinutes * 60_000);
            let guestAccessTokenHash;
            let guestAccessExpiresAt;
            if (!context.userId) {
                guestOrderTokenToSet = context.rawGuestOrderToken || generateSecureToken(32);
                guestAccessTokenHash = hashTokenSha256(guestOrderTokenToSet);
                guestAccessExpiresAt = new Date(Date.now() + GUEST_ORDER_TTL_SECONDS * 1000);
            }
            const orderReference = generateOrderReference();
            const [orderDoc] = await OrderModel.create([
                {
                    orderReference,
                    ...(context.userId ? { user: new Types.ObjectId(context.userId) } : {}),
                    ...(guestAccessTokenHash ? { guestAccessTokenHash } : {}),
                    ...(guestAccessExpiresAt ? { guestAccessExpiresAt } : {}),
                    customer: input.customer,
                    shippingAddress: input.shippingAddress,
                    delivery: {
                        tier: input.delivery.tier,
                        label: readiness.tierConfig.label,
                        ...(input.delivery.window ? { window: input.delivery.window } : {}),
                        ...(input.delivery.notes ? { notes: input.delivery.notes } : {}),
                    },
                    paymentMethod: input.paymentMethod,
                    orderStatus: isCod ? "placed" : "awaiting_payment",
                    paymentStatus: isCod ? "cod_pending" : "awaiting_initiation",
                    ...(input.poReference ? { poReference: input.poReference } : {}),
                    currency: "INR",
                    merchandiseSubtotalPaise,
                    savingsPaise,
                    shippingFeePaise,
                    taxPaise,
                    gstRateBps,
                    isTaxInclusive: config.tax.isTaxInclusive,
                    totalPaise,
                    items: orderItems,
                    reservationExpiresAt,
                    inventoryReserved: true,
                    inventoryReleased: false,
                    expiredAt: null,
                },
            ], { session });
            await IdempotencyRecordModel.create([
                {
                    scope,
                    idempotencyKey,
                    requestHash,
                    orderReference: orderDoc.orderReference,
                    expiresAt: new Date(Date.now() + IDEMPOTENCY_TTL_MS),
                },
            ], { session });
            createdOrder = orderDoc;
        });
    }
    catch (error) {
        if (isTransactionUnsupportedError(error)) {
            throw ApiError.internal("Transactional inventory reservation is unavailable", "RESERVATION_UNAVAILABLE");
        }
        const isDupIdempotency = typeof error === "object" &&
            error !== null &&
            "code" in error &&
            error.code === 11000;
        if (isDupIdempotency) {
            const replay = await IdempotencyRecordModel.findOne({ scope, idempotencyKey }).lean();
            if (replay) {
                if (replay.requestHash !== requestHash) {
                    throw ApiError.conflict("Idempotency-Key was already used with a different order payload", "IDEMPOTENCY_KEY_MISMATCH");
                }
                const orderDoc = await OrderModel.findOne({
                    orderReference: replay.orderReference,
                });
                if (orderDoc) {
                    return { order: serializeOrder(orderDoc), idempotentReplay: true };
                }
            }
        }
        throw error;
    }
    finally {
        await session.endSession();
    }
    return {
        order: serializeOrder(createdOrder),
        idempotentReplay: false,
        ...(guestOrderTokenToSet && !context.rawGuestOrderToken
            ? { guestOrderTokenToSet }
            : {}),
    };
}
/**
 * Atomically transitions an expired unpaid reservation to "expired" and restores
 * stock exactly once using the inventoryReleased guard inside a transaction.
 */
export async function releaseExpiredOrderReservation(orderId) {
    const session = await mongoose.startSession();
    let released = false;
    try {
        await session.withTransaction(async () => {
            const now = new Date();
            const claimed = await OrderModel.findOneAndUpdate({
                _id: orderId,
                orderStatus: "awaiting_payment",
                reservationExpiresAt: { $lte: now },
                inventoryReleased: false,
            }, {
                $set: {
                    orderStatus: "expired",
                    paymentStatus: "expired",
                    inventoryReleased: true,
                    expiredAt: now,
                },
            }, { session, returnDocument: "after" });
            if (!claimed) {
                released = false;
                return;
            }
            for (const item of claimed.items) {
                await ProductModel.updateOne({ _id: item.product, "variants.variantId": item.variantId }, { $inc: { "variants.$.stockQuantity": item.quantity } }, { session });
            }
            released = true;
        });
    }
    finally {
        await session.endSession();
    }
    return released;
}
export async function sweepExpiredOrderReservations(limit = 50) {
    const expiredOrders = await OrderModel.find({
        orderStatus: "awaiting_payment",
        reservationExpiresAt: { $lte: new Date() },
        inventoryReleased: false,
    })
        .select("_id")
        .limit(limit)
        .lean();
    let releasedCount = 0;
    for (const order of expiredOrders) {
        try {
            const didRelease = await releaseExpiredOrderReservation(order._id);
            if (didRelease) {
                releasedCount += 1;
            }
        }
        catch {
            // Individual order release failure is isolated so remaining orders still sweep
        }
    }
    return releasedCount;
}
export function startOrderExpiryJob() {
    if (expiryIntervalHandle) {
        return;
    }
    expiryIntervalHandle = setInterval(() => {
        if (expirySweepInFlight || mongoose.connection.readyState !== 1)
            return;
        expirySweepInFlight = true;
        void sweepExpiredOrderReservations()
            .catch((err) => {
            const message = err instanceof Error ? err.message : "Unknown sweep error";
            console.error("Order expiry sweep failed:", message);
        })
            .finally(() => {
            expirySweepInFlight = false;
        });
    }, EXPIRY_SWEEP_INTERVAL_MS);
    expiryIntervalHandle.unref();
}
export function stopOrderExpiryJob() {
    if (expiryIntervalHandle) {
        clearInterval(expiryIntervalHandle);
        expiryIntervalHandle = null;
    }
}
export async function listOrdersForUser(userId) {
    const orders = await OrderModel.find({ user: userId })
        .sort({ createdAt: -1 })
        .limit(50);
    const now = Date.now();
    const results = [];
    for (let order of orders) {
        if (order.orderStatus === "awaiting_payment" &&
            order.reservationExpiresAt &&
            order.reservationExpiresAt.getTime() <= now &&
            !order.inventoryReleased) {
            await releaseExpiredOrderReservation(order._id);
            const refreshed = await OrderModel.findById(order._id);
            if (refreshed) {
                order = refreshed;
            }
        }
        results.push(serializeOrder(order));
    }
    return results;
}
export async function getOrderByReference(orderReference, actor) {
    let order = await OrderModel.findOne({ orderReference: orderReference.toUpperCase() }).select("+guestAccessTokenHash");
    if (!order) {
        throw ApiError.notFound("Order not found", "ORDER_NOT_FOUND");
    }
    let authorized = false;
    if (actor.userId) {
        if (actor.userRole === "admin" || order.user?.toString() === actor.userId) {
            authorized = true;
        }
    }
    else if (!order.user && actor.guestOrderToken && order.guestAccessTokenHash) {
        const incomingHash = hashTokenSha256(actor.guestOrderToken);
        const isTokenMatch = timingSafeEqualStrings(incomingHash, order.guestAccessTokenHash);
        const isNotRevoked = !order.guestAccessRevokedAt;
        const isNotExpired = Boolean(order.guestAccessExpiresAt) &&
            order.guestAccessExpiresAt.getTime() > Date.now();
        if (isTokenMatch && isNotRevoked && isNotExpired) {
            authorized = true;
        }
    }
    if (!authorized) {
        throw ApiError.forbidden("You do not have access to this order", "ORDER_ACCESS_DENIED");
    }
    // Lazy expiry check on single-order retrieval
    if (order.orderStatus === "awaiting_payment" &&
        order.reservationExpiresAt &&
        order.reservationExpiresAt.getTime() <= Date.now() &&
        !order.inventoryReleased) {
        await releaseExpiredOrderReservation(order._id);
        const refreshed = await OrderModel.findById(order._id);
        if (refreshed) {
            order = refreshed;
        }
    }
    return serializeOrder(order);
}
