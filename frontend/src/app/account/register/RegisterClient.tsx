"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Header, Footer, Container, Button } from "@/components";
import { ApiClientError } from "@/lib/api";
import { useAuthStore } from "@/store";
import { ArrowRight, AlertCircle } from "lucide-react";

function sanitizeRedirect(raw: string | null): string {
  if (!raw || !raw.startsWith("/") || raw.startsWith("//")) {
    return "/account";
  }
  return raw;
}

export const RegisterClient: React.FC = () => {
  const router = useRouter();
  const searchParams = useSearchParams();
  const redirectTarget = sanitizeRedirect(searchParams.get("redirect"));

  const authStatus = useAuthStore((state) => state.status);
  const bootstrapSession = useAuthStore((state) => state.bootstrapSession);
  const register = useAuthStore((state) => state.register);

  const [firstName, setFirstName] = useState("");
  const [lastName, setLastName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [phone, setPhone] = useState("");
  const [studioName, setStudioName] = useState("");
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

    if (!firstName.trim() || !lastName.trim() || !email.trim() || !password) {
      setErrorMessage("Please fill in all required fields.");
      return;
    }

    setIsSubmitting(true);
    try {
      await register({
        firstName: firstName.trim(),
        lastName: lastName.trim(),
        email: email.trim(),
        password,
        ...(phone.trim() ? { phone: phone.trim() } : {}),
        ...(studioName.trim() ? { studioName: studioName.trim() } : {}),
      });
      router.replace(redirectTarget);
    } catch (err) {
      if (err instanceof ApiClientError) {
        setErrorMessage(err.message);
      } else {
        setErrorMessage(
          "Unable to create your account right now. Please try again."
        );
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  const loginHref =
    redirectTarget !== "/account"
      ? `/account/login?redirect=${encodeURIComponent(redirectTarget)}`
      : "/account/login";

  return (
    <div className="min-h-screen flex flex-col bg-background text-text-main selection:bg-accent selection:text-white">
      <Header />

      <main className="flex-1 py-12 sm:py-16">
        <Container size="sm">
          <div className="max-w-lg mx-auto bg-surface border border-border rounded-card shadow-card p-7 sm:p-10 space-y-7">
            <div className="space-y-2 text-center">
              <span className="text-[10px] uppercase tracking-[0.25em] font-semibold text-accent block">
                Private Client Membership
              </span>
              <h1 className="text-3xl font-normal font-heading text-primary tracking-tight">
                Create Your Account
              </h1>
              <p className="text-xs sm:text-sm text-text-muted font-light">
                Curate your Private Wishlist and preserve your Sanctuary Bag across devices.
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
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <label
                    htmlFor="reg-first-name"
                    className="block text-[11px] uppercase tracking-[0.16em] font-semibold text-text-muted"
                  >
                    First Name *
                  </label>
                  <input
                    id="reg-first-name"
                    type="text"
                    autoComplete="given-name"
                    required
                    value={firstName}
                    onChange={(e) => setFirstName(e.target.value)}
                    placeholder="Aarav"
                    className="w-full h-11 px-3.5 rounded-btn bg-background border border-border text-sm text-text-main placeholder:text-text-muted/60 focus:outline-none focus:ring-2 focus:ring-accent"
                  />
                </div>

                <div className="space-y-1.5">
                  <label
                    htmlFor="reg-last-name"
                    className="block text-[11px] uppercase tracking-[0.16em] font-semibold text-text-muted"
                  >
                    Last Name *
                  </label>
                  <input
                    id="reg-last-name"
                    type="text"
                    autoComplete="family-name"
                    required
                    value={lastName}
                    onChange={(e) => setLastName(e.target.value)}
                    placeholder="Mehta"
                    className="w-full h-11 px-3.5 rounded-btn bg-background border border-border text-sm text-text-main placeholder:text-text-muted/60 focus:outline-none focus:ring-2 focus:ring-accent"
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <label
                  htmlFor="reg-email"
                  className="block text-[11px] uppercase tracking-[0.16em] font-semibold text-text-muted"
                >
                  Email Address *
                </label>
                <input
                  id="reg-email"
                  type="email"
                  autoComplete="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="client@example.com"
                  className="w-full h-11 px-3.5 rounded-btn bg-background border border-border text-sm text-text-main placeholder:text-text-muted/60 focus:outline-none focus:ring-2 focus:ring-accent"
                />
              </div>

              <div className="space-y-1.5">
                <label
                  htmlFor="reg-password"
                  className="block text-[11px] uppercase tracking-[0.16em] font-semibold text-text-muted"
                >
                  Password *
                </label>
                <input
                  id="reg-password"
                  type="password"
                  autoComplete="new-password"
                  required
                  minLength={8}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="At least 8 chars with upper, lower, number & symbol"
                  className="w-full h-11 px-3.5 rounded-btn bg-background border border-border text-sm text-text-main placeholder:text-text-muted/60 focus:outline-none focus:ring-2 focus:ring-accent"
                />
                <p className="text-[11px] text-text-muted">
                  Minimum 8 characters including uppercase, lowercase, digit, and special character.
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <label
                    htmlFor="reg-phone"
                    className="block text-[11px] uppercase tracking-[0.16em] font-semibold text-text-muted"
                  >
                    Phone (Optional)
                  </label>
                  <input
                    id="reg-phone"
                    type="tel"
                    autoComplete="tel"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="+91 98765 43210"
                    className="w-full h-11 px-3.5 rounded-btn bg-background border border-border text-sm text-text-main placeholder:text-text-muted/60 focus:outline-none focus:ring-2 focus:ring-accent"
                  />
                </div>

                <div className="space-y-1.5">
                  <label
                    htmlFor="reg-studio"
                    className="block text-[11px] uppercase tracking-[0.16em] font-semibold text-text-muted"
                  >
                    Studio / Practice (Optional)
                  </label>
                  <input
                    id="reg-studio"
                    type="text"
                    value={studioName}
                    onChange={(e) => setStudioName(e.target.value)}
                    placeholder="Atelier / Design Firm"
                    className="w-full h-11 px-3.5 rounded-btn bg-background border border-border text-sm text-text-main placeholder:text-text-muted/60 focus:outline-none focus:ring-2 focus:ring-accent"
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
                Create Account
              </Button>
            </form>

            <div className="pt-5 border-t border-border text-center space-y-2">
              <p className="text-xs text-text-muted">
                Already have an account?
              </p>
              <Link
                href={loginHref}
                className="inline-flex items-center gap-1.5 text-xs uppercase tracking-[0.16em] font-semibold text-primary hover:text-accent transition-colors"
              >
                Sign In Instead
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
