import { ACCESS_TOKEN_COOKIE } from "../config/auth.js";
import { verifyAccessToken } from "../modules/auth/auth.service.js";
import { UserModel } from "../modules/auth/user.model.js";
import { ApiError } from "../utils/apiError.js";
function extractAccessToken(req) {
    const cookieToken = req.cookies?.[ACCESS_TOKEN_COOKIE];
    if (typeof cookieToken === "string" && cookieToken.trim().length > 0) {
        return cookieToken.trim();
    }
    const authHeader = req.get("authorization");
    if (authHeader && authHeader.startsWith("Bearer ")) {
        const bearer = authHeader.slice(7).trim();
        if (bearer.length > 0) {
            return bearer;
        }
    }
    return null;
}
/**
 * Requires a valid JWT access token and active user account.
 * Populates req.user with typed identity context.
 */
export const authenticate = async (req, _res, next) => {
    try {
        const token = extractAccessToken(req);
        if (!token) {
            next(ApiError.unauthorized("Authentication required", "UNAUTHORIZED"));
            return;
        }
        const payload = verifyAccessToken(token);
        const activeUser = await UserModel.findOne({
            _id: payload.sub,
            isActive: true,
        })
            .select("_id email role")
            .lean();
        if (!activeUser) {
            next(ApiError.unauthorized("Account is unavailable", "UNAUTHORIZED"));
            return;
        }
        req.user = {
            id: activeUser._id.toString(),
            email: activeUser.email,
            role: activeUser.role,
        };
        next();
    }
    catch (error) {
        next(error);
    }
};
/**
 * Optional authentication: populates req.user when a valid token is present,
 * and continues cleanly as a guest if no token is provided.
 */
export const optionalAuthenticate = async (req, _res, next) => {
    try {
        const token = extractAccessToken(req);
        if (!token) {
            next();
            return;
        }
        const payload = verifyAccessToken(token);
        const activeUser = await UserModel.findOne({
            _id: payload.sub,
            isActive: true,
        })
            .select("_id email role")
            .lean();
        if (activeUser) {
            req.user = {
                id: activeUser._id.toString(),
                email: activeUser.email,
                role: activeUser.role,
            };
        }
        next();
    }
    catch {
        next();
    }
};
/**
 * Role-based authorization middleware foundation.
 */
export function authorize(...allowedRoles) {
    return (req, _res, next) => {
        if (!req.user) {
            next(ApiError.unauthorized("Authentication required", "UNAUTHORIZED"));
            return;
        }
        if (!allowedRoles.includes(req.user.role)) {
            next(ApiError.forbidden("Insufficient permissions", "FORBIDDEN"));
            return;
        }
        next();
    };
}
/**
 * Reusable admin-only middleware chain.
 * Verifies active authenticated session via MongoDB and enforces role === "admin".
 */
export const requireAdmin = [authenticate, authorize("admin")];
