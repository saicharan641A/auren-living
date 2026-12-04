"use client";

import React, { useState } from "react";
import { Mail, Check, ArrowRight, AlertCircle } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { Container } from "@/components/ui/Container";
import { ApiClientError, subscribeNewsletter } from "@/lib/api";
import { cn } from "@/lib/utils";

export interface NewsletterProps {
  eyebrow?: string;
  title?: string;
  description?: string;
  className?: string;
}

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export const Newsletter: React.FC<NewsletterProps> = ({
  eyebrow = "Private Client Circle",
  title = "Inspiration for Considered Living",
  description = "Join our private registry for preview access to seasonal releases, interior monographs, and bespoke commission opportunities.",
  className,
}) => {
  const [email, setEmail] = useState("");
  const [isSubmitted, setIsSubmitted] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isLoading) return;

    const trimmed = email.trim();
    if (!trimmed || !EMAIL_REGEX.test(trimmed)) {
      setErrorMessage("Please enter a valid email address.");
      return;
    }

    setErrorMessage(null);
    setIsLoading(true);

    try {
      await subscribeNewsletter({
        email: trimmed,
        source: "website",
      });
      setIsSubmitted(true);
    } catch (err) {
      if (err instanceof ApiClientError) {
        setErrorMessage(err.message);
      } else {
        setErrorMessage(
          "Unable to complete your subscription right now. Please try again."
        );
      }
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <section
      aria-label="Newsletter Subscription"
      className={cn(
        "w-full bg-surface-subtle py-16 sm:py-24 border-y border-border",
        className
      )}
    >
      <Container size="md">
        <div className="flex flex-col items-center text-center">
          <p className="text-[11px] font-medium uppercase tracking-[0.25em] text-accent mb-3">
            {eyebrow}
          </p>
          <h2 className="text-2xl sm:text-3xl md:text-4xl font-normal font-heading text-primary tracking-tight max-w-xl">
            {title}
          </h2>
          <p className="mt-4 text-sm sm:text-base text-text-muted leading-relaxed font-light max-w-lg mb-8">
            {description}
          </p>

          {isSubmitted ? (
            <div
              role="status"
              className="flex items-center gap-2 px-5 py-3 rounded-btn bg-success/10 border border-success/20 text-success text-xs tracking-wide animate-fadeIn"
            >
              <Check className="w-4 h-4 shrink-0 stroke-[2]" />
              <span>
                Thank you. Your email is confirmed in our private registry.
              </span>
            </div>
          ) : (
            <form
              onSubmit={handleSubmit}
              noValidate
              className="w-full max-w-md space-y-2.5"
            >
              <div className="flex flex-col sm:flex-row gap-2.5">
                <div className="relative flex-1">
                  <label htmlFor="newsletter-email" className="sr-only">
                    Email address
                  </label>
                  <Mail className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-text-muted stroke-[1.5]" />
                  <input
                    id="newsletter-email"
                    type="email"
                    required
                    value={email}
                    onChange={(e) => {
                      setEmail(e.target.value);
                      if (errorMessage) setErrorMessage(null);
                    }}
                    placeholder="Enter your email address"
                    aria-invalid={Boolean(errorMessage)}
                    className="w-full pl-10 pr-4 py-3 bg-surface border border-border rounded-input text-xs sm:text-sm text-primary placeholder:text-text-muted/60 focus:outline-none focus:border-accent focus:ring-1 focus:ring-accent transition-colors"
                  />
                </div>
                <Button
                  type="submit"
                  variant="primary"
                  size="md"
                  isLoading={isLoading}
                  disabled={isLoading}
                  rightIcon={<ArrowRight className="w-3.5 h-3.5" />}
                  className="shrink-0"
                >
                  Join Registry
                </Button>
              </div>

              {errorMessage && (
                <div
                  role="alert"
                  className="flex items-center justify-center gap-1.5 text-xs text-error"
                >
                  <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                  <span>{errorMessage}</span>
                </div>
              )}
            </form>
          )}

          <p className="mt-4 text-[11px] text-text-muted/70 tracking-wide font-light">
            We value your sanctuary. Unsubscribe at any time. View our Privacy Policy.
          </p>
        </div>
      </Container>
    </section>
  );
};
