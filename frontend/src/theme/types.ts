/**
 * Universal Multi-Client E-Commerce Theme System
 * Defines strict TypeScript interfaces for all brand tokens.
 */

export interface BrandIdentity {
  name: string;
  legalName?: string;
  tagline: string;
  description: string;
  websiteUrl: string;
  logos: {
    primary: string; // Default header logo
    light: string;   // For dark backgrounds / footer
    mark: string;    // Monogram / standalone icon
    alt: string;     // Accessibility label
    width?: number;
    height?: number;
  };
  favicons: {
    ico: string;
    svg?: string;
    appleTouch?: string;
  };
  contact: {
    email: string;
    supportEmail: string;
    phone: string;
    address: {
      street: string;
      city: string;
      state: string;
      postalCode: string;
      country: string;
    };
    businessHours: string;
  };
  socialLinks: {
    instagram?: string;
    pinterest?: string;
    facebook?: string;
    twitter?: string;
    linkedin?: string;
    youtube?: string;
  };
}

export interface ColorTokens {
  // Brand Main
  primary: string;
  primaryHover: string;
  primaryForeground: string;

  secondary: string;
  secondaryHover: string;
  secondaryForeground: string;

  // Background & Surfaces
  background: string;
  surface: string;
  surfaceSubtle: string;
  surfaceElevated: string;

  // Text
  text: string;
  textMuted: string;
  textInverted: string;

  // Accent & Highlights
  accent: string;
  accentHover: string;
  accentForeground: string;

  // Structural & Borders
  border: string;
  borderSubtle: string;
  borderHover: string;

  // Feedback & Status
  success: string;
  successForeground: string;
  warning: string;
  warningForeground: string;
  error: string;
  errorForeground: string;
}

export interface TypographyTokens {
  headingFontFamily: string;
  bodyFontFamily: string;
  sizes: {
    xs: string;
    sm: string;
    base: string;
    lg: string;
    xl: string;
    "2xl": string;
    "3xl": string;
    "4xl": string;
    "5xl": string;
  };
  weights: {
    light: string;
    normal: string;
    medium: string;
    semibold: string;
    bold: string;
  };
  lineHeights: {
    tight: string;
    snug: string;
    normal: string;
    relaxed: string;
    loose: string;
  };
  letterSpacing: {
    tight: string;
    normal: string;
    wide: string;
    wider: string;
    widest: string;
  };
}

export interface UiTokens {
  radii: {
    none: string;
    subtle: string;
    button: string;
    card: string;
    input: string;
    badge: string;
    full: string;
  };
  spacing: {
    sectionXs: string;
    sectionSm: string;
    sectionMd: string;
    sectionLg: string;
    sectionXl: string;
    containerPadding: string;
  };
  containerWidths: {
    sm: string;
    md: string;
    lg: string;
    xl: string;
    "2xl": string;
    fluid: string;
  };
  shadows: {
    none: string;
    subtle: string;
    card: string;
    elevated: string;
    dropdown: string;
  };
  transitions: {
    fast: string;
    normal: string;
    slow: string;
  };
}

export interface CurrencyConfig {
  code: string;
  locale: string;
  symbol: string;
  minimumFractionDigits?: number;
  maximumFractionDigits?: number;
}

export interface TaxConfig {
  isConfigured: boolean;
  label: string;
  rate: number | null;
  pendingLabel: string;
  pendingNote: string;
}

export interface DeliveryTierConfig {
  id: "white-glove" | "expedited" | "studio-pickup";
  title: string;
  eta: string;
  description: string;
  fee: number | null;
  pendingLabel: string;
}

export interface ShippingConfig {
  isConfigured: boolean;
  freeShippingThreshold: number | null;
  standardFee: number | null;
  label: string;
  pendingLabel: string;
  pendingNote: string;
}

export interface CommerceConfig {
  currency: CurrencyConfig;
  defaultCountry: string;
  shipping: ShippingConfig;
  tax: TaxConfig;
  deliveryTiers: DeliveryTierConfig[];
}

export interface ThemeConfig {
  id: string;
  name: string;
  version: string;
  identity: BrandIdentity;
  colors: ColorTokens;
  typography: TypographyTokens;
  ui: UiTokens;
  commerce: CommerceConfig;
}

