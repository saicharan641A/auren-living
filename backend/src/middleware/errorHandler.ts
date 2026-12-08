import type { ErrorRequestHandler, RequestHandler } from "express";
import mongoose from "mongoose";
import { ZodError } from "zod";
import { ApiError } from "../utils/apiError.js";

interface ErrorResponsePayload {
  success: false;
  error: {
    code: string;
    message: string;
    details?: Record<string, unknown>;
    stack?: string;
  };
}

export const notFoundHandler: RequestHandler = (req, _res, next) => {
  next(ApiError.notFound(`Route ${req.method} ${req.originalUrl} not found`, "ROUTE_NOT_FOUND"));
};

export const globalErrorHandler: ErrorRequestHandler = (err, _req, res, _next) => {
  const isProduction = process.env.NODE_ENV === "production";

  let statusCode = 500;
  let code = "INTERNAL_SERVER_ERROR";
  let message = "An unexpected error occurred";
  let details: Record<string, unknown> | undefined;

  if (err instanceof ApiError) {
    statusCode = err.statusCode;
    code = err.code;
    message = err.message;
    details = err.details;
  } else if (err instanceof ZodError) {
    statusCode = 400;
    code = "VALIDATION_ERROR";
    message = "Request validation failed";
    details = {
      issues: err.issues.map((issue) => ({
        path: issue.path.join("."),
        message: issue.message,
      })),
    };
  } else if (err instanceof SyntaxError && "body" in err) {
    statusCode = 400;
    code = "INVALID_JSON";
    message = "Malformed JSON request body";
  } else if (
    err &&
    typeof err === "object" &&
    "type" in err &&
    (err as { type?: string }).type === "entity.too.large"
  ) {
    statusCode = 413;
    code = "PAYLOAD_TOO_LARGE";
    message = "Uploaded payload exceeds maximum allowed size";
  } else if (err instanceof mongoose.Error.ValidationError) {
    statusCode = 400;
    code = "DATABASE_VALIDATION_ERROR";
    message = "Data validation failed";
    details = {
      fields: Object.fromEntries(
        Object.entries(err.errors).map(([key, val]) => [key, val.message])
      ),
    };
  } else if (err instanceof mongoose.Error.CastError) {
    statusCode = 400;
    code = "INVALID_IDENTIFIER";
    message = `Invalid value for ${err.path}`;
  } else if (
    typeof err === "object" &&
    err !== null &&
    "code" in err &&
    (err as { code?: unknown }).code === 11000
  ) {
    statusCode = 409;
    code = "DUPLICATE_RESOURCE";
    message = "A record with the same unique identifier already exists";
  } else if (!isProduction && err instanceof Error) {
    message = err.message || message;
  }

  if (statusCode >= 500) {
    console.error("[API Error]", err);
    if (isProduction) {
      message = "Internal server error";
      details = undefined;
    }
  }

  const payload: ErrorResponsePayload = {
    success: false,
    error: {
      code,
      message,
      ...(details ? { details } : {}),
      ...(!isProduction && err instanceof Error && err.stack ? { stack: err.stack } : {}),
    },
  };

  res.status(statusCode).json(payload);
};
