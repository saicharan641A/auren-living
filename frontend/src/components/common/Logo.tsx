"use client";

import React from "react";
import Link from "next/link";
import Image from "next/image";
import { useTheme } from "@/theme";
import { cn } from "@/lib/utils";

export interface LogoProps {
  variant?: "primary" | "light" | "mark";
  className?: string;
  width?: number;
  height?: number;
  href?: string;
}

export const Logo: React.FC<LogoProps> = ({
  variant = "primary",
  className,
  width,
  height,
  href = "/",
}) => {
  const { brand } = useTheme();

  const logoSrc =
    variant === "light"
      ? brand.logos.light
      : variant === "mark"
      ? brand.logos.mark
      : brand.logos.primary;

  const defaultWidth = variant === "mark" ? 36 : brand.logos.width || 180;
  const defaultHeight = variant === "mark" ? 36 : brand.logos.height || 36;

  return (
    <Link
      href={href}
      className={cn("inline-flex items-center shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent", className)}
      aria-label={`${brand.name} Home`}
    >
      <Image
        src={logoSrc}
        alt={brand.logos.alt || `${brand.name} Logo`}
        width={width || defaultWidth}
        height={height || defaultHeight}
        priority
        className="h-8 w-auto object-contain"
      />
    </Link>
  );
};
