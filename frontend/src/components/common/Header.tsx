"use client";

import React, { useState } from "react";
import { Search, Menu } from "lucide-react";
import { AnnouncementBar } from "./AnnouncementBar";
import { Logo } from "./Logo";
import { DesktopNav } from "./DesktopNav";
import { MobileNav } from "./MobileNav";
import { SearchModal } from "./SearchModal";
import { AccountButton } from "./AccountButton";
import { CartButton } from "./CartButton";
import { NavItem } from "@/types/navigation.types";
import { MOCK_NAVIGATION } from "@/lib/mock-data";
import { cn } from "@/lib/utils";
import { useCartStore, useHasHydrated, getCartItemCount } from "@/store/cart.store";

export interface HeaderProps {
  navItems?: NavItem[];
  cartCount?: number;
  showAnnouncement?: boolean;
  announcementText?: string;
  className?: string;
}

export const Header: React.FC<HeaderProps> = ({
  navItems = MOCK_NAVIGATION,
  cartCount,
  showAnnouncement = true,
  announcementText,
  className,
}) => {
  const [isSearchOpen, setIsSearchOpen] = useState(false);
  const [isMobileNavOpen, setIsMobileNavOpen] = useState(false);
  const hasHydrated = useHasHydrated();
  const items = useCartStore((state) => state.items);

  const resolvedCartCount =
    cartCount !== undefined
      ? cartCount
      : hasHydrated
      ? getCartItemCount(items)
      : 0;

  return (
    <>
      {showAnnouncement && (
        <AnnouncementBar
          message={announcementText}
        />
      )}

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

            {/* Right: Actions (Search, Account, Cart) */}
            <div className="flex items-center gap-2 sm:gap-3">
              <button
                type="button"
                onClick={() => setIsSearchOpen(true)}
                aria-label="Search catalog"
                className="p-2 text-text-main hover:text-primary rounded-btn hover:bg-surface-subtle transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
              >
                <Search className="w-5 h-5 stroke-[1.5]" />
              </button>

              <AccountButton />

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
