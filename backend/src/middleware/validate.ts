import type { NextFunction, Request, RequestHandler, Response } from "express";
import type { z } from "zod";
import { ApiError } from "../utils/apiError.js";

export interface ValidationSchemas<
  TBody extends z.ZodType = z.ZodType,
  TQuery extends z.ZodType = z.ZodType,
  TParams extends z.ZodType = z.ZodType,
> {
  body?: TBody;
  query?: TQuery;
  params?: TParams;
}

export interface ValidatedRequestData {
  body?: unknown;
  query?: unknown;
  params?: unknown;
}

interface ValidationIssueItem {
  location: "body" | "query" | "params";
  path: string;
  message: string;
}

/**
 * Validates req.body, req.query, and req.params against Zod schemas.
 * Validated outputs are stored on res.locals.validated (and applied to req.body/req.params)
 * without reassigning Express 5's read-only req.query getter.
 */
export function validateRequest<
  TBody extends z.ZodType = z.ZodType,
  TQuery extends z.ZodType = z.ZodType,
  TParams extends z.ZodType = z.ZodType,
>(schemas: ValidationSchemas<TBody, TQuery, TParams>): RequestHandler {
  return (req: Request, res: Response, next: NextFunction) => {
    const issues: ValidationIssueItem[] = [];
    const validated: ValidatedRequestData = {};

    if (schemas.params) {
      const result = schemas.params.safeParse(req.params);
      if (!result.success) {
        for (const issue of result.error.issues) {
          issues.push({
            location: "params",
            path: issue.path.join("."),
            message: issue.message,
          });
        }
      } else {
        validated.params = result.data;
        if (typeof result.data === "object" && result.data !== null) {
          Object.assign(req.params, result.data);
        }
      }
    }

    if (schemas.query) {
      const result = schemas.query.safeParse(req.query);
      if (!result.success) {
        for (const issue of result.error.issues) {
          issues.push({
            location: "query",
            path: issue.path.join("."),
            message: issue.message,
          });
        }
      } else {
        validated.query = result.data;
      }
    }

    if (schemas.body) {
      const result = schemas.body.safeParse(req.body);
      if (!result.success) {
        for (const issue of result.error.issues) {
          issues.push({
            location: "body",
            path: issue.path.join("."),
            message: issue.message,
          });
        }
      } else {
        validated.body = result.data;
        req.body = result.data;
      }
    }

    if (issues.length > 0) {
      next(
        ApiError.badRequest("Request validation failed", "VALIDATION_ERROR", {
          issues,
        })
      );
      return;
    }

    res.locals.validated = validated;
    next();
  };
}
