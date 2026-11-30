"use client";

import React from "react";
import Link from "next/link";
import { ShoppingBag } from "lucide-react";
import { cn } from "@/lib/utils";

export interface CartButtonProps {
  itemCount?: number;
  onClick?: () => void;
  href?: string;
  className?: string;
}

export const CartButton: React.FC<CartButtonProps> = ({
  itemCount = 0,
  onClick,
  href = "/cart",
  className,
}) => {
  const content = (
    <>
      <ShoppingBag
        className="w-5 h-5 stroke-[1.5] text-text-main group-hover:text-primary transition-colors"
        aria-hidden="true"
      />
      {itemCount > 0 && (
        <span
          className="absolute -top-1 -right-1 min-w-[18px] h-[18px] px-1 flex items-center justify-center rounded-full bg-primary text-primary-foreground text-[10px] font-semibold tracking-tighter"
          aria-label={`${itemCount} items in cart`}
        >
          {itemCount > 99 ? "99+" : itemCount}
        </span>
      )}
    </>
  );

  const baseClasses = cn(
    "group relative p-2 rounded-btn text-text-main hover:text-primary hover:bg-surface-subtle transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent",
    className
  );

  if (onClick) {
    return (
      <button
        type="button"
        onClick={onClick}
        aria-label={`Shopping Cart, ${itemCount} items`}
        className={baseClasses}
      >
        {content}
      </button>
    );
  }

  return (
    <Link
      href={href}
      aria-label={`Shopping Cart, ${itemCount} items`}
      className={baseClasses}
    >
      {content}
    </Link>
  );
};
