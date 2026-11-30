"use client";

import React from "react";
import Link from "next/link";
import { User } from "lucide-react";
import { cn } from "@/lib/utils";

export interface AccountButtonProps {
  href?: string;
  onClick?: () => void;
  isLoggedIn?: boolean;
  className?: string;
}

export const AccountButton: React.FC<AccountButtonProps> = ({
  href = "/account/login",
  onClick,
  isLoggedIn = false,
  className,
}) => {
  const content = (
    <>
      <User
        className={cn(
          "w-5 h-5 stroke-[1.5] transition-colors",
          isLoggedIn ? "text-accent" : "text-text-main group-hover:text-primary"
        )}
        aria-hidden="true"
      />
      {isLoggedIn && (
        <span className="absolute top-1 right-1 w-1.5 h-1.5 rounded-full bg-accent" />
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
        aria-label={isLoggedIn ? "My Account" : "Sign In to Account"}
        className={baseClasses}
      >
        {content}
      </button>
    );
  }

  return (
    <Link
      href={href}
      aria-label={isLoggedIn ? "My Account" : "Sign In to Account"}
      className={baseClasses}
    >
      {content}
    </Link>
  );
};
