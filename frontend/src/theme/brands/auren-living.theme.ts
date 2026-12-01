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
      phone: "+91 80 4828 7360",
      address: {
        street: "14 Lavelle Road, Shanthala Nagar",
        city: "Bengaluru",
        state: "Karnataka",
        postalCode: "560001",
        country: "India",
      },
      businessHours: "Monday – Saturday: 10:00 AM – 7:00 PM IST",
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

  commerce: {
    currency: {
      code: "INR",
      locale: "en-IN",
      symbol: "₹",
      minimumFractionDigits: 0,
      maximumFractionDigits: 2,
    },
    defaultCountry: "India",
    shipping: {
      isConfigured: false,
      freeShippingThreshold: null, // Pending business approval
      standardFee: null,           // Pending business approval
      label: "White-Glove Courier",
      pendingLabel: "Pending business approval",
      pendingNote:
        "Delivery charges and free-shipping thresholds are pending business approval and are not final until configured.",
    },
    tax: {
      isConfigured: false,
      label: "GST & Applicable Taxes",
      rate: null,                  // Pending business approval
      pendingLabel: "Pending business approval",
      pendingNote:
        "Applicable GST rates are pending business approval. Displayed totals exclude unconfigured tax and delivery charges.",
    },
    deliveryTiers: [
      {
        id: "white-glove",
        title: "White-Glove Room-of-Choice Installation",
        eta: "Dispatch timeline confirmed upon readiness",
        description:
          "Two-person architectural team places, levels, assembles, and removes all crating.",
        fee: null, // Pending business approval
        pendingLabel: "Pending approval",
      },
      {
        id: "expedited",
        title: "Priority Climate-Controlled Express",
        eta: "Priority slot confirmed upon readiness",
        description:
          "Dedicated priority transit with scheduled dispatch appointment and full assembly.",
        fee: null, // Pending business approval
        pendingLabel: "Pending approval",
      },
      {
        id: "studio-pickup",
        title: "Bengaluru Gallery Collection",
        eta: "Collection slot confirmed upon readiness",
        description:
          "Collect directly from our Lavelle Road flagship studio once pieces pass final inspection.",
        fee: 0,
        pendingLabel: "Complimentary",
      },
    ],
  },
};

