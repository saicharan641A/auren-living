import { getGuestOrderCookieOptions, GUEST_ORDER_COOKIE } from "../../config/auth.js";
import { CSRF_COOKIE_NAME } from "../../middleware/csrf.js";
import { asyncHandler } from "../../utils/asyncHandler.js";
import { createOrder, getOrderByReference, listOrdersForUser, } from "./order.service.js";
function extractGuestOrderToken(req) {
    const cookieToken = req.cookies?.[GUEST_ORDER_COOKIE];
    if (typeof cookieToken === "string" && cookieToken.trim().length > 0) {
        return cookieToken.trim();
    }
    const headerToken = req.get("x-order-access-token");
    if (typeof headerToken === "string" && headerToken.trim().length > 0) {
        return headerToken.trim();
    }
    return undefined;
}
export const placeOrder = asyncHandler(async (req, res) => {
    const input = res.locals.validated?.body;
    const idempotencyKey = req.get("idempotency-key");
    const rawGuestOrderToken = extractGuestOrderToken(req);
    const csrfToken = typeof req.cookies?.[CSRF_COOKIE_NAME] === "string" &&
        req.cookies[CSRF_COOKIE_NAME].trim().length > 0
        ? req.cookies[CSRF_COOKIE_NAME].trim()
        : undefined;
    const result = await createOrder(input, {
        userId: req.user?.id,
        idempotencyKey,
        rawGuestOrderToken,
        guestSessionToken: csrfToken,
    });
    if (result.guestOrderTokenToSet) {
        res.cookie(GUEST_ORDER_COOKIE, result.guestOrderTokenToSet, getGuestOrderCookieOptions());
    }
    res.status(result.idempotentReplay ? 200 : 201).json({
        success: true,
        data: {
            order: result.order,
            idempotentReplay: result.idempotentReplay,
        },
    });
});
export const getUserOrders = asyncHandler(async (req, res) => {
    const orders = await listOrdersForUser(req.user.id);
    res.status(200).json({
        success: true,
        data: { orders },
    });
});
export const getOrder = asyncHandler(async (req, res) => {
    const { orderReference } = res.locals.validated?.params;
    const guestOrderToken = extractGuestOrderToken(req);
    const order = await getOrderByReference(orderReference, {
        userId: req.user?.id,
        userRole: req.user?.role,
        guestOrderToken,
    });
    res.status(200).json({
        success: true,
        data: { order },
    });
});
