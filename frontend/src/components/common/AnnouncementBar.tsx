"use client";

import React, { useState } from "react";
import Link from "next/link";
import { X, ArrowRight } from "lucide-react";
import { cn } from "@/lib/utils";

export interface AnnouncementBarProps {
  message?: string;
  linkText?: string;
  linkHref?: string;
  isDismissible?: boolean;
  className?: string;
}

export const AnnouncementBar: React.FC<AnnouncementBarProps> = ({
  message = "Complimentary white-glove delivery on architectural furnishings over $2,500",
  linkText = "Explore Collection",
  linkHref = "/collections/living",
  isDismissible = true,
  className,
}) => {
  const [isVisible, setIsVisible] = useState(true);

  if (!isVisible) return null;

  return (
    <aside
      aria-label="Announcement"
      className={cn(
        "bg-primary text-primary-foreground text-[11px] font-normal tracking-widest uppercase transition-all duration-300 relative z-40 border-b border-border/10",
        className
      )}
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6 py-2.5 flex items-center justify-center text-center relative">
        <p className="flex items-center gap-2 flex-wrap justify-center pr-6">
          <span className="opacity-90">{message}</span>
          {linkText && linkHref && (
            <Link
              href={linkHref}
              className="inline-flex items-center gap-1 font-medium text-accent hover:underline underline-offset-4 tracking-wider transition-colors"
            >
              <span>{linkText}</span>
              <ArrowRight className="w-3 h-3 stroke-[2]" aria-hidden="true" />
            </Link>
          )}
        </p>

        {isDismissible && (
          <button
            type="button"
            onClick={() => setIsVisible(false)}
            aria-label="Dismiss announcement"
            className="absolute right-4 top-1/2 -translate-y-1/2 text-primary-foreground/60 hover:text-primary-foreground transition-colors p-1 rounded focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-accent"
          >
            <X className="w-3.5 h-3.5 stroke-[1.5]" />
          </button>
        )}
      </div>
    </aside>
  );
};
