import { ACCESS_TOKEN_COOKIE, clearAuthCookies, getAccessCookieOptions, getRefreshCookieOptions, REFRESH_TOKEN_COOKIE, } from "../../config/auth.js";
import { CSRF_COOKIE_NAME, issueCsrfCookie } from "../../middleware/csrf.js";
import { asyncHandler } from "../../utils/asyncHandler.js";
import { getCurrentUser, loginUser, logoutUser, refreshUserSession, registerUser, } from "./auth.service.js";
function setSessionCookies(res, accessToken, refreshToken) {
    res.cookie(ACCESS_TOKEN_COOKIE, accessToken, getAccessCookieOptions());
    res.cookie(REFRESH_TOKEN_COOKIE, refreshToken, getRefreshCookieOptions());
    issueCsrfCookie(res);
}
export const csrfToken = asyncHandler(async (req, res) => {
    const existing = typeof req.cookies?.[CSRF_COOKIE_NAME] === "string" &&
        req.cookies[CSRF_COOKIE_NAME].trim().length > 0
        ? req.cookies[CSRF_COOKIE_NAME].trim()
        : undefined;
    const token = issueCsrfCookie(res, existing);
    res.status(200).json({
        success: true,
        data: { csrfToken: token },
    });
});
export const register = asyncHandler(async (_req, res) => {
    const input = res.locals.validated?.body;
    const result = await registerUser(input);
    setSessionCookies(res, result.accessToken, result.refreshToken);
    res.status(201).json({
        success: true,
        data: { user: result.user },
    });
});
export const login = asyncHandler(async (_req, res) => {
    const input = res.locals.validated?.body;
    const result = await loginUser(input);
    setSessionCookies(res, result.accessToken, result.refreshToken);
    res.status(200).json({
        success: true,
        data: { user: result.user },
    });
});
export const refresh = asyncHandler(async (req, res) => {
    const rawRefreshToken = req.cookies?.[REFRESH_TOKEN_COOKIE];
    try {
        const tokens = await refreshUserSession(rawRefreshToken);
        setSessionCookies(res, tokens.accessToken, tokens.refreshToken);
        res.status(200).json({
            success: true,
            data: { refreshed: true },
        });
    }
    catch (error) {
        clearAuthCookies(res);
        throw error;
    }
});
export const logout = asyncHandler(async (req, res) => {
    const rawRefreshToken = req.cookies?.[REFRESH_TOKEN_COOKIE];
    const body = (res.locals.validated?.body || {});
    await logoutUser(rawRefreshToken, Boolean(body?.allDevices));
    clearAuthCookies(res);
    res.status(200).json({
        success: true,
        message: "Session terminated",
    });
});
export const me = asyncHandler(async (req, res) => {
    const user = await getCurrentUser(req.user.id);
    res.status(200).json({
        success: true,
        data: { user },
    });
});
