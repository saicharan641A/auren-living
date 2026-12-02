import crypto from "node:crypto";
import {
  CASHFREE_HTTP_TIMEOUT_MS,
  getCashfreeConfig,
} from "../../config/cashfree.js";
import { ApiError } from "../../utils/apiError.js";
import { timingSafeEqualStrings } from "../../utils/security.js";

export interface CashfreeCreateOrderRequest {
  order_id: string;
  order_amount: number;
  order_currency: "INR";
  customer_details: {
    customer_id: string;
    customer_name: string;
    customer_email: string;
    customer_phone: string;
  };
  order_meta: {
    return_url: string;
    notify_url: string;
  };
  order_expiry_time: string;
}

export interface CashfreeCreateOrderResponse {
  cf_order_id: string;
  order_id: string;
  payment_session_id: string;
  order_status: string;
  order_expiry_time?: string;
}

export interface CashfreePaymentAttempt {
  cf_payment_id: string | number;
  order_id: string;
  payment_status: string;
  payment_amount: number;
  payment_currency: string;
  payment_group?: string;
  bank_reference?: string | null;
  payment_message?: string | null;
  payment_completion_time?: string | null;
}

export async function createCashfreeOrder(
  payload: CashfreeCreateOrderRequest,
  idempotencyKey?: string
): Promise<CashfreeCreateOrderResponse> {
  const config = getCashfreeConfig();

  let response: globalThis.Response;
  try {
    response = await fetch(`${config.baseUrl}/orders`, {
      method: "POST",
      signal: AbortSignal.timeout(CASHFREE_HTTP_TIMEOUT_MS),
      headers: {
        "Content-Type": "application/json",
        Accept: "application/json",
        "x-api-version": config.apiVersion,
        "x-client-id": config.clientId,
        "x-client-secret": config.clientSecret,
        ...(idempotencyKey ? { "x-idempotency-key": idempotencyKey } : {}),
      },
      body: JSON.stringify(payload),
    });
  } catch (error) {
    if (error instanceof Error && error.name === "TimeoutError") {
      throw new ApiError(
        504,
        "PAYMENT_GATEWAY_TIMEOUT",
        "Payment gateway request timed out"
      );
    }
    throw new ApiError(
      502,
      "PAYMENT_GATEWAY_UNAVAILABLE",
      "Unable to reach payment gateway"
    );
  }

  let parsed: unknown;
  try {
    parsed = await response.json();
  } catch {
    throw new ApiError(
      502,
      "PAYMENT_GATEWAY_ERROR",
      "Invalid response received from payment gateway"
    );
  }

  if (!response.ok) {
    throw new ApiError(
      502,
      "PAYMENT_GATEWAY_ERROR",
      "Payment gateway rejected order creation"
    );
  }

  const data = parsed as Partial<CashfreeCreateOrderResponse> | null;
  if (
    !data ||
    typeof data !== "object" ||
    typeof data.payment_session_id !== "string" ||
    !data.payment_session_id ||
    typeof data.order_id !== "string" ||
    !data.order_id
  ) {
    throw new ApiError(
      502,
      "PAYMENT_GATEWAY_ERROR",
      "Malformed order response from payment gateway"
    );
  }

  return {
    cf_order_id: String(data.cf_order_id ?? ""),
    order_id: data.order_id,
    payment_session_id: data.payment_session_id,
    order_status: String(data.order_status ?? "ACTIVE"),
    ...(data.order_expiry_time ? { order_expiry_time: data.order_expiry_time } : {}),
  };
}

export async function getCashfreeOrderPayments(
  cashfreeOrderId: string
): Promise<CashfreePaymentAttempt[]> {
  const config = getCashfreeConfig();

  let response: globalThis.Response;
  try {
    response = await fetch(
      `${config.baseUrl}/orders/${encodeURIComponent(cashfreeOrderId)}/payments`,
      {
        method: "GET",
        signal: AbortSignal.timeout(CASHFREE_HTTP_TIMEOUT_MS),
        headers: {
          Accept: "application/json",
          "x-api-version": config.apiVersion,
          "x-client-id": config.clientId,
          "x-client-secret": config.clientSecret,
        },
      }
    );
  } catch (error) {
    if (error instanceof Error && error.name === "TimeoutError") {
      throw new ApiError(
        504,
        "PAYMENT_GATEWAY_TIMEOUT",
        "Payment status verification timed out"
      );
    }
    throw new ApiError(
      502,
      "PAYMENT_GATEWAY_UNAVAILABLE",
      "Unable to reach payment gateway"
    );
  }

  let parsed: unknown;
  try {
    parsed = await response.json();
  } catch {
    throw new ApiError(
      502,
      "PAYMENT_GATEWAY_ERROR",
      "Invalid payment status response from gateway"
    );
  }

  if (!response.ok || !Array.isArray(parsed)) {
    throw new ApiError(
      502,
      "PAYMENT_GATEWAY_ERROR",
      "Failed to verify payment status with gateway"
    );
  }

  return parsed as CashfreePaymentAttempt[];
}

/**
 * Fetches an existing Cashfree order by merchant order_id for ambiguous timeout recovery.
 * Returns null if Cashfree reports 404 (order was never created remotely).
 */
export async function getCashfreeOrder(
  cashfreeOrderId: string
): Promise<CashfreeCreateOrderResponse | null> {
  const config = getCashfreeConfig();

  let response: globalThis.Response;
  try {
    response = await fetch(
      `${config.baseUrl}/orders/${encodeURIComponent(cashfreeOrderId)}`,
      {
        method: "GET",
        signal: AbortSignal.timeout(CASHFREE_HTTP_TIMEOUT_MS),
        headers: {
          Accept: "application/json",
          "x-api-version": config.apiVersion,
          "x-client-id": config.clientId,
          "x-client-secret": config.clientSecret,
        },
      }
    );
  } catch (error) {
    if (error instanceof Error && error.name === "TimeoutError") {
      throw new ApiError(
        504,
        "PAYMENT_GATEWAY_TIMEOUT",
        "Payment order lookup timed out"
      );
    }
    throw new ApiError(
      502,
      "PAYMENT_GATEWAY_UNAVAILABLE",
      "Unable to reach payment gateway"
    );
  }

  if (response.status === 404) {
    return null;
  }

  let parsed: unknown;
  try {
    parsed = await response.json();
  } catch {
    throw new ApiError(
      502,
      "PAYMENT_GATEWAY_ERROR",
      "Invalid order lookup response from gateway"
    );
  }

  if (!response.ok) {
    throw new ApiError(
      502,
      "PAYMENT_GATEWAY_ERROR",
      "Failed to look up order from payment gateway"
    );
  }

  const data = parsed as Partial<CashfreeCreateOrderResponse> | null;
  if (
    !data ||
    typeof data !== "object" ||
    typeof data.payment_session_id !== "string" ||
    !data.payment_session_id ||
    typeof data.order_id !== "string" ||
    !data.order_id
  ) {
    throw new ApiError(
      502,
      "PAYMENT_GATEWAY_ERROR",
      "Malformed order lookup response from payment gateway"
    );
  }

  return {
    cf_order_id: String(data.cf_order_id ?? ""),
    order_id: data.order_id,
    payment_session_id: data.payment_session_id,
    order_status: String(data.order_status ?? "ACTIVE"),
    ...(data.order_expiry_time ? { order_expiry_time: data.order_expiry_time } : {}),
  };
}

/**
 * Verifies Cashfree webhook signature using HMAC-SHA256(timestamp + rawBody)
 * encoded as Base64, compared in constant time.
 */
export function verifyCashfreeWebhookSignature(
  rawBody: string,
  signatureHeader: string | undefined,
  timestampHeader: string | undefined
): boolean {
  if (!rawBody || !signatureHeader || !timestampHeader) {
    return false;
  }

  const config = getCashfreeConfig();
  const signedPayload = `${timestampHeader}${rawBody}`;
  const computedSignature = crypto
    .createHmac("sha256", config.clientSecret)
    .update(signedPayload, "utf8")
    .digest("base64");

  return timingSafeEqualStrings(computedSignature, signatureHeader.trim());
}
