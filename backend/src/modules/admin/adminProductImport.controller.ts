import type { Request, Response } from "express";
import { ApiError } from "../../utils/apiError.js";
import { asyncHandler } from "../../utils/asyncHandler.js";
import {
  autoDetectColumnMapping,
  generateProductImportTemplateCsv,
  MAX_CSV_BYTES,
  parseCsvSafely,
  TEMPLATE_COLUMNS,
} from "./adminProductImport.utils.js";
import {
  confirmProductCsvImport,
  getProductImportErrorCsv,
  listProductImportHistory,
  previewProductCsvImport,
} from "./adminProductImport.service.js";
import type {
  ConfirmImportInput,
  PreviewImportInput,
} from "./adminProductImport.validator.js";

export const getProductImportTemplate = asyncHandler(
  async (_req: Request, res: Response) => {
    const csv = generateProductImportTemplateCsv();
    res.setHeader("Content-Type", "text/csv; charset=utf-8");
    res.setHeader(
      "Content-Disposition",
      'attachment; filename="auren-living-product-import-template.csv"'
    );
    res.status(200).send(`\uFEFF${csv}`);
  }
);

export const postProductImportParse = asyncHandler(
  async (req: Request, res: Response) => {
    const rawBody = req.body as unknown;
    let csvText = "";
    if (Buffer.isBuffer(rawBody)) {
      if (rawBody.byteLength > MAX_CSV_BYTES) {
        throw ApiError.badRequest(
          "CSV file exceeds maximum size of 5 MB.",
          "CSV_TOO_LARGE"
        );
      }
      csvText = rawBody.toString("utf8");
    } else if (typeof rawBody === "string") {
      csvText = rawBody;
    } else {
      throw ApiError.badRequest(
        "CSV payload must be uploaded as text/csv.",
        "INVALID_CSV_BODY"
      );
    }

    const parsed = parseCsvSafely(csvText);
    const suggestedMapping = autoDetectColumnMapping(parsed.headers);

    res.status(200).json({
      success: true,
      data: {
        headers: parsed.headers,
        totalRows: parsed.rows.length,
        sampleRows: parsed.rows.slice(0, 5),
        suggestedMapping,
        supportedFields: TEMPLATE_COLUMNS,
      },
    });
  }
);

export const postProductImportPreview = asyncHandler(
  async (req: Request, res: Response) => {
    const body = req.body as PreviewImportInput;
    const preview = await previewProductCsvImport(body);
    res.status(200).json({
      success: true,
      data: preview,
    });
  }
);

export const postProductImportConfirm = asyncHandler(
  async (req: Request, res: Response) => {
    if (!req.user) {
      throw ApiError.unauthorized("Authentication required", "UNAUTHORIZED");
    }
    const body = req.body as ConfirmImportInput;
    const result = await confirmProductCsvImport(body, {
      id: req.user.id,
      email: req.user.email,
    });
    res.status(result.idempotentReplay ? 200 : 201).json({
      success: true,
      data: result,
    });
  }
);

export const getProductImportHistory = asyncHandler(
  async (req: Request, res: Response) => {
    const query = req.query as unknown as { page: number; limit: number };
    const result = await listProductImportHistory(query.page, query.limit);
    res.status(200).json({
      success: true,
      data: result,
    });
  }
);

export const getProductImportErrorsCsv = asyncHandler(
  async (req: Request, res: Response) => {
    const { jobId } = req.params as { jobId: string };
    const { filename, csv } = await getProductImportErrorCsv(jobId);
    res.setHeader("Content-Type", "text/csv; charset=utf-8");
    res.setHeader(
      "Content-Disposition",
      `attachment; filename="${filename}"`
    );
    res.status(200).send(`\uFEFF${csv}`);
  }
);
