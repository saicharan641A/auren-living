"use client";

import React, { useState, useEffect, useRef } from "react";
import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Search, X, CornerDownLeft, Loader2 } from "lucide-react";
import {
  searchPublicCatalog,
  type ProductSearchResultDTO,
} from "@/lib/catalog-api";
import { ApiClientError, paiseToRupees } from "@/lib/api";
import { formatCurrency } from "@/lib/currency";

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
    "Platform Bed",
  ],
}) => {
  const router = useRouter();
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<ProductSearchResultDTO[]>([]);
  const [backendPopular, setBackendPopular] = useState<string[] | null>(null);
  const [searching, setSearching] = useState(false);
  const [searchError, setSearchError] = useState<string | null>(null);

  const inputRef = useRef<HTMLInputElement>(null);
  const abortControllerRef = useRef<AbortController | null>(null);
  const requestSeqRef = useRef(0);

  const handleClose = () => {
    abortControllerRef.current?.abort();
    setQuery("");
    setResults([]);
    setSearchError(null);
    onClose();
  };

  useEffect(() => {
    if (isOpen) {
      setTimeout(() => inputRef.current?.focus(), 50);
      document.body.style.overflow = "hidden";
    } else {
      document.body.style.overflow = "unset";
    }

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape" && isOpen) {
        abortControllerRef.current?.abort();
        setQuery("");
        setResults([]);
        setSearchError(null);
        onClose();
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => {
      window.removeEventListener("keydown", handleKeyDown);
      document.body.style.overflow = "unset";
    };
  }, [isOpen, onClose]);

  useEffect(() => {
    const trimmed = query.trim();
    if (!isOpen || trimmed.length < 2) {
      abortControllerRef.current?.abort();
      return;
    }

    const timer = setTimeout(() => {
      abortControllerRef.current?.abort();
      const controller = new AbortController();
      abortControllerRef.current = controller;
      const seq = ++requestSeqRef.current;

      setSearching(true);
      setSearchError(null);

      searchPublicCatalog(trimmed, 6, controller.signal)
        .then((res) => {
          if (controller.signal.aborted || seq !== requestSeqRef.current) return;
          setResults(res.results);
          if (res.popularSearches && res.popularSearches.length > 0) {
            setBackendPopular(res.popularSearches);
          }
          setSearchError(null);
        })
        .catch((err) => {
          if (controller.signal.aborted || seq !== requestSeqRef.current) return;
          setResults([]);
          setSearchError(
            err instanceof ApiClientError
              ? err.message
              : "Unable to search catalog right now."
          );
        })
        .finally(() => {
          if (!controller.signal.aborted && seq === requestSeqRef.current) {
            setSearching(false);
          }
        });
    }, 300);

    return () => {
      clearTimeout(timer);
    };
  }, [isOpen, query]);

  if (!isOpen) return null;

  const trimmed = query.trim();
  const displayPopular = backendPopular || popularSearches;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!trimmed) return;
    handleClose();
    router.push(`/products?q=${encodeURIComponent(trimmed)}`);
  };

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
          <form onSubmit={handleSubmit} className="flex items-center gap-4 relative">
            <Search
              className="w-5 h-5 text-text-muted shrink-0 stroke-[1.5]"
              aria-hidden="true"
            />
            <input
              ref={inputRef}
              type="text"
              value={query}
              onChange={(e) => {
                const next = e.target.value;
                setQuery(next);
                if (next.trim().length < 2) {
                  setResults([]);
                  setSearchError(null);
                  setSearching(false);
                }
              }}
              placeholder="Search architectural furnishings, lighting, materials..."
              className="w-full bg-transparent text-lg sm:text-xl font-normal text-primary placeholder:text-text-muted/60 focus:outline-none"
            />
            {searching && (
              <Loader2
                className="w-4 h-4 text-accent animate-spin shrink-0"
                aria-hidden="true"
              />
            )}
            {query && (
              <button
                type="button"
                onClick={() => {
                  setQuery("");
                  setResults([]);
                  setSearchError(null);
                }}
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
          </form>

          {/* Live Search Results */}
          {trimmed.length >= 2 && (
            <div className="mt-6 pt-5 border-t border-border">
              {searchError ? (
                <p className="text-xs text-error">{searchError}</p>
              ) : searching && results.length === 0 ? (
                <p className="text-xs text-text-muted">Searching catalog…</p>
              ) : results.length === 0 ? (
                <p className="text-xs text-text-muted">
                  No artifacts found matching &ldquo;{trimmed}&rdquo;.
                </p>
              ) : (
                <ul className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {results.map((item) => {
                    const priceApproved =
                      item.isPriceApproved &&
                      typeof item.pricePaise === "number" &&
                      item.pricePaise > 0;
                    return (
                      <li key={item.id}>
                        <Link
                          href={`/products/${encodeURIComponent(item.slug || item.id)}`}
                          onClick={handleClose}
                          className="flex items-center gap-3 p-2.5 rounded-card border border-border/60 hover:border-primary/40 hover:bg-surface-subtle/50 transition-colors"
                        >
                          <div className="relative w-12 h-14 rounded-btn overflow-hidden bg-surface-subtle shrink-0">
                            <Image
                              src={
                                item.image ||
                                "/brands/auren-living/logos/logo-mark.svg"
                              }
                              alt={item.name}
                              fill
                              unoptimized
                              className="object-cover"
                            />
                          </div>
                          <div className="min-w-0 flex-1">
                            <p className="text-[10px] uppercase tracking-widest text-accent">
                              {item.category}
                            </p>
                            <p className="text-sm font-heading text-primary truncate">
                              {item.name}
                            </p>
                            <p className="text-xs text-text-muted">
                              {priceApproved
                                ? formatCurrency(
                                    paiseToRupees(item.pricePaise as number)
                                  )
                                : "Price on request"}
                            </p>
                          </div>
                        </Link>
                      </li>
                    );
                  })}
                </ul>
              )}
            </div>
          )}

          {/* Popular searches suggestions */}
          <div className="mt-6 pt-5 border-t border-border">
            <p className="text-[11px] font-medium uppercase tracking-[0.2em] text-accent mb-3">
              Popular Searches
            </p>
            <div className="flex flex-wrap gap-2">
              {displayPopular.map((term) => (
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

          {trimmed.length > 0 && (
            <div className="mt-5 pt-4 border-t border-border/60 flex items-center justify-between text-xs text-text-muted">
              <span>Press enter to see all results for &ldquo;{trimmed}&rdquo;</span>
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
