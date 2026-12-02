import { ApiError } from "../utils/apiError.js";
export const ACCESS_TOKEN_COOKIE = "auren_access_token";
export const REFRESH_TOKEN_COOKIE = "auren_refresh_token";
export const GUEST_CART_COOKIE = "auren_guest_cart";
export const GUEST_ORDER_COOKIE = "auren_guest_order";
export const ACCESS_TOKEN_TTL_SECONDS = 15 * 60; // 15 minutes
export const REFRESH_TOKEN_TTL_DAYS = 7;
export const REFRESH_TOKEN_TTL_SECONDS = REFRESH_TOKEN_TTL_DAYS * 24 * 60 * 60;
export const GUEST_CART_TTL_DAYS = 30;
export const GUEST_CART_TTL_SECONDS = GUEST_CART_TTL_DAYS * 24 * 60 * 60;
export const GUEST_ORDER_TTL_DAYS = 30;
export const GUEST_ORDER_TTL_SECONDS = GUEST_ORDER_TTL_DAYS * 24 * 60 * 60;
export const JWT_ALGORITHM = "HS256";
export const BCRYPT_SALT_ROUNDS = 12;
export function getJwtAccessSecret() {
    const secret = process.env.JWT_ACCESS_SECRET?.trim();
    if (!secret) {
        throw ApiError.internal("JWT access secret is not configured", "AUTH_CONFIG_ERROR");
    }
    return secret;
}
export function getJwtRefreshSecret() {
    const secret = process.env.JWT_REFRESH_SECRET?.trim();
    if (!secret) {
        throw ApiError.internal("JWT refresh secret is not configured", "AUTH_CONFIG_ERROR");
    }
    return secret;
}
export function getJwtIssuer() {
    return process.env.JWT_ISSUER?.trim() || "auren-living-api";
}
export function getJwtAudience() {
    return process.env.JWT_AUDIENCE?.trim() || "auren-living-web";
}
function getCookieSameSite() {
    const raw = process.env.COOKIE_SAME_SITE?.trim().toLowerCase();
    if (raw === "strict" || raw === "none" || raw === "lax") {
        return raw;
    }
    return "lax";
}
function isSecureCookie() {
    if (process.env.COOKIE_SECURE === "true")
        return true;
    if (process.env.COOKIE_SECURE === "false")
        return false;
    return process.env.NODE_ENV === "production";
}
export function getAccessCookieOptions() {
    return {
        httpOnly: true,
        secure: isSecureCookie(),
        sameSite: getCookieSameSite(),
        path: "/",
        maxAge: ACCESS_TOKEN_TTL_SECONDS * 1000,
    };
}
export function getRefreshCookieOptions() {
    return {
        httpOnly: true,
        secure: isSecureCookie(),
        sameSite: getCookieSameSite(),
        path: "/api/v1/auth",
        maxAge: REFRESH_TOKEN_TTL_SECONDS * 1000,
    };
}
export function getCsrfCookieOptions() {
    return {
        httpOnly: false,
        secure: isSecureCookie(),
        sameSite: getCookieSameSite(),
        path: "/",
    };
}
export function getGuestCartCookieOptions() {
    return {
        httpOnly: true,
        secure: isSecureCookie(),
        sameSite: getCookieSameSite(),
        path: "/",
        maxAge: GUEST_CART_TTL_SECONDS * 1000,
    };
}
export function clearGuestCartCookie(res) {
    const opts = getGuestCartCookieOptions();
    res.clearCookie(GUEST_CART_COOKIE, {
        httpOnly: opts.httpOnly,
        secure: opts.secure,
        sameSite: opts.sameSite,
        path: opts.path,
    });
}
export function getGuestOrderCookieOptions() {
    return {
        httpOnly: true,
        secure: isSecureCookie(),
        sameSite: getCookieSameSite(),
        path: "/api/v1/orders",
        maxAge: GUEST_ORDER_TTL_SECONDS * 1000,
    };
}
export function clearGuestOrderCookie(res) {
    const opts = getGuestOrderCookieOptions();
    res.clearCookie(GUEST_ORDER_COOKIE, {
        httpOnly: opts.httpOnly,
        secure: opts.secure,
        sameSite: opts.sameSite,
        path: opts.path,
    });
}
export function clearAuthCookies(res) {
    const accessOpts = getAccessCookieOptions();
    const refreshOpts = getRefreshCookieOptions();
    const csrfOpts = getCsrfCookieOptions();
    res.clearCookie(ACCESS_TOKEN_COOKIE, {
        httpOnly: accessOpts.httpOnly,
        secure: accessOpts.secure,
        sameSite: accessOpts.sameSite,
        path: accessOpts.path,
    });
    res.clearCookie(REFRESH_TOKEN_COOKIE, {
        httpOnly: refreshOpts.httpOnly,
        secure: refreshOpts.secure,
        sameSite: refreshOpts.sameSite,
        path: refreshOpts.path,
    });
    res.clearCookie("auren_csrf", {
        httpOnly: csrfOpts.httpOnly,
        secure: csrfOpts.secure,
        sameSite: csrfOpts.sameSite,
        path: csrfOpts.path,
    });
}
