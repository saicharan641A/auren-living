"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  AlertCircle,
  Boxes,
  FolderTree,
  LayoutDashboard,
  LogOut,
  Menu,
  Package,
  RefreshCw,
  Settings,
  ShoppingBag,
  Users,
  X,
} from "lucide-react";
import { Logo } from "@/components/common/Logo";
import { Button } from "@/components/ui/Button";
import { adminLogout, getAdminMe, type PublicUserDTO } from "@/lib/admin-api";
import { ApiClientError } from "@/lib/api";
import { cn } from "@/lib/utils";

interface NavItem {
  label: string;
  href: string;
  icon: React.ComponentType<{ className?: string; "aria-hidden"?: boolean }>;
}

const ADMIN_NAV_ITEMS: NavItem[] = [
  { label: "Dashboard", href: "/admin/dashboard", icon: LayoutDashboard },
  { label: "Orders", href: "/admin/orders", icon: ShoppingBag },
  { label: "Products", href: "/admin/products", icon: Package },
  { label: "Categories", href: "/admin/categories", icon: FolderTree },
  { label: "Inventory", href: "/admin/inventory", icon: Boxes },
  { label: "Customers", href: "/admin/customers", icon: Users },
  { label: "Store Configuration", href: "/admin/store-config", icon: Settings },
];

function resolvePageTitle(pathname: string): string {
  const match = ADMIN_NAV_ITEMS.find(
    (item) => pathname === item.href || pathname.startsWith(`${item.href}/`)
  );
  return match ? match.label : "Admin Portal";
}

export function AdminShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();

  const [admin, setAdmin] = useState<PublicUserDTO | null>(null);
  const [authStatus, setAuthStatus] = useState<"checking" | "authenticated" | "error">(
    "checking"
  );
  const [authError, setAuthError] = useState<string | null>(null);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [signingOut, setSigningOut] = useState(false);
  const [logoutError, setLogoutError] = useState<string | null>(null);

  const runSessionCheck = useCallback(
    async (signal?: AbortSignal) => {
      try {
        const { admin: currentAdmin } = await getAdminMe(signal);
        if (signal?.aborted) return;

        if (currentAdmin.role !== "admin") {
          await adminLogout().catch(() => undefined);
          router.replace("/admin/login?error=access_denied");
          return;
        }

        setAdmin(currentAdmin);
        setAuthStatus("authenticated");
      } catch (error) {
        if (signal?.aborted) return;

        if (error instanceof ApiClientError) {
          if (error.statusCode === 401) {
            router.replace("/admin/login");
            return;
          }
          if (error.statusCode === 403) {
            await adminLogout().catch(() => undefined);
            router.replace("/admin/login?error=access_denied");
            return;
          }
          setAuthError(error.message);
          setAuthStatus("error");
          return;
        }

        setAuthError(
          "Unable to verify your administrator session. Please check your connection and retry."
        );
        setAuthStatus("error");
      }
    },
    [router]
  );

  const handleRetryVerification = () => {
    setAuthStatus("checking");
    setAuthError(null);
    void runSessionCheck();
  };

  useEffect(() => {
    const controller = new AbortController();

    async function verifyOnMount() {
      await runSessionCheck(controller.signal);
    }

    void verifyOnMount();
    return () => controller.abort();
  }, [runSessionCheck]);

  const handleSignOut = async () => {
    setSigningOut(true);
    setLogoutError(null);

    try {
      await adminLogout();
      setAdmin(null);
      router.replace("/admin/login");
    } catch (error) {
      const message =
        error instanceof ApiClientError
          ? error.message
          : "Unable to sign out right now. Please try again.";
      setLogoutError(message);
    } finally {
      setSigningOut(false);
    }
  };

  if (authStatus === "checking") {
    return (
      <div
        className="min-h-screen bg-background text-text-main flex flex-col items-center justify-center px-4"
        aria-live="polite"
      >
        <div className="flex flex-col items-center gap-4 text-center">
          <span className="inline-block w-6 h-6 border-2 border-primary border-t-transparent rounded-full animate-spin" />
          <p className="text-sm text-text-muted tracking-wide">
            Verifying administrator session…
          </p>
        </div>
      </div>
    );
  }

  if (authStatus === "error" || !admin) {
    return (
      <div className="min-h-screen bg-background text-text-main flex flex-col items-center justify-center px-4">
        <div className="w-full max-w-md bg-surface border border-border rounded-[var(--radius-card)] shadow-[var(--shadow-card)] p-8 text-center">
          <AlertCircle
            className="w-8 h-8 text-error mx-auto mb-3"
            aria-hidden="true"
          />
          <h1 className="font-heading text-xl text-primary mb-2">
            Session Verification Failed
          </h1>
          <p className="text-sm text-text-muted mb-6">
            {authError || "We could not confirm your administrator session."}
          </p>
          <div className="flex flex-col sm:flex-row gap-3 justify-center">
            <Button
              type="button"
              variant="primary"
              size="md"
              leftIcon={<RefreshCw className="w-4 h-4" aria-hidden="true" />}
              onClick={handleRetryVerification}
            >
              Retry
            </Button>
            <Link
              href="/admin/login"
              className="inline-flex items-center justify-center h-11 px-6 text-xs uppercase tracking-widest font-medium border border-border rounded-[var(--radius-btn)] text-primary hover:bg-surface-subtle transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
            >
              Return to Sign In
            </Link>
          </div>
        </div>
      </div>
    );
  }

  const pageTitle = resolvePageTitle(pathname);

  const renderNavLinks = (onNavigate?: () => void) => (
    <nav aria-label="Admin navigation" className="flex-1 px-3 py-5 space-y-1">
      {ADMIN_NAV_ITEMS.map((item) => {
        const Icon = item.icon;
        const isActive =
          pathname === item.href || pathname.startsWith(`${item.href}/`);

        return (
          <Link
            key={item.href}
            href={item.href}
            onClick={onNavigate}
            aria-current={isActive ? "page" : undefined}
            className={cn(
              "flex items-center gap-3 px-3.5 py-2.5 text-sm rounded-[var(--radius-btn)] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent",
              isActive
                ? "bg-primary text-primary-foreground font-medium"
                : "text-text-main hover:bg-surface-subtle hover:text-primary"
            )}
          >
            <Icon className="w-4 h-4 shrink-0" aria-hidden={true} />
            <span>{item.label}</span>
          </Link>
        );
      })}
    </nav>
  );

  return (
    <div className="min-h-screen bg-background text-text-main flex">
      {/* Desktop Sidebar */}
      <aside
        aria-label="Admin sidebar"
        className="hidden lg:flex lg:flex-col lg:w-64 lg:shrink-0 bg-surface border-r border-border"
      >
        <div className="px-6 py-6 border-b border-border-subtle">
          <Logo variant="primary" href="/admin/dashboard" className="mb-2" />
          <p className="text-[10px] uppercase tracking-[0.22em] text-secondary font-medium">
            Admin Portal
          </p>
        </div>

        {renderNavLinks()}

        <div className="p-4 border-t border-border-subtle">
          <p className="text-xs font-medium text-primary truncate">
            {admin.firstName} {admin.lastName}
          </p>
          <p className="text-xs text-text-muted truncate">{admin.email}</p>
        </div>
      </aside>

      {/* Mobile Drawer */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-primary/40"
            aria-hidden="true"
            onClick={() => setMobileMenuOpen(false)}
          />
          <aside
            id="admin-mobile-drawer"
            aria-label="Mobile admin navigation"
            className="relative z-10 w-72 max-w-[85vw] bg-surface border-r border-border flex flex-col h-full shadow-[var(--shadow-elevated)]"
          >
            <div className="px-5 py-5 border-b border-border-subtle flex items-center justify-between">
              <div>
                <Logo variant="primary" href="/admin/dashboard" className="mb-1" />
                <p className="text-[10px] uppercase tracking-[0.22em] text-secondary font-medium">
                  Admin Portal
                </p>
              </div>
              <button
                type="button"
                onClick={() => setMobileMenuOpen(false)}
                aria-label="Close navigation menu"
                className="p-2 rounded-[var(--radius-btn)] text-text-muted hover:text-primary hover:bg-surface-subtle focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
              >
                <X className="w-5 h-5" aria-hidden="true" />
              </button>
            </div>

            {renderNavLinks(() => setMobileMenuOpen(false))}

            <div className="p-4 border-t border-border-subtle">
              <p className="text-xs font-medium text-primary truncate">
                {admin.firstName} {admin.lastName}
              </p>
              <p className="text-xs text-text-muted truncate">{admin.email}</p>
            </div>
          </aside>
        </div>
      )}

      {/* Main Content Column */}
      <div className="flex-1 flex flex-col min-w-0">
        <header className="h-16 bg-surface border-b border-border px-4 sm:px-6 lg:px-8 flex items-center justify-between gap-4 shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              aria-expanded={mobileMenuOpen}
              aria-controls="admin-mobile-drawer"
              aria-label="Open navigation menu"
              className="lg:hidden p-2 -ml-2 rounded-[var(--radius-btn)] text-text-main hover:bg-surface-subtle focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
            >
              <Menu className="w-5 h-5" aria-hidden="true" />
            </button>
            <h1 className="font-heading text-lg sm:text-xl text-primary truncate">
              {pageTitle}
            </h1>
          </div>

          <div className="flex items-center gap-4 shrink-0">
            <div className="hidden sm:block text-right">
              <p className="text-xs font-medium text-primary">
                {admin.firstName} {admin.lastName}
              </p>
              <p className="text-[11px] text-text-muted">{admin.email}</p>
            </div>
            <Button
              type="button"
              variant="outline"
              size="sm"
              isLoading={signingOut}
              onClick={handleSignOut}
              leftIcon={<LogOut className="w-3.5 h-3.5" aria-hidden="true" />}
            >
              Sign Out
            </Button>
          </div>
        </header>

        {logoutError && (
          <div
            role="alert"
            className="mx-4 sm:mx-6 lg:mx-8 mt-4 flex items-center gap-2.5 p-3.5 text-sm text-error bg-error/5 border border-error/25 rounded-[var(--radius-input)]"
          >
            <AlertCircle className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>{logoutError}</span>
          </div>
        )}

        <main className="flex-1 p-4 sm:p-6 lg:p-8">{children}</main>
      </div>
    </div>
  );
}
