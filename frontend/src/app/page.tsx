"use client";

import Image from "next/image";
import { useTheme } from "@/theme";

export default function Home() {
  const { brand, colors } = useTheme();

  return (
    <main className="flex-1 min-h-screen bg-background text-text-main">
      {/* Design System Header / Brand Bar */}
      <header className="border-b border-border bg-surface/80 backdrop-blur-sm sticky top-0 z-50">
        <div className="max-w-6xl mx-auto px-6 py-4 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <Image
              src={brand.logos.primary}
              alt={brand.logos.alt}
              width={brand.logos.width || 180}
              height={brand.logos.height || 36}
              priority
              className="h-8 w-auto object-contain"
            />
          </div>
          <span className="text-xs uppercase tracking-widest text-text-muted font-medium border border-border px-3 py-1 rounded-badge">
            Design System Active • {brand.name}
          </span>
        </div>
      </header>

      {/* Hero Intro */}
      <section className="max-w-6xl mx-auto px-6 py-16 sm:py-24">
        <div className="max-w-2xl">
          <p className="text-xs font-semibold tracking-widest uppercase text-accent mb-3">
            {brand.tagline}
          </p>
          <h1 className="text-4xl sm:text-5xl font-normal tracking-tight text-primary font-heading leading-tight mb-6">
            Universal E-Commerce Design System
          </h1>
          <p className="text-base sm:text-lg text-text-muted leading-relaxed font-light mb-8">
            {brand.description}
          </p>

          <div className="flex flex-wrap gap-4">
            <button
              type="button"
              className="px-6 py-3 bg-primary text-primary-foreground text-xs uppercase tracking-widest font-medium rounded-btn hover:bg-primary-hover transition-colors shadow-subtle"
            >
              Primary Action
            </button>
            <button
              type="button"
              className="px-6 py-3 bg-surface border border-border text-primary text-xs uppercase tracking-widest font-medium rounded-btn hover:border-border-hover hover:bg-surface-subtle transition-colors"
            >
              Secondary Action
            </button>
            <button
              type="button"
              className="px-6 py-3 bg-accent text-accent-foreground text-xs uppercase tracking-widest font-medium rounded-btn hover:bg-accent-hover transition-colors"
            >
              Accent Highlight
            </button>
          </div>
        </div>

        {/* Semantic Color Tokens Preview */}
        <div className="mt-20 pt-12 border-t border-border">
          <div className="flex items-center justify-between mb-8">
            <div>
              <h2 className="text-xl sm:text-2xl font-heading text-primary">
                Semantic Color System
              </h2>
              <p className="text-xs text-text-muted mt-1">
                Rendered strictly through CSS variables & Tailwind semantic tokens. Zero hardcoded colors.
              </p>
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-4">
            <div className="p-4 bg-surface border border-border rounded-card shadow-card">
              <div className="h-14 rounded-btn bg-primary mb-3 shadow-subtle" />
              <p className="text-xs font-semibold text-text-main">Primary</p>
              <p className="text-[11px] text-text-muted font-mono">{colors.primary}</p>
            </div>

            <div className="p-4 bg-surface border border-border rounded-card shadow-card">
              <div className="h-14 rounded-btn bg-secondary mb-3 shadow-subtle" />
              <p className="text-xs font-semibold text-text-main">Secondary</p>
              <p className="text-[11px] text-text-muted font-mono">{colors.secondary}</p>
            </div>

            <div className="p-4 bg-surface border border-border rounded-card shadow-card">
              <div className="h-14 rounded-btn bg-accent mb-3 shadow-subtle" />
              <p className="text-xs font-semibold text-text-main">Accent</p>
              <p className="text-[11px] text-text-muted font-mono">{colors.accent}</p>
            </div>

            <div className="p-4 bg-surface border border-border rounded-card shadow-card">
              <div className="h-14 rounded-btn bg-background border border-border mb-3" />
              <p className="text-xs font-semibold text-text-main">Background</p>
              <p className="text-[11px] text-text-muted font-mono">{colors.background}</p>
            </div>

            <div className="p-4 bg-surface border border-border rounded-card shadow-card">
              <div className="h-14 rounded-btn bg-surface-subtle border border-border mb-3" />
              <p className="text-xs font-semibold text-text-main">Surface Subtle</p>
              <p className="text-[11px] text-text-muted font-mono">{colors.surfaceSubtle}</p>
            </div>

            <div className="p-4 bg-surface border border-border rounded-card shadow-card">
              <div className="h-14 rounded-btn bg-border mb-3" />
              <p className="text-xs font-semibold text-text-main">Border</p>
              <p className="text-[11px] text-text-muted font-mono">{colors.border}</p>
            </div>
          </div>
        </div>

        {/* UI Structure & Brand Info Card */}
        <div className="mt-12 grid grid-cols-1 md:grid-cols-3 gap-6">
          <div className="p-6 bg-surface border border-border rounded-card shadow-card">
            <h3 className="text-sm font-semibold tracking-wide uppercase text-accent mb-2">
              Brand Identity
            </h3>
            <p className="text-lg font-heading text-primary mb-1">{brand.name}</p>
            <p className="text-xs text-text-muted mb-4">{brand.legalName}</p>
            <div className="text-xs text-text-muted space-y-1">
              <p><span className="text-text-main font-medium">Concierge:</span> {brand.contact.email}</p>
              <p><span className="text-text-main font-medium">Phone:</span> {brand.contact.phone}</p>
              <p><span className="text-text-main font-medium">Studio:</span> {brand.contact.address.city}, {brand.contact.address.state}</p>
            </div>
          </div>

          <div className="p-6 bg-surface border border-border rounded-card shadow-card">
            <h3 className="text-sm font-semibold tracking-wide uppercase text-accent mb-2">
              Typography System
            </h3>
            <p className="text-lg font-heading text-primary mb-1">Playfair Display & Plus Jakarta Sans</p>
            <p className="text-xs text-text-muted mb-4">Serif architectural headings paired with clean grotesque sans.</p>
            <div className="space-y-2">
              <p className="text-xl font-heading text-primary">Sample Heading</p>
              <p className="text-xs text-text-muted leading-relaxed">
                Minimalist luxury furniture curated for modern living sanctuaries.
              </p>
            </div>
          </div>

          <div className="p-6 bg-surface border border-border rounded-card shadow-card">
            <h3 className="text-sm font-semibold tracking-wide uppercase text-accent mb-2">
              Status Feedback
            </h3>
            <div className="space-y-3 pt-2">
              <div className="flex items-center gap-2 text-xs">
                <span className="w-2.5 h-2.5 rounded-full bg-success" />
                <span className="text-text-main font-medium">Success: Sage Green</span>
              </div>
              <div className="flex items-center gap-2 text-xs">
                <span className="w-2.5 h-2.5 rounded-full bg-warning" />
                <span className="text-text-main font-medium">Warning: Warm Amber</span>
              </div>
              <div className="flex items-center gap-2 text-xs">
                <span className="w-2.5 h-2.5 rounded-full bg-error" />
                <span className="text-text-main font-medium">Error: Muted Terracotta</span>
              </div>
            </div>
          </div>
        </div>
      </section>
    </main>
  );
}
