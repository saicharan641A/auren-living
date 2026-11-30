import { ThemeConfig } from "./types";

/**
 * Maps a typed ThemeConfig into a dictionary of CSS custom properties.
 */
export function getThemeCssVariables(theme: ThemeConfig): Record<string, string> {
  return {
    // Colors
    "--brand-primary": theme.colors.primary,
    "--brand-primary-hover": theme.colors.primaryHover,
    "--brand-primary-fg": theme.colors.primaryForeground,
    "--brand-secondary": theme.colors.secondary,
    "--brand-secondary-hover": theme.colors.secondaryHover,
    "--brand-secondary-fg": theme.colors.secondaryForeground,
    "--brand-background": theme.colors.background,
    "--brand-surface": theme.colors.surface,
    "--brand-surface-subtle": theme.colors.surfaceSubtle,
    "--brand-surface-elevated": theme.colors.surfaceElevated,
    "--brand-text": theme.colors.text,
    "--brand-text-muted": theme.colors.textMuted,
    "--brand-text-inverted": theme.colors.textInverted,
    "--brand-accent": theme.colors.accent,
    "--brand-accent-hover": theme.colors.accentHover,
    "--brand-accent-fg": theme.colors.accentForeground,
    "--brand-border": theme.colors.border,
    "--brand-border-subtle": theme.colors.borderSubtle,
    "--brand-border-hover": theme.colors.borderHover,
    "--brand-success": theme.colors.success,
    "--brand-success-fg": theme.colors.successForeground,
    "--brand-warning": theme.colors.warning,
    "--brand-warning-fg": theme.colors.warningForeground,
    "--brand-error": theme.colors.error,
    "--brand-error-fg": theme.colors.errorForeground,

    // Radii
    "--radius-btn": theme.ui.radii.button,
    "--radius-card": theme.ui.radii.card,
    "--radius-input": theme.ui.radii.input,
    "--radius-badge": theme.ui.radii.badge,

    // Shadows
    "--shadow-subtle": theme.ui.shadows.subtle,
    "--shadow-card": theme.ui.shadows.card,
    "--shadow-elevated": theme.ui.shadows.elevated,
    "--shadow-dropdown": theme.ui.shadows.dropdown,

    // Transitions
    "--transition-fast": theme.ui.transitions.fast,
    "--transition-normal": theme.ui.transitions.normal,
    "--transition-slow": theme.ui.transitions.slow,
  };
}

/**
 * Converts the theme CSS variables into an inline CSS declaration string
 * suitable for SSR <style> injection into :root.
 */
export function getThemeCssDeclaration(theme: ThemeConfig, selector: string = ":root"): string {
  const vars = getThemeCssVariables(theme);
  const rules = Object.entries(vars)
    .map(([key, val]) => `  ${key}: ${val};`)
    .join("\n");
  return `${selector} {\n${rules}\n}`;
}
