import React from "react";
import Link from "next/link";
import { ChevronRight } from "lucide-react";
import { BreadcrumbItem } from "@/types/navigation.types";
import { cn } from "@/lib/utils";

export interface BreadcrumbProps {
  items: BreadcrumbItem[];
  homeHref?: string;
  className?: string;
}

export const Breadcrumb: React.FC<BreadcrumbProps> = ({
  items,
  homeHref = "/",
  className,
}) => {
  return (
    <nav
      aria-label="Breadcrumb"
      className={cn("flex items-center text-xs tracking-wide text-text-muted", className)}
    >
      <ol className="flex items-center flex-wrap gap-1.5 sm:gap-2">
        <li className="inline-flex items-center">
          <Link
            href={homeHref}
            className="hover:text-primary transition-colors uppercase tracking-widest text-[11px]"
          >
            Home
          </Link>
        </li>

        {items.map((item, index) => {
          const isLast = index === items.length - 1 || item.isCurrent;

          return (
            <li key={index} className="inline-flex items-center gap-1.5 sm:gap-2">
              <ChevronRight
                className="w-3 h-3 text-border-hover shrink-0 stroke-[1.5]"
                aria-hidden="true"
              />
              {isLast || !item.href ? (
                <span
                  aria-current="page"
                  className="font-medium text-primary uppercase tracking-widest text-[11px]"
                >
                  {item.label}
                </span>
              ) : (
                <Link
                  href={item.href}
                  className="hover:text-primary transition-colors uppercase tracking-widest text-[11px]"
                >
                  {item.label}
                </Link>
              )}
            </li>
          );
        })}
      </ol>
    </nav>
  );
};
