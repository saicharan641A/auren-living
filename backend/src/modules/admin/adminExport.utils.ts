import type { Response } from "express";
import { once } from "node:events";

const DANGEROUS_CSV_PREFIX_REGEX = /^[\s\u0000-\u001F]*[=+\-@\t\r]/;

/**
 * Neutralizes spreadsheet formula injection (CSV/XLSX) by prefixing dangerous
 * leading characters (=, +, -, @, tab, CR) with a single quote.
 */
export function neutralizeFormulaInjection(raw: string): string {
  if (!raw) return raw;
  if (DANGEROUS_CSV_PREFIX_REGEX.test(raw)) {
    return `'${raw}`;
  }
  return raw;
}

/**
 * Formats a single cell for RFC 4180 CSV output with formula injection protection.
 */
export function formatCsvCell(
  value: string | number | boolean | null | undefined
): string {
  if (value === null || value === undefined) {
    return '""';
  }
  const str = neutralizeFormulaInjection(String(value));
  return `"${str.replace(/"/g, '""')}"`;
}

/**
 * Formats an entire CSV row terminated with CRLF.
 */
export function formatCsvRow(
  values: Array<string | number | boolean | null | undefined>
): string {
  return `${values.map(formatCsvCell).join(",")}\r\n`;
}

/**
 * Sanitizes a cell value for XLSX workbook output, preserving safe finite
 * numbers and neutralizing formula strings.
 */
export function formatExcelCell(
  value: string | number | boolean | null | undefined
): string | number {
  if (value === null || value === undefined) {
    return "";
  }
  if (typeof value === "number") {
    return Number.isFinite(value) ? value : "";
  }
  if (typeof value === "boolean") {
    return value ? "Yes" : "No";
  }
  return neutralizeFormulaInjection(value);
}

/**
 * Converts integer paise to a fixed 2-decimal INR string.
 */
export function formatPaiseDecimal(paise: number): string {
  return (paise / 100).toFixed(2);
}

/**
 * Writes a chunk to an Express response stream while respecting backpressure.
 */
export async function writeStreamChunk(
  res: Response,
  chunk: string
): Promise<void> {
  if (!res.write(chunk, "utf8")) {
    await once(res, "drain");
  }
}

/**
 * Formats a safe YYYY-MM-DD filename date stamp.
 */
export function buildExportDateStamp(date = new Date()): string {
  return date.toISOString().slice(0, 10);
}
