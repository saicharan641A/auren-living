"use client";

import React, { useState } from "react";
import { Mail, Check, ArrowRight } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { Container } from "@/components/ui/Container";
import { cn } from "@/lib/utils";

export interface NewsletterProps {
  eyebrow?: string;
  title?: string;
  description?: string;
  className?: string;
}

export const Newsletter: React.FC<NewsletterProps> = ({
  eyebrow = "Private Client Circle",
  title = "Inspiration for Considered Living",
  description = "Join our private registry for preview access to seasonal releases, interior monographs, and bespoke commission opportunities.",
  className,
}) => {
  const [email, setEmail] = useState("");
  const [isSubmitted, setIsSubmitted] = useState(false);
  const [isLoading, setIsLoading] = useState(false);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!email) return;

    setIsLoading(true);
    // Simulate lightweight API submission
    setTimeout(() => {
      setIsLoading(false);
      setIsSubmitted(true);
    }, 600);
  };

  return (
    <section
      aria-label="Newsletter Subscription"
      className={cn("w-full bg-surface-subtle py-16 sm:py-24 border-y border-border", className)}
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
            <div className="flex items-center gap-2 px-5 py-3 rounded-btn bg-success/10 border border-success/20 text-success text-xs tracking-wide animate-fadeIn">
              <Check className="w-4 h-4 shrink-0 stroke-[2]" />
              <span>Thank you. You have been added to our private registry.</span>
            </div>
          ) : (
            <form
              onSubmit={handleSubmit}
              className="w-full max-w-md flex flex-col sm:flex-row gap-2.5"
            >
              <div className="relative flex-1">
                <Mail className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-text-muted stroke-[1.5]" />
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="Enter your email address"
                  className="w-full pl-10 pr-4 py-3 bg-surface border border-border rounded-input text-xs sm:text-sm text-primary placeholder:text-text-muted/60 focus:outline-none focus:border-accent focus:ring-1 focus:ring-accent transition-colors"
                />
              </div>
              <Button
                type="submit"
                variant="primary"
                size="md"
                isLoading={isLoading}
                rightIcon={<ArrowRight className="w-3.5 h-3.5" />}
                className="shrink-0"
              >
                Join Registry
              </Button>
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
