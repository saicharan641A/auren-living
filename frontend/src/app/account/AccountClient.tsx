"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Header,
  Footer,
  Container,
  Breadcrumb,
  Button,
} from "@/components";
import {
  useAuthStore,
  useCartStore,
  useWishlistStore,
  getCartItemCount,
} from "@/store";
import {
  User,
  Mail,
  Phone,
  Building2,
  Heart,
  ShoppingBag,
  Package,
  LogOut,
  CheckCircle2,
  X,
  ArrowRight,
} from "lucide-react";

export const AccountClient: React.FC = () => {
  const router = useRouter();
  const user = useAuthStore((state) => state.user);
  const authStatus = useAuthStore((state) => state.status);
  const lastCartMerge = useAuthStore((state) => state.lastCartMerge);
  const bootstrapSession = useAuthStore((state) => state.bootstrapSession);
  const logout = useAuthStore((state) => state.logout);
  const clearCartMergeNotice = useAuthStore(
    (state) => state.clearCartMergeNotice
  );

  const cartItems = useCartStore((state) => state.items);
  const wishlistCount = useWishlistStore((state) => state.productIds.length);
  const [isLoggingOut, setIsLoggingOut] = useState(false);

  useEffect(() => {
    if (authStatus === "idle") {
      void bootstrapSession();
    }
  }, [authStatus, bootstrapSession]);

  useEffect(() => {
    if (authStatus === "unauthenticated") {
      router.replace("/account/login?redirect=/account");
    }
  }, [authStatus, router]);

  const handleLogout = async (allDevices = false) => {
    setIsLoggingOut(true);
    try {
      await logout(allDevices);
      router.replace("/");
    } finally {
      setIsLoggingOut(false);
    }
  };

  const bagCount = getCartItemCount(cartItems);

  return (
    <div className="min-h-screen flex flex-col bg-background text-text-main selection:bg-accent selection:text-white">
      <Header />

      <main className="flex-1 py-8 sm:py-12">
        <Container size="xl">
          <div className="mb-8">
            <Breadcrumb
              items={[{ label: "My Account", isCurrent: true }]}
            />
          </div>

          {authStatus === "idle" || authStatus === "loading" || !user ? (
            <div className="animate-pulse space-y-6">
              <div className="h-10 w-64 bg-surface-subtle rounded" />
              <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                <div className="lg:col-span-2 h-64 bg-surface border border-border rounded-card" />
                <div className="h-64 bg-surface border border-border rounded-card" />
              </div>
            </div>
          ) : (
            <div className="space-y-8">
              {/* Header */}
              <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-6 border-b border-border">
                <div className="space-y-1.5">
                  <span className="text-[10px] uppercase tracking-[0.25em] font-semibold text-accent block">
                    Private Client Profile
                  </span>
                  <h1 className="text-3xl sm:text-4xl font-normal font-heading text-primary tracking-tight">
                    Welcome, {user.firstName} {user.lastName}
                  </h1>
                </div>

                <div className="flex flex-wrap items-center gap-3">
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => void handleLogout(false)}
                    isLoading={isLoggingOut}
                    leftIcon={<LogOut className="w-4 h-4" />}
                  >
                    Sign Out
                  </Button>
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => void handleLogout(true)}
                    disabled={isLoggingOut}
                  >
                    Sign Out All Devices
                  </Button>
                </div>
              </div>

              {/* Cart Merge Notice */}
              {lastCartMerge &&
                (lastCartMerge.addedCount > 0 ||
                  lastCartMerge.updatedCount > 0 ||
                  (lastCartMerge.skippedItems?.length ?? 0) > 0) && (
                  <div className="p-4 rounded-card bg-surface border border-accent/40 flex items-start justify-between gap-4">
                    <div className="flex items-start gap-3 text-xs sm:text-sm">
                      <CheckCircle2 className="w-5 h-5 text-accent shrink-0 mt-0.5" />
                      <div className="space-y-1">
                        <p className="font-medium text-primary">
                          Your guest Sanctuary Bag has been synchronized with your account.
                        </p>
                        <p className="text-text-muted text-xs">
                          Added {lastCartMerge.addedCount} item(s), updated{" "}
                          {lastCartMerge.updatedCount} item(s).
                          {lastCartMerge.skippedItems &&
                            lastCartMerge.skippedItems.length > 0 &&
                            ` ${lastCartMerge.skippedItems.length} item(s) could not be merged because they are currently unavailable or out of stock.`}
                        </p>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={clearCartMergeNotice}
                      aria-label="Dismiss merge notification"
                      className="p-1 text-text-muted hover:text-primary"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>
                )}

              <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
                {/* Profile Details (Read-Only) */}
                <section className="lg:col-span-7 bg-surface border border-border rounded-card p-6 sm:p-8 shadow-subtle space-y-6">
                  <div className="flex items-center justify-between border-b border-border pb-4">
                    <h2 className="text-xl font-heading text-primary">
                      Account Details
                    </h2>
                    <span className="text-[10px] uppercase tracking-[0.18em] px-2.5 py-1 rounded-badge bg-surface-subtle text-text-muted font-semibold">
                      {user.role}
                    </span>
                  </div>

                  <dl className="grid grid-cols-1 sm:grid-cols-2 gap-6 text-sm">
                    <div className="space-y-1">
                      <dt className="text-[11px] uppercase tracking-[0.16em] text-text-muted flex items-center gap-1.5">
                        <User className="w-3.5 h-3.5" />
                        Full Name
                      </dt>
                      <dd className="font-medium text-text-main">
                        {user.firstName} {user.lastName}
                      </dd>
                    </div>

                    <div className="space-y-1">
                      <dt className="text-[11px] uppercase tracking-[0.16em] text-text-muted flex items-center gap-1.5">
                        <Mail className="w-3.5 h-3.5" />
                        Email Address
                      </dt>
                      <dd className="font-medium text-text-main break-all">
                        {user.email}
                      </dd>
                    </div>

                    <div className="space-y-1">
                      <dt className="text-[11px] uppercase tracking-[0.16em] text-text-muted flex items-center gap-1.5">
                        <Phone className="w-3.5 h-3.5" />
                        Phone
                      </dt>
                      <dd className="font-medium text-text-main">
                        {user.phone || "Not provided"}
                      </dd>
                    </div>

                    <div className="space-y-1">
                      <dt className="text-[11px] uppercase tracking-[0.16em] text-text-muted flex items-center gap-1.5">
                        <Building2 className="w-3.5 h-3.5" />
                        Studio / Practice
                      </dt>
                      <dd className="font-medium text-text-main">
                        {user.studioName || "Personal Account"}
                      </dd>
                    </div>
                  </dl>
                </section>

                {/* Quick Actions */}
                <aside className="lg:col-span-5 space-y-4">
                  <Link
                    href="/cart"
                    className="flex items-center justify-between p-6 bg-surface border border-border rounded-card hover:border-border-hover hover:shadow-card transition-all group"
                  >
                    <div className="flex items-center gap-4">
                      <div className="w-11 h-11 rounded-full bg-surface-subtle border border-border flex items-center justify-center text-accent">
                        <ShoppingBag className="w-5 h-5 stroke-[1.5]" />
                      </div>
                      <div>
                        <p className="text-base font-heading text-primary">
                          Sanctuary Bag
                        </p>
                        <p className="text-xs text-text-muted">
                          {bagCount === 0
                            ? "No pieces currently in your bag"
                            : `${bagCount} ${bagCount === 1 ? "piece" : "pieces"} reserved`}
                        </p>
                      </div>
                    </div>
                    <ArrowRight className="w-4 h-4 text-text-muted group-hover:text-primary group-hover:translate-x-0.5 transition-all" />
                  </Link>

                  <Link
                    href="/wishlist"
                    className="flex items-center justify-between p-6 bg-surface border border-border rounded-card hover:border-border-hover hover:shadow-card transition-all group"
                  >
                    <div className="flex items-center gap-4">
                      <div className="w-11 h-11 rounded-full bg-surface-subtle border border-border flex items-center justify-center text-accent">
                        <Heart className="w-5 h-5 stroke-[1.5]" />
                      </div>
                      <div>
                        <p className="text-base font-heading text-primary">
                          Private Wishlist
                        </p>
                        <p className="text-xs text-text-muted">
                          {wishlistCount === 0
                            ? "No saved pieces yet"
                            : `${wishlistCount} saved ${wishlistCount === 1 ? "piece" : "pieces"}`}
                        </p>
                      </div>
                    </div>
                    <ArrowRight className="w-4 h-4 text-text-muted group-hover:text-primary group-hover:translate-x-0.5 transition-all" />
                  </Link>

                  <Link
                    href="/account/orders"
                    className="flex items-center justify-between p-6 bg-surface border border-border rounded-card hover:border-border-hover hover:shadow-card transition-all group"
                  >
                    <div className="flex items-center gap-4">
                      <div className="w-11 h-11 rounded-full bg-surface-subtle border border-border flex items-center justify-center text-accent">
                        <Package className="w-5 h-5 stroke-[1.5]" />
                      </div>
                      <div>
                        <p className="text-base font-heading text-primary">
                          Order History
                        </p>
                        <p className="text-xs text-text-muted">
                          Track orders, payment status, and white-glove delivery
                        </p>
                      </div>
                    </div>
                    <ArrowRight className="w-4 h-4 text-text-muted group-hover:text-primary group-hover:translate-x-0.5 transition-all" />
                  </Link>

                  <Link
                    href="/products"
                    className="flex items-center justify-between p-6 bg-surface-subtle/60 border border-border rounded-card hover:border-border-hover transition-all group"
                  >
                    <div>
                      <p className="text-sm font-medium text-primary">
                        Explore the Catalog
                      </p>
                      <p className="text-xs text-text-muted">
                        Discover sculptural furnishings and objects
                      </p>
                    </div>
                    <ArrowRight className="w-4 h-4 text-text-muted group-hover:text-primary group-hover:translate-x-0.5 transition-all" />
                  </Link>
                </aside>
              </div>
            </div>
          )}
        </Container>
      </main>

      <Footer />
    </div>
  );
};
