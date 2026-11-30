"use client";

import React, { useState } from "react";
import Link from "next/link";
import { ChevronDown } from "lucide-react";
import { NavItem } from "@/types/navigation.types";
import { cn } from "@/lib/utils";

export interface DesktopNavProps {
  items: NavItem[];
  className?: string;
}

export const DesktopNav: React.FC<DesktopNavProps> = ({ items, className }) => {
  const [activeDropdown, setActiveDropdown] = useState<string | null>(null);

  return (
    <nav aria-label="Main Navigation" className={cn("hidden lg:flex items-center gap-8", className)}>
      {items.map((item) => {
        const hasChildren = item.children && item.children.length > 0;
        const isOpen = activeDropdown === item.label;

        return (
          <div
            key={item.label}
            className="relative"
            onMouseEnter={() => hasChildren && setActiveDropdown(item.label)}
            onMouseLeave={() => hasChildren && setActiveDropdown(null)}
          >
            <Link
              href={item.href}
              className={cn(
                "inline-flex items-center gap-1.5 py-2 text-xs uppercase tracking-[0.16em] font-medium transition-colors duration-200 select-none",
                isOpen
                  ? "text-primary"
                  : "text-text-main hover:text-primary"
              )}
            >
              <span>{item.label}</span>
              {hasChildren && (
                <ChevronDown
                  className={cn(
                    "w-3.5 h-3.5 stroke-[1.5] text-text-muted transition-transform duration-200",
                    isOpen && "rotate-180 text-primary"
                  )}
                  aria-hidden="true"
                />
              )}
              {item.badge && (
                <span className="text-[9px] uppercase tracking-wider font-semibold px-1.5 py-0.5 rounded-badge bg-accent text-accent-foreground">
                  {item.badge}
                </span>
              )}
            </Link>

            {/* Dropdown Menu */}
            {hasChildren && isOpen && (
              <div
                className="absolute top-full left-0 w-72 pt-2 z-50 animate-fadeIn"
                role="menu"
              >
                <div className="bg-surface border border-border rounded-card shadow-elevated p-3">
                  <div className="flex flex-col space-y-1">
                    {item.children?.map((subItem) => (
                      <Link
                        key={subItem.label}
                        href={subItem.href}
                        role="menuitem"
                        className="group flex flex-col p-2.5 rounded-btn hover:bg-surface-subtle transition-colors"
                      >
                        <span className="text-xs font-medium text-text-main group-hover:text-primary transition-colors">
                          {subItem.label}
                        </span>
                        {subItem.description && (
                          <span className="text-[11px] text-text-muted mt-0.5 line-clamp-1">
                            {subItem.description}
                          </span>
                        )}
                      </Link>
                    ))}
                  </div>
                </div>
              </div>
            )}
          </div>
        );
      })}
    </nav>
  );
};
