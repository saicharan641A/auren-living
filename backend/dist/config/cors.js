import { ApiError } from "../utils/apiError.js";
/**
 * Parses FRONTEND_URL into an explicit allowlist of origins.
 * Wildcard ("*") origins are strictly rejected.
 */
export function getAllowedOrigins() {
    const raw = process.env.FRONTEND_URL || "";
    const origins = raw
        .split(",")
        .map((entry) => entry.trim().replace(/\/+$/, ""))
        .filter(Boolean);
    for (const origin of origins) {
        if (origin === "*") {
            throw new Error("Wildcard CORS origin '*' is not permitted when credentials are enabled");
        }
    }
    return origins;
}
export function createCorsOptions() {
    const allowedOrigins = getAllowedOrigins();
    return {
        origin: (requestOrigin, callback) => {
            // Allow same-origin or server-to-server requests with no Origin header
            if (!requestOrigin) {
                callback(null, true);
                return;
            }
            const normalized = requestOrigin.replace(/\/+$/, "");
            if (allowedOrigins.includes(normalized)) {
                callback(null, true);
                return;
            }
            callback(ApiError.forbidden("Origin not allowed by CORS policy", "CORS_ORIGIN_DENIED"));
        },
        credentials: true,
        methods: ["GET", "POST", "PATCH", "PUT", "DELETE", "OPTIONS"],
        allowedHeaders: [
            "Content-Type",
            "Authorization",
            "X-CSRF-Token",
            "Idempotency-Key",
            "X-Order-Access-Token",
            "x-brand-id",
        ],
    };
}
