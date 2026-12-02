export class ApiError extends Error {
    statusCode;
    code;
    details;
    isOperational;
    constructor(statusCode, code, message, details, isOperational = true) {
        super(message);
        this.name = "ApiError";
        this.statusCode = statusCode;
        this.code = code;
        this.details = details;
        this.isOperational = isOperational;
        Object.setPrototypeOf(this, new.target.prototype);
        Error.captureStackTrace?.(this, this.constructor);
    }
    static badRequest(message, code = "BAD_REQUEST", details) {
        return new ApiError(400, code, message, details);
    }
    static unauthorized(message = "Authentication required", code = "UNAUTHORIZED") {
        return new ApiError(401, code, message);
    }
    static forbidden(message = "Access denied", code = "FORBIDDEN") {
        return new ApiError(403, code, message);
    }
    static notFound(message = "Resource not found", code = "NOT_FOUND") {
        return new ApiError(404, code, message);
    }
    static conflict(message, code = "CONFLICT", details) {
        return new ApiError(409, code, message, details);
    }
    static tooManyRequests(message = "Too many requests, please try again later") {
        return new ApiError(429, "RATE_LIMIT_EXCEEDED", message);
    }
    static internal(message = "Internal server error", code = "INTERNAL_SERVER_ERROR") {
        return new ApiError(500, code, message, undefined, false);
    }
}
