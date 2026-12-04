"use client";

import React, { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { AlertCircle, Eye, EyeOff, Lock } from "lucide-react";
import { Logo } from "@/components/common/Logo";
import { Button } from "@/components/ui/Button";
import { adminLogin, adminLogout, getAdminMe } from "@/lib/admin-api";
import { ApiClientError } from "@/lib/api";

const adminLoginSchema = z.object({
  email: z
    .string()
    .trim()
    .min(1, "Email address is required")
    .email("Enter a valid email address"),
  password: z
    .string()
    .min(1, "Password is required")
    .max(128, "Password must be 128 characters or fewer"),
});

type AdminLoginFormValues = z.infer<typeof adminLoginSchema>;

export function AdminLoginClient() {
  const router = useRouter();
  const [checkingSession, setCheckingSession] = useState(true);
  const [showPassword, setShowPassword] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<AdminLoginFormValues>({
    resolver: zodResolver(adminLoginSchema),
    defaultValues: {
      email: "",
      password: "",
    },
  });

  useEffect(() => {
    const controller = new AbortController();
    let active = true;

    async function checkExistingSession() {
      const hasAccessDeniedParam =
        new URLSearchParams(window.location.search).get("error") === "access_denied";

      try {
        const { admin } = await getAdminMe(controller.signal);
        if (active && admin.role === "admin") {
          router.replace("/admin/dashboard");
          return;
        }
      } catch {
        if (active && hasAccessDeniedParam) {
          setAuthError(
            "Access denied. This portal is restricted to authorized administrators."
          );
        }
      } finally {
        if (active) {
          setCheckingSession(false);
        }
      }
    }

    void checkExistingSession();

    return () => {
      active = false;
      controller.abort();
    };
  }, [router]);

  const onSubmit = async (values: AdminLoginFormValues) => {
    setAuthError(null);

    try {
      await adminLogin({
        email: values.email.trim(),
        password: values.password,
      });

      const { admin } = await getAdminMe();
      if (admin.role !== "admin") {
        await adminLogout().catch(() => undefined);
        setAuthError(
          "Access denied. This portal is restricted to authorized administrators."
        );
        return;
      }

      router.replace("/admin/dashboard");
    } catch (error) {
      if (error instanceof ApiClientError) {
        if (error.statusCode === 403) {
          await adminLogout().catch(() => undefined);
          setAuthError(
            "Access denied. This portal is restricted to authorized administrators."
          );
          return;
        }
        setAuthError(error.message);
        return;
      }

      setAuthError("Unable to complete sign-in. Please try again.");
    }
  };

  return (
    <main className="min-h-screen bg-background text-text-main flex flex-col items-center justify-center px-4 py-12">
      <div className="w-full max-w-md">
        <div className="flex flex-col items-center text-center mb-8">
          <Logo variant="primary" href="/" className="mb-4" />
          <p className="text-[11px] uppercase tracking-[0.24em] text-secondary font-medium">
            Admin Portal
          </p>
        </div>

        <section
          aria-labelledby="admin-signin-heading"
          className="bg-surface border border-border rounded-[var(--radius-card)] shadow-[var(--shadow-card)] p-8 sm:p-10"
        >
          <div className="mb-6">
            <h1
              id="admin-signin-heading"
              className="font-heading text-2xl sm:text-3xl font-normal tracking-tight text-primary"
            >
              Administrator Sign In
            </h1>
            <p className="mt-2 text-sm text-text-muted">
              Sign in with your authorized AUREN LIVING administrator credentials.
            </p>
          </div>

          {checkingSession ? (
            <div
              className="py-10 flex flex-col items-center justify-center gap-3 text-sm text-text-muted"
              aria-live="polite"
            >
              <span className="inline-block w-5 h-5 border-2 border-primary border-t-transparent rounded-full animate-spin" />
              <span>Verifying session…</span>
            </div>
          ) : (
            <form onSubmit={handleSubmit(onSubmit)} noValidate className="space-y-5">
              {authError && (
                <div
                  role="alert"
                  className="flex items-start gap-2.5 p-3.5 text-sm text-error bg-error/5 border border-error/25 rounded-[var(--radius-input)]"
                >
                  <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
                  <span>{authError}</span>
                </div>
              )}

              <div>
                <label
                  htmlFor="admin-email"
                  className="block text-xs uppercase tracking-widest font-medium text-text-main mb-2"
                >
                  Email Address
                </label>
                <input
                  id="admin-email"
                  type="email"
                  autoComplete="email"
                  aria-invalid={Boolean(errors.email)}
                  aria-describedby={errors.email ? "admin-email-error" : undefined}
                  {...register("email")}
                  className="w-full h-11 px-3.5 bg-surface border border-border rounded-[var(--radius-input)] text-sm text-text-main placeholder:text-text-muted/60 focus:outline-none focus:border-primary focus:ring-2 focus:ring-accent/40 transition-colors"
                  placeholder="admin@aurenliving.com"
                />
                {errors.email && (
                  <p id="admin-email-error" className="mt-1.5 text-xs text-error">
                    {errors.email.message}
                  </p>
                )}
              </div>

              <div>
                <label
                  htmlFor="admin-password"
                  className="block text-xs uppercase tracking-widest font-medium text-text-main mb-2"
                >
                  Password
                </label>
                <div className="relative">
                  <input
                    id="admin-password"
                    type={showPassword ? "text" : "password"}
                    autoComplete="current-password"
                    aria-invalid={Boolean(errors.password)}
                    aria-describedby={errors.password ? "admin-password-error" : undefined}
                    {...register("password")}
                    className="w-full h-11 pl-3.5 pr-11 bg-surface border border-border rounded-[var(--radius-input)] text-sm text-text-main placeholder:text-text-muted/60 focus:outline-none focus:border-primary focus:ring-2 focus:ring-accent/40 transition-colors"
                    placeholder="Enter your password"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((prev) => !prev)}
                    aria-label={showPassword ? "Hide password" : "Show password"}
                    className="absolute inset-y-0 right-0 px-3 flex items-center text-text-muted hover:text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent rounded-r-[var(--radius-input)]"
                  >
                    {showPassword ? (
                      <EyeOff className="w-4 h-4" aria-hidden="true" />
                    ) : (
                      <Eye className="w-4 h-4" aria-hidden="true" />
                    )}
                  </button>
                </div>
                {errors.password && (
                  <p id="admin-password-error" className="mt-1.5 text-xs text-error">
                    {errors.password.message}
                  </p>
                )}
              </div>

              <Button
                type="submit"
                variant="primary"
                size="lg"
                isLoading={isSubmitting}
                leftIcon={<Lock className="w-3.5 h-3.5" aria-hidden="true" />}
                className="w-full mt-2"
              >
                {isSubmitting ? "Signing In…" : "Sign In"}
              </Button>
            </form>
          )}
        </section>

        <p className="mt-6 text-center text-xs text-text-muted">
          Restricted to authorized AUREN LIVING personnel.
        </p>
      </div>
    </main>
  );
}
