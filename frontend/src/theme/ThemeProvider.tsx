"use client";

import React, { createContext, useContext, useEffect, useMemo, useState } from "react";
import { ThemeConfig } from "./types";
import { activeTheme, brandThemes, getTheme } from "./registry";
import { getThemeCssVariables } from "./css-variables";

interface ThemeContextValue {
  theme: ThemeConfig;
  brandId: string;
  setBrandId: (id: string) => void;
  brand: ThemeConfig["identity"];
  colors: ThemeConfig["colors"];
  typography: ThemeConfig["typography"];
  ui: ThemeConfig["ui"];
  commerce: ThemeConfig["commerce"];
}

const ThemeContext = createContext<ThemeContextValue | null>(null);

interface ThemeProviderProps {
  children: React.ReactNode;
  initialBrandId?: string;
}

export function ThemeProvider({
  children,
  initialBrandId = activeTheme.id,
}: ThemeProviderProps) {
  const [currentBrandId, setCurrentBrandId] = useState<string>(initialBrandId);

  const theme = useMemo(() => {
    return getTheme(currentBrandId);
  }, [currentBrandId]);

  // Synchronize CSS custom properties with documentElement
  useEffect(() => {
    if (typeof document === "undefined") return;

    const root = document.documentElement;
    const cssVars = getThemeCssVariables(theme);

    Object.entries(cssVars).forEach(([property, value]) => {
      root.style.setProperty(property, value);
    });

    root.setAttribute("data-brand", theme.id);
  }, [theme]);

  const value = useMemo<ThemeContextValue>(() => {
    return {
      theme,
      brandId: theme.id,
      setBrandId: (id: string) => {
        if (brandThemes[id]) {
          setCurrentBrandId(id);
        } else {
          console.warn(`Brand "${id}" not found in theme registry.`);
        }
      },
      brand: theme.identity,
      colors: theme.colors,
      typography: theme.typography,
      ui: theme.ui,
      commerce: theme.commerce,
    };
  }, [theme]);

  return (
    <ThemeContext.Provider value={value}>
      {children}
    </ThemeContext.Provider>
  );
}

/**
 * Access the active brand identity, theme tokens, and dynamic switching in any component.
 */
export function useTheme(): ThemeContextValue {
  const context = useContext(ThemeContext);
  if (!context) {
    // Graceful fallback for components rendered outside the provider
    return {
      theme: activeTheme,
      brandId: activeTheme.id,
      setBrandId: () => {},
      brand: activeTheme.identity,
      colors: activeTheme.colors,
      typography: activeTheme.typography,
      ui: activeTheme.ui,
      commerce: activeTheme.commerce,
    };
  }
  return context;
}
