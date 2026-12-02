import rateLimit from "express-rate-limit";
/**
 * Factory for configurable JSON rate limiters.
 */
export function createRateLimiter(options) {
    return rateLimit({
        windowMs: options.windowMs,
        limit: options.max,
        standardHeaders: "draft-8",
        legacyHeaders: false,
        handler: (_req, res) => {
            res.status(429).json({
                success: false,
                error: {
                    code: "RATE_LIMIT_EXCEEDED",
                    message: options.message || "Too many requests, please try again later",
                },
            });
        },
    });
}
export const apiRateLimiter = createRateLimiter({
    windowMs: 15 * 60 * 1000,
    max: 300,
    message: "Too many API requests, please try again shortly",
});
export const authRateLimiter = createRateLimiter({
    windowMs: 15 * 60 * 1000,
    max: 20,
    message: "Too many authentication attempts, please try again later",
});
export const publicFormRateLimiter = createRateLimiter({
    windowMs: 15 * 60 * 1000,
    max: 15,
    message: "Too many submissions, please try again later",
});
