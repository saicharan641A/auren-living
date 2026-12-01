import { activeTheme } from "@/theme/registry";
import type { CurrencyConfig } from "@/theme/types";

/**
 * Returns the active brand's currency configuration.
 * Centralised here so multi-client themes can switch currencies globally.
 */
export function getActiveCurrencyConfig(): CurrencyConfig {
  return activeTheme.commerce.currency;
}

/**
 * Reusable currency formatter driven by the centralised brand currency configuration.
 * Defaults to INR (`₹`) with Indian numbering (`en-IN`) for AUREN LIVING.
 */
export function formatCurrency(
  amount: number,
  currency?: string,
  locale?: string
): string {
  const defaultCurrency = getActiveCurrencyConfig();
  const resolvedCurrency = currency || defaultCurrency.code;
  const resolvedLocale = locale || defaultCurrency.locale;

  return new Intl.NumberFormat(resolvedLocale, {
    style: "currency",
    currency: resolvedCurrency,
    minimumFractionDigits: defaultCurrency.minimumFractionDigits ?? 0,
    maximumFractionDigits: defaultCurrency.maximumFractionDigits ?? 2,
  }).format(amount);
}
