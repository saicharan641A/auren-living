"use client";

import React, { useState, useEffect } from "react";
import Link from "next/link";
import { X, ChevronDown, Phone, Mail } from "lucide-react";
import { NavItem } from "@/types/navigation.types";
import { Logo } from "./Logo";
import { useTheme } from "@/theme";
import { cn } from "@/lib/utils";

export interface MobileNavProps {
  isOpen: boolean;
  onClose: () => void;
  items: NavItem[];
}

export const MobileNav: React.FC<MobileNavProps> = ({ isOpen, onClose, items }) => {
  const { brand } = useTheme();
  const [expandedSection, setExpandedSection] = useState<string | null>(null);

  useEffect(() => {
    if (isOpen) {
      document.body.style.overflow = "hidden";
    } else {
      document.body.style.overflow = "unset";
    }
    return () => {
      document.body.style.overflow = "unset";
    };
  }, [isOpen]);

  if (!isOpen) return null;

  const toggleSection = (label: string) => {
    setExpandedSection((prev) => (prev === label ? null : label));
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Mobile Navigation"
      className="fixed inset-0 z-50 flex lg:hidden bg-primary/40 backdrop-blur-sm animate-fadeIn"
      onClick={onClose}
    >
      <div
        className="w-full max-w-sm h-full bg-surface border-r border-border shadow-elevated flex flex-col justify-between overflow-y-auto animate-slideInLeft"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Top Header */}
        <div>
          <div className="p-6 border-b border-border flex items-center justify-between">
            <Logo variant="primary" width={140} height={28} />
            <button
              type="button"
              onClick={onClose}
              aria-label="Close navigation"
              className="p-2 text-text-muted hover:text-primary rounded-btn hover:bg-surface-subtle transition-colors"
            >
              <X className="w-5 h-5 stroke-[1.5]" />
            </button>
          </div>

          {/* Navigation Links */}
          <nav className="p-6 flex flex-col space-y-1">
            {items.map((item) => {
              const hasChildren = item.children && item.children.length > 0;
              const isExpanded = expandedSection === item.label;

              return (
                <div key={item.label} className="border-b border-border/50 py-2">
                  <div className="flex items-center justify-between">
                    <Link
                      href={item.href}
                      onClick={onClose}
                      className="text-sm font-medium uppercase tracking-widest text-text-main hover:text-primary transition-colors py-1.5"
                    >
                      {item.label}
                    </Link>

                    {hasChildren && (
                      <button
                        type="button"
                        onClick={() => toggleSection(item.label)}
                        aria-label={`Toggle ${item.label} categories`}
                        className="p-1.5 text-text-muted hover:text-primary rounded transition-colors"
                      >
                        <ChevronDown
                          className={cn(
                            "w-4 h-4 stroke-[1.5] transition-transform duration-200",
                            isExpanded && "rotate-180"
                          )}
                        />
                      </button>
                    )}
                  </div>

                  {/* Submenu Accordion */}
                  {hasChildren && isExpanded && (
                    <div className="pl-3 pt-2 pb-1 space-y-2 border-l border-border mt-1">
                      {item.children?.map((subItem) => (
                        <Link
                          key={subItem.label}
                          href={subItem.href}
                          onClick={onClose}
                          className="block text-xs text-text-muted hover:text-primary py-1 transition-colors"
                        >
                          {subItem.label}
                        </Link>
                      ))}
                    </div>
                  )}
                </div>
              );
            })}
          </nav>
        </div>

        {/* Footer info in drawer */}
        <div className="p-6 border-t border-border bg-surface-subtle/50 text-xs text-text-muted space-y-3">
          <div className="flex items-center gap-2">
            <Phone className="w-3.5 h-3.5 text-accent shrink-0 stroke-[1.5]" />
            <span>{brand.contact.phone}</span>
          </div>
          <div className="flex items-center gap-2">
            <Mail className="w-3.5 h-3.5 text-accent shrink-0 stroke-[1.5]" />
            <span>{brand.contact.email}</span>
          </div>
          <p className="text-[11px] text-text-muted/80 pt-2 border-t border-border/60">
            {brand.contact.businessHours}
          </p>
        </div>
      </div>
    </div>
  );
};
