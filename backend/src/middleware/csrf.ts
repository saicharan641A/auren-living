import type { Request, RequestHandler, Response } from "express";
import { getAllowedOrigins } from "../config/cors.js";
import { ApiError } from "../utils/apiError.js";
import { generateSecureToken, timingSafeEqualStrings } from "../utils/security.js";

export const CSRF_COOKIE_NAME = "auren_csrf";
export const CSRF_HEADER_NAME = "x-csrf-token";

const SAFE_METHODS = new Set(["GET", "HEAD", "OPTIONS"]);

/**
 * Issues a readable double-submit CSRF cookie for browser clients.
 */
export function issueCsrfCookie(res: Response, existingToken?: string): string {
  const token = existingToken || generateSecureToken(32);
  const isProduction = process.env.NODE_ENV === "production";

  res.cookie(CSRF_COOKIE_NAME, token, {
    httpOnly: false,
    secure: isProduction,
    sameSite: "lax",
    path: "/",
  });

  return token;
}

function extractOrigin(req: Request): string | null {
  const originHeader = req.get("origin");
  if (originHeader) {
    return originHeader.replace(/\/+$/, "");
  }

  const refererHeader = req.get("referer");
  if (refererHeader) {
    try {
      return new URL(refererHeader).origin;
    } catch {
      return null;
    }
  }

  return null;
}

/**
 * Double-submit cookie + Origin validation middleware for state-changing requests.
 */
export function csrfProtection(options?: { allowedOrigins?: string[] }): RequestHandler {
  const allowedOrigins = options?.allowedOrigins ?? getAllowedOrigins();

  return (req, _res, next) => {
    if (SAFE_METHODS.has(req.method.toUpperCase())) {
      next();
      return;
    }

    const requestOrigin = extractOrigin(req);
    if (requestOrigin && !allowedOrigins.includes(requestOrigin)) {
      next(ApiError.forbidden("CSRF origin check failed", "CSRF_INVALID_ORIGIN"));
      return;
    }

    const cookieToken = req.cookies?.[CSRF_COOKIE_NAME];
    const headerToken = req.get(CSRF_HEADER_NAME);

    if (
      typeof cookieToken !== "string" ||
      typeof headerToken !== "string" ||
      !cookieToken ||
      !headerToken ||
      !timingSafeEqualStrings(cookieToken, headerToken)
    ) {
      next(ApiError.forbidden("Invalid or missing CSRF token", "CSRF_TOKEN_MISMATCH"));
      return;
    }

    next();
  };
}
