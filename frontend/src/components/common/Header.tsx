"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { Search, Menu, Heart } from "lucide-react";
import { AnnouncementBar } from "./AnnouncementBar";
import { Logo } from "./Logo";
import { DesktopNav } from "./DesktopNav";
import { MobileNav } from "./MobileNav";
import { SearchModal } from "./SearchModal";
import { AccountButton } from "./AccountButton";
import { CartButton } from "./CartButton";
import { NavItem } from "@/types/navigation.types";
import { cn } from "@/lib/utils";
import {
  useAuthStore,
  useCartStore,
  useHasHydrated,
  useWishlistStore,
  getCartItemCount,
} from "@/store";

const DEFAULT_NAV_ITEMS: NavItem[] = [
  { label: "Shop All", href: "/products" },
  {
    label: "Collections",
    href: "/collections",
    children: [
      {
        label: "Living Sanctuaries",
        href: "/collections/living",
        description: "Sculptural seating and organic travertine centerpieces",
      },
      {
        label: "Dining Architecture",
        href: "/collections/dining",
        description: "Solid timber tables and curated dining silhouettes",
      },
      {
        label: "Bedroom Retreats",
        href: "/collections/bedroom",
        description: "Low-profile timber beds and bedside companions",
      },
      {
        label: "Sculptural Lighting",
        href: "/collections/lighting",
        description: "Atmospheric illumination in bronze and alabaster",
      },
      {
        label: "Ceramic & Stone Objects",
        href: "/collections/objects",
        description: "Handcrafted vessels and raw marble accents",
      },
    ],
  },
  { label: "Living", href: "/collections/living" },
  { label: "Dining", href: "/collections/dining" },
  { label: "Lighting", href: "/collections/lighting" },
  { label: "Atelier", href: "/contact" },
];

export interface HeaderProps {
  navItems?: NavItem[];
  cartCount?: number;
  showAnnouncement?: boolean;
  announcementText?: string;
  className?: string;
}

export const Header: React.FC<HeaderProps> = ({
  navItems = DEFAULT_NAV_ITEMS,
  cartCount,
  showAnnouncement = true,
  announcementText,
  className,
}) => {
  const [isSearchOpen, setIsSearchOpen] = useState(false);
  const [isMobileNavOpen, setIsMobileNavOpen] = useState(false);
  const hasHydrated = useHasHydrated();

  const items = useCartStore((state) => state.items);
  const authStatus = useAuthStore((state) => state.status);
  const bootstrapSession = useAuthStore((state) => state.bootstrapSession);
  const wishlistCount = useWishlistStore((state) => state.productIds.length);

  useEffect(() => {
    if (authStatus === "idle") {
      void bootstrapSession();
    }
  }, [authStatus, bootstrapSession]);

  const isLoggedIn = authStatus === "authenticated";

  const resolvedCartCount =
    cartCount !== undefined
      ? cartCount
      : hasHydrated
      ? getCartItemCount(items)
      : 0;

  return (
    <>
      {showAnnouncement && <AnnouncementBar message={announcementText} />}

      <header
        className={cn(
          "sticky top-0 z-40 w-full bg-surface/90 backdrop-blur-md border-b border-border transition-all duration-200",
          className
        )}
      >
        <div className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex items-center justify-between h-20">
            {/* Left: Mobile Menu Trigger + Desktop Nav */}
            <div className="flex items-center gap-6">
              <button
                type="button"
                onClick={() => setIsMobileNavOpen(true)}
                aria-label="Open navigation menu"
                className="lg:hidden p-2 text-text-main hover:text-primary rounded-btn hover:bg-surface-subtle transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
              >
                <Menu className="w-5 h-5 stroke-[1.5]" />
              </button>

              <DesktopNav items={navItems} />
            </div>

            {/* Center: Brand Logo */}
            <div className="flex items-center justify-center">
              <Logo variant="primary" />
            </div>

            {/* Right: Actions (Search, Wishlist, Account, Cart) */}
            <div className="flex items-center gap-1.5 sm:gap-3">
              <button
                type="button"
                onClick={() => setIsSearchOpen(true)}
                aria-label="Search catalog"
                className="p-2 text-text-main hover:text-primary rounded-btn hover:bg-surface-subtle transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
              >
                <Search className="w-5 h-5 stroke-[1.5]" />
              </button>

              <Link
                href="/wishlist"
                aria-label={
                  wishlistCount > 0
                    ? `Private Wishlist (${wishlistCount} saved)`
                    : "Private Wishlist"
                }
                className="relative p-2 text-text-main hover:text-primary rounded-btn hover:bg-surface-subtle transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent inline-flex items-center justify-center"
              >
                <Heart className="w-5 h-5 stroke-[1.5]" />
                {hasHydrated && wishlistCount > 0 && (
                  <span
                    aria-hidden="true"
                    className="absolute -top-0.5 -right-0.5 min-w-[16px] h-[16px] px-1 rounded-full bg-accent text-accent-foreground text-[9px] font-semibold flex items-center justify-center leading-none"
                  >
                    {wishlistCount > 99 ? "99+" : wishlistCount}
                  </span>
                )}
              </Link>

              <AccountButton
                href={isLoggedIn ? "/account" : "/account/login"}
                isLoggedIn={isLoggedIn}
              />

              <CartButton itemCount={resolvedCartCount} />
            </div>
          </div>
        </div>
      </header>

      {/* Modals & Overlays */}
      <SearchModal
        isOpen={isSearchOpen}
        onClose={() => setIsSearchOpen(false)}
      />

      <MobileNav
        isOpen={isMobileNavOpen}
        onClose={() => setIsMobileNavOpen(false)}
        items={navItems}
      />
    </>
  );
};
