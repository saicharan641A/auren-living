import { ThemeConfig } from "../types";

export const aurenLivingTheme: ThemeConfig = {
  id: "auren-living",
  name: "Auren Living",
  version: "1.0.0",

  identity: {
    name: "AUREN LIVING",
    legalName: "Auren Living Furnishings Ltd.",
    tagline: "Timeless Architecture for Living",
    description: "Curated collection of minimalist luxury furniture, sculptural lighting, and organic architectural pieces.",
    websiteUrl: "https://aurenliving.com",
    logos: {
      primary: "/brands/auren-living/logos/logo.svg",
      light: "/brands/auren-living/logos/logo-light.svg",
      mark: "/brands/auren-living/logos/logo-mark.svg",
      alt: "AUREN LIVING - Architectural Furnishings",
      width: 178,
      height: 32,
    },
    favicons: {
      ico: "/brands/auren-living/favicons/favicon.ico",
      svg: "/brands/auren-living/favicons/favicon.svg",
    },
    contact: {
      email: "concierge@aurenliving.com",
      supportEmail: "clientcare@aurenliving.com",
      phone: "+1 (800) 482-8736",
      address: {
        street: "420 Design Boulevard, Suite 500",
        city: "San Francisco",
        state: "CA",
        postalCode: "94103",
        country: "United States",
      },
      businessHours: "Monday – Saturday: 9:00 AM – 6:00 PM PST",
    },
    socialLinks: {
      instagram: "https://instagram.com/aurenliving",
      pinterest: "https://pinterest.com/aurenliving",
      facebook: "https://facebook.com/aurenliving",
      linkedin: "https://linkedin.com/company/auren-living",
    },
  },

  colors: {
    // Primary - Deep Espresso
    primary: "#241E1A",
    primaryHover: "#171412",
    primaryForeground: "#FAF7F2",

    // Secondary - Warm Taupe
    secondary: "#8C7E72",
    secondaryHover: "#73665B",
    secondaryForeground: "#FFFFFF",

    // Background & Surfaces - Cream & Alabaster
    background: "#FAF7F2",
    surface: "#FFFFFF",
    surfaceSubtle: "#F3EDE4",
    surfaceElevated: "#FFFFFF",

    // Text - Deep Charcoal Espresso
    text: "#1E1A17",
    textMuted: "#786F66",
    textInverted: "#FAF7F2",

    // Accent - Champagne Bronze & Warm Gold
    accent: "#B5956D",
    accentHover: "#9F8057",
    accentForeground: "#FFFFFF",

    // Structural Borders - Warm Stone
    border: "#E7E0D6",
    borderSubtle: "#EFE9DF",
    borderHover: "#D3C7B9",

    // Feedback
    success: "#4D6D53",
    successForeground: "#FFFFFF",
    warning: "#BD8B3A",
    warningForeground: "#FFFFFF",
    error: "#A8483B",
    errorForeground: "#FFFFFF",
  },

  typography: {
    headingFontFamily: "var(--font-heading), 'Playfair Display', Georgia, serif",
    bodyFontFamily: "var(--font-body), 'Plus Jakarta Sans', -apple-system, BlinkMacSystemFont, sans-serif",
    sizes: {
      xs: "0.75rem",     // 12px
      sm: "0.875rem",    // 14px
      base: "1rem",      // 16px
      lg: "1.125rem",    // 18px
      xl: "1.25rem",     // 20px
      "2xl": "1.5rem",   // 24px
      "3xl": "1.875rem", // 30px
      "4xl": "2.25rem",  // 36px
      "5xl": "3rem",     // 48px
    },
    weights: {
      light: "300",
      normal: "400",
      medium: "500",
      semibold: "600",
      bold: "700",
    },
    lineHeights: {
      tight: "1.15",
      snug: "1.3",
      normal: "1.5",
      relaxed: "1.65",
      loose: "1.8",
    },
    letterSpacing: {
      tight: "-0.02em",
      normal: "0em",
      wide: "0.04em",
      wider: "0.08em",
      widest: "0.15em",
    },
  },

  ui: {
    radii: {
      none: "0px",
      subtle: "2px",
      button: "2px", // Architectural minimalist line
      card: "4px",   // Discreet soft corners
      input: "2px",
      badge: "9999px",
      full: "9999px",
    },
    spacing: {
      sectionXs: "3rem",   // 48px
      sectionSm: "4.5rem", // 72px
      sectionMd: "6.5rem", // 104px
      sectionLg: "9rem",   // 144px
      sectionXl: "12rem",  // 192px
      containerPadding: "1.5rem",
    },
    containerWidths: {
      sm: "640px",
      md: "768px",
      lg: "1024px",
      xl: "1280px",
      "2xl": "1440px",
      fluid: "100%",
    },
    shadows: {
      none: "none",
      subtle: "0 1px 3px rgba(36, 30, 26, 0.04)",
      card: "0 4px 20px -2px rgba(36, 30, 26, 0.05)",
      elevated: "0 12px 36px -4px rgba(36, 30, 26, 0.08)",
      dropdown: "0 10px 30px -5px rgba(36, 30, 26, 0.12)",
    },
    transitions: {
      fast: "150ms cubic-bezier(0.4, 0, 0.2, 1)",
      normal: "250ms cubic-bezier(0.4, 0, 0.2, 1)",
      slow: "400ms cubic-bezier(0.4, 0, 0.2, 1)",
    },
  },
};
