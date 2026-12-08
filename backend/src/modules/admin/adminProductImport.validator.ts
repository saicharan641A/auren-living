import { z } from "zod";
import { IMPORT_TARGET_FIELDS } from "./adminProductImport.utils.js";

const columnMappingShape: Record<string, z.ZodTypeAny> = {};
for (const field of IMPORT_TARGET_FIELDS) {
  columnMappingShape[field] = z.string().trim().max(120).optional();
}

export const importOptionsSchema = z.object({
  publishMode: z.enum(["draft", "published"]).default("draft"),
  duplicateSkuPolicy: z.enum(["skip", "update", "stop"]).default("skip"),
  existingProductPolicy: z.enum(["keep", "update"]).default("keep"),
  priceApproval: z.boolean().default(false),
  continueOnError: z.boolean().default(true),
  imageHandling: z
    .enum(["require_valid", "skip_invalid"])
    .default("require_valid"),
});

export const previewImportBodySchema = z.object({
  csvText: z.string().min(1, "CSV content is required."),
  filename: z.string().trim().min(1).max(260).default("import.csv"),
  mapping: z.object(columnMappingShape).partial().default({}),
  options: importOptionsSchema.default({
    publishMode: "draft",
    duplicateSkuPolicy: "skip",
    existingProductPolicy: "keep",
    priceApproval: false,
    continueOnError: true,
    imageHandling: "require_valid",
  }),
});

export const confirmImportBodySchema = previewImportBodySchema.extend({
  idempotencyKey: z.string().trim().min(8).max(120),
});

export const importHistoryQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(50).default(20),
});

export const importJobIdParamsSchema = z.object({
  jobId: z
    .string()
    .trim()
    .regex(/^[a-fA-F0-9]{24}$/, "Invalid import job identifier"),
});

export type ImportOptionsInput = z.infer<typeof importOptionsSchema>;
export type PreviewImportInput = z.infer<typeof previewImportBodySchema>;
export type ConfirmImportInput = z.infer<typeof confirmImportBodySchema>;
