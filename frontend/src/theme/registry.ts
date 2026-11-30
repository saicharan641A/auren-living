import { ThemeConfig } from "./types";
import { aurenLivingTheme } from "./brands/auren-living.theme";

/**
 * Registry of available brand themes.
 * To add a new client or brand, add a new theme file in ./brands/
 * and register it here.
 */
export const brandThemes: Record<string, ThemeConfig> = {
  "auren-living": aurenLivingTheme,
};

/**
 * The default brand identifier.
 * Can be overridden via NEXT_PUBLIC_BRAND environment variable.
 */
export const DEFAULT_BRAND_ID = "auren-living";

export const ACTIVE_BRAND_ID =
  process.env.NEXT_PUBLIC_BRAND && brandThemes[process.env.NEXT_PUBLIC_BRAND]
    ? process.env.NEXT_PUBLIC_BRAND
    : DEFAULT_BRAND_ID;

/**
 * Returns the theme config for a given brand ID with fallback to default.
 */
export function getTheme(brandId: string = ACTIVE_BRAND_ID): ThemeConfig {
  return brandThemes[brandId] || aurenLivingTheme;
}

export const activeTheme = getTheme(ACTIVE_BRAND_ID);
