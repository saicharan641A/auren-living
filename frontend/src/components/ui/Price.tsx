"use client";

import React from "react";
import { formatCurrency, cn } from "@/lib/utils";
import { useTheme } from "@/theme";

export interface PriceProps {
  price: number;
  originalPrice?: number;
  isPriceApproved?: boolean;
  currency?: string;
  locale?: string;
  size?: "sm" | "md" | "lg";
  className?: string;
}

const sizeClasses = {
  sm: {
    current: "text-xs font-semibold tracking-tight",
    original: "text-[11px]",
    badge: "text-[9px] px-1.5 py-0.5",
  },
  md: {
    current: "text-sm sm:text-base font-semibold tracking-tight",
    original: "text-xs sm:text-sm",
    badge: "text-[10px] px-2 py-0.5",
  },
  lg: {
    current: "text-xl sm:text-2xl font-normal font-heading tracking-tight",
    original: "text-sm sm:text-base",
    badge: "text-xs px-2.5 py-1",
  },
};

export const Price: React.FC<PriceProps> = ({
  price,
  originalPrice,
  isPriceApproved = true,
  currency,
  locale,
  size = "md",
  className,
}) => {
  const { commerce } = useTheme();
  const resolvedCurrency = currency || commerce.currency.code;
  const resolvedLocale = locale || commerce.currency.locale;
  const currentSize = sizeClasses[size];

  if (!isPriceApproved || price <= 0) {
    return (
      <div className={cn("inline-flex items-baseline gap-2 flex-wrap", className)}>
        <span className={cn("text-text-muted italic font-normal", currentSize.current)}>
          Price on request
        </span>
      </div>
    );
  }

  const hasDiscount = originalPrice !== undefined && originalPrice > price;
  const discountPercent = hasDiscount
    ? Math.round(((originalPrice - price) / originalPrice) * 100)
    : 0;

  return (
    <div className={cn("inline-flex items-baseline gap-2 flex-wrap", className)}>
      <span className={cn("text-primary", currentSize.current)}>
        {formatCurrency(price, resolvedCurrency, resolvedLocale)}
      </span>

      {hasDiscount && (
        <>
          <span className={cn("text-text-muted line-through", currentSize.original)}>
            {formatCurrency(originalPrice, resolvedCurrency, resolvedLocale)}
          </span>
          <span className={cn("font-medium uppercase tracking-wider text-accent bg-accent/10 rounded-badge", currentSize.badge)}>
            Save {discountPercent}%
          </span>
        </>
      )}
    </div>
  );
};

