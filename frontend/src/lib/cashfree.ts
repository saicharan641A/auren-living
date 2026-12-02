export const CASHFREE_SDK_URL = "https://sdk.cashfree.com/js/v3/cashfree.js";

export interface CashfreeCheckoutOptions {
  paymentSessionId: string;
  redirectTarget?: "_self" | "_blank" | "_top" | "_modal";
}

export interface CashfreeCheckoutResult {
  error?: {
    message?: string;
  };
  redirect?: boolean;
  paymentDetails?: unknown;
}

export interface CashfreeInstance {
  checkout: (options: CashfreeCheckoutOptions) => Promise<CashfreeCheckoutResult | void>;
}

declare global {
  interface Window {
    Cashfree?: (config: { mode: "sandbox" }) => CashfreeInstance;
  }
}

/**
 * Initializes the official Cashfree JS SDK v3 strictly in sandbox mode.
 */
export function getCashfreeSandboxInstance(): CashfreeInstance {
  if (typeof window === "undefined" || typeof window.Cashfree !== "function") {
    throw new Error(
      "Cashfree payment SDK failed to load. Please refresh the page and try again."
    );
  }

  return window.Cashfree({ mode: "sandbox" });
}
