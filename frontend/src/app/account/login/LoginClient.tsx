"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Header, Footer, Container, Button } from "@/components";
import { ApiClientError } from "@/lib/api";
import { useAuthStore } from "@/store";
import { ArrowRight, Lock, Mail, AlertCircle } from "lucide-react";

function sanitizeRedirect(raw: string | null): string {
  if (!raw || !raw.startsWith("/") || raw.startsWith("//")) {
    return "/account";
  }
  return raw;
}

export const LoginClient: React.FC = () => {
  const router = useRouter();
  const searchParams = useSearchParams();
  const redirectTarget = sanitizeRedirect(searchParams.get("redirect"));

  const authStatus = useAuthStore((state) => state.status);
  const bootstrapSession = useAuthStore((state) => state.bootstrapSession);
  const login = useAuthStore((state) => state.login);

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  useEffect(() => {
    if (authStatus === "idle") {
      void bootstrapSession();
    }
  }, [authStatus, bootstrapSession]);

  useEffect(() => {
    if (authStatus === "authenticated") {
      router.replace(redirectTarget);
    }
  }, [authStatus, redirectTarget, router]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);

    if (!email.trim() || !password) {
      setErrorMessage("Please enter both your email address and password.");
      return;
    }

    setIsSubmitting(true);
    try {
      await login({
        email: email.trim(),
        password,
      });
      router.replace(redirectTarget);
    } catch (err) {
      if (err instanceof ApiClientError) {
        setErrorMessage(err.message);
      } else {
        setErrorMessage("Unable to sign in right now. Please try again.");
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  const registerHref =
    redirectTarget !== "/account"
      ? `/account/register?redirect=${encodeURIComponent(redirectTarget)}`
      : "/account/register";

  return (
    <div className="min-h-screen flex flex-col bg-background text-text-main selection:bg-accent selection:text-white">
      <Header />

      <main className="flex-1 py-12 sm:py-20">
        <Container size="sm">
          <div className="max-w-md mx-auto bg-surface border border-border rounded-card shadow-card p-7 sm:p-10 space-y-7">
            <div className="space-y-2 text-center">
              <span className="text-[10px] uppercase tracking-[0.25em] font-semibold text-accent block">
                Private Client Access
              </span>
              <h1 className="text-3xl font-normal font-heading text-primary tracking-tight">
                Welcome Back
              </h1>
              <p className="text-xs sm:text-sm text-text-muted font-light">
                Sign in to access your profile, Private Wishlist, and synced Sanctuary Bag.
              </p>
            </div>

            {errorMessage && (
              <div
                role="alert"
                className="p-3.5 rounded-btn bg-red-500/10 border border-red-500/30 text-red-700 dark:text-red-300 text-xs flex items-start gap-2.5"
              >
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                <span>{errorMessage}</span>
              </div>
            )}

            <form onSubmit={handleSubmit} className="space-y-4">
              <div className="space-y-1.5">
                <label
                  htmlFor="login-email"
                  className="block text-[11px] uppercase tracking-[0.16em] font-semibold text-text-muted"
                >
                  Email Address
                </label>
                <div className="relative">
                  <Mail className="w-4 h-4 text-text-muted absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    id="login-email"
                    type="email"
                    autoComplete="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="client@example.com"
                    className="w-full h-11 pl-10 pr-3.5 rounded-btn bg-background border border-border text-sm text-text-main placeholder:text-text-muted/60 focus:outline-none focus:ring-2 focus:ring-accent"
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <label
                  htmlFor="login-password"
                  className="block text-[11px] uppercase tracking-[0.16em] font-semibold text-text-muted"
                >
                  Password
                </label>
                <div className="relative">
                  <Lock className="w-4 h-4 text-text-muted absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    id="login-password"
                    type="password"
                    autoComplete="current-password"
                    required
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Enter your password"
                    className="w-full h-11 pl-10 pr-3.5 rounded-btn bg-background border border-border text-sm text-text-main placeholder:text-text-muted/60 focus:outline-none focus:ring-2 focus:ring-accent"
                  />
                </div>
              </div>

              <Button
                type="submit"
                variant="primary"
                size="lg"
                isLoading={isSubmitting}
                className="w-full mt-2"
                rightIcon={<ArrowRight className="w-4 h-4" />}
              >
                Sign In
              </Button>
            </form>

            <div className="pt-5 border-t border-border text-center space-y-2">
              <p className="text-xs text-text-muted">
                New to AUREN LIVING?
              </p>
              <Link
                href={registerHref}
                className="inline-flex items-center gap-1.5 text-xs uppercase tracking-[0.16em] font-semibold text-primary hover:text-accent transition-colors"
              >
                Create an Account
                <ArrowRight className="w-3.5 h-3.5" />
              </Link>
            </div>
          </div>
        </Container>
      </main>

      <Footer />
    </div>
  );
};
