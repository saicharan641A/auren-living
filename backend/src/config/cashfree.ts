import { ApiError } from "../utils/apiError.js";

export const CASHFREE_SANDBOX_BASE_URL = "https://sandbox.cashfree.com/pg";
export const CASHFREE_DEFAULT_API_VERSION = "2025-01-01";
export const CASHFREE_HTTP_TIMEOUT_MS = 15_000;

export interface CashfreeConfig {
  env: "sandbox";
  baseUrl: string;
  clientId: string;
  clientSecret: string;
  apiVersion: string;
  returnUrl: string;
  webhookUrl: string;
}

function isValidHttpUrl(raw: string): boolean {
  try {
    const parsed = new URL(raw);
    return parsed.protocol === "https:" || parsed.protocol === "http:";
  } catch {
    return false;
  }
}

export function getCashfreeConfig(): CashfreeConfig {
  const env = (process.env.CASHFREE_ENV || "sandbox").trim().toLowerCase();
  if (env !== "sandbox") {
    throw ApiError.internal(
      "Only Cashfree sandbox environment is permitted in this phase",
      "CASHFREE_CONFIG_ERROR"
    );
  }

  const clientId = process.env.CASHFREE_CLIENT_ID?.trim();
  const clientSecret = process.env.CASHFREE_CLIENT_SECRET?.trim();
  const apiVersion =
    process.env.CASHFREE_API_VERSION?.trim() || CASHFREE_DEFAULT_API_VERSION;
  const returnUrl = process.env.CASHFREE_RETURN_URL?.trim();
  const webhookUrl = process.env.CASHFREE_WEBHOOK_URL?.trim();

  if (!clientId || !clientSecret || !returnUrl || !webhookUrl) {
    throw ApiError.internal(
      "Cashfree payment gateway is not configured",
      "CASHFREE_CONFIG_ERROR"
    );
  }

  if (!isValidHttpUrl(returnUrl) || !isValidHttpUrl(webhookUrl)) {
    throw ApiError.internal(
      "Cashfree callback URLs are invalid",
      "CASHFREE_CONFIG_ERROR"
    );
  }

  return {
    env: "sandbox",
    baseUrl: CASHFREE_SANDBOX_BASE_URL,
    clientId,
    clientSecret,
    apiVersion,
    returnUrl,
    webhookUrl,
  };
}
