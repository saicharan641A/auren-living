"use client";

import React, { useState, useEffect, useRef } from "react";
import { Search, X, CornerDownLeft } from "lucide-react";

export interface SearchModalProps {
  isOpen: boolean;
  onClose: () => void;
  popularSearches?: string[];
}

export const SearchModal: React.FC<SearchModalProps> = ({
  isOpen,
  onClose,
  popularSearches = [
    "Travertine Table",
    "Bouclé Armchair",
    "Fluted Sideboard",
    "Alabaster Pendant",
    "Minimalist Credenza",
    "Solid Oak Bed",
  ],
}) => {
  const [query, setQuery] = useState("");
  const inputRef = useRef<HTMLInputElement>(null);

  const handleClose = () => {
    setQuery("");
    onClose();
  };

  // Auto-focus when opened & handle Escape key
  useEffect(() => {
    if (isOpen) {
      setTimeout(() => inputRef.current?.focus(), 50);
      document.body.style.overflow = "hidden";
    } else {
      document.body.style.overflow = "unset";
    }

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape" && isOpen) {
        setQuery("");
        onClose();
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => {
      window.removeEventListener("keydown", handleKeyDown);
      document.body.style.overflow = "unset";
    };
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Search Catalog"
      className="fixed inset-0 z-50 flex flex-col justify-start bg-primary/40 backdrop-blur-sm animate-fadeIn"
      onClick={handleClose}
    >
      <div
        className="w-full bg-surface border-b border-border shadow-elevated"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="max-w-4xl mx-auto px-6 py-6 sm:py-8">
          {/* Top Bar: Input & Close */}
          <div className="flex items-center gap-4 relative">
            <Search className="w-5 h-5 text-text-muted shrink-0 stroke-[1.5]" aria-hidden="true" />
            <input
              ref={inputRef}
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search architectural furnishings, lighting, materials..."
              className="w-full bg-transparent text-lg sm:text-xl font-normal text-primary placeholder:text-text-muted/60 focus:outline-none"
            />
            {query && (
              <button
                type="button"
                onClick={() => setQuery("")}
                aria-label="Clear search"
                className="p-1 text-text-muted hover:text-primary transition-colors"
              >
                <X className="w-4 h-4" />
              </button>
            )}
            <button
              type="button"
              onClick={handleClose}
              aria-label="Close search"
              className="p-2 text-text-muted hover:text-primary transition-colors rounded-btn hover:bg-surface-subtle"
            >
              <X className="w-5 h-5 stroke-[1.5]" />
            </button>
          </div>

          {/* Popular searches suggestions */}
          <div className="mt-8 pt-6 border-t border-border">
            <p className="text-[11px] font-medium uppercase tracking-[0.2em] text-accent mb-3">
              Popular Searches
            </p>
            <div className="flex flex-wrap gap-2">
              {popularSearches.map((term) => (
                <button
                  key={term}
                  type="button"
                  onClick={() => setQuery(term)}
                  className="px-3.5 py-1.5 text-xs text-text-main hover:text-primary bg-surface-subtle hover:bg-border/40 rounded-badge transition-colors"
                >
                  {term}
                </button>
              ))}
            </div>
          </div>

          {/* Quick results hint */}
          {query.trim().length > 0 && (
            <div className="mt-6 pt-4 border-t border-border/60 flex items-center justify-between text-xs text-text-muted">
              <span>Press enter to see all results for &ldquo;{query}&rdquo;</span>
              <span className="inline-flex items-center gap-1 font-mono text-[10px] bg-surface-subtle px-2 py-0.5 rounded border border-border">
                <CornerDownLeft className="w-3 h-3" /> Enter
              </span>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
