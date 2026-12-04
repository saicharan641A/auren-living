"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useForm, useWatch } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import {
  Header,
  Footer,
  Container,
  Breadcrumb,
  Button,
} from "@/components";
import { ApiClientError, submitPublicInquiry } from "@/lib/api";
import { useAuthStore } from "@/store";
import { useTheme } from "@/theme";
import { cn } from "@/lib/utils";
import {
  Mail,
  Phone,
  MapPin,
  Clock,
  Send,
  CheckCircle2,
  AlertCircle,
  Sparkles,
  ArrowRight,
  MessageSquare,
} from "lucide-react";

// ---------------------------------------------------------------------------
// Zod Validation Schema
// ---------------------------------------------------------------------------
const contactSchema = z.object({
  name: z
    .string()
    .trim()
    .min(2, "Please enter your full name (minimum 2 characters)"),
  email: z.string().trim().email("Please enter a valid email address"),
  subject: z
    .string()
    .trim()
    .min(3, "Please enter a brief subject (minimum 3 characters)")
    .max(120, "Subject must be 120 characters or fewer"),
  message: z
    .string()
    .trim()
    .min(15, "Please provide a message of at least 15 characters")
    .max(1500, "Message must be 1,500 characters or fewer"),
});

type ContactFormValues = z.infer<typeof contactSchema>;

interface SubmittedInquiry {
  reference: string;
  data: ContactFormValues;
}

const SUGGESTED_SUBJECTS = [
  "Bespoke Furniture Inquiry",
  "Material Swatch Box Request",
  "White-Glove Delivery Question",
  "Architect & Trade Partnership",
];

const inputBaseClass =
  "w-full px-4 py-3 bg-background border rounded-input text-xs sm:text-sm text-primary placeholder:text-text-muted/55 focus:outline-none focus:ring-1 transition-colors";

export const ContactClient: React.FC = () => {
  const { brand } = useTheme();
  const user = useAuthStore((state) => state.user);

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submittedInquiry, setSubmittedInquiry] =
    useState<SubmittedInquiry | null>(null);
  const [formBannerError, setFormBannerError] = useState<string | null>(null);

  const {
    register,
    handleSubmit,
    setValue,
    getValues,
    reset,
    control,
    formState: { errors, submitCount },
  } = useForm<ContactFormValues>({
    resolver: zodResolver(contactSchema),
    mode: "onTouched",
    defaultValues: {
      name: "",
      email: "",
      subject: "",
      message: "",
    },
  });

  useEffect(() => {
    if (!user) return;
    if (!getValues("name") && (user.firstName || user.lastName)) {
      setValue(
        "name",
        [user.firstName, user.lastName].filter(Boolean).join(" "),
        { shouldDirty: false }
      );
    }
    if (!getValues("email") && user.email) {
      setValue("email", user.email, { shouldDirty: false });
    }
  }, [user, getValues, setValue]);

  const currentSubject = useWatch({ control, name: "subject" });
  const currentMessage = useWatch({ control, name: "message" });

  const hasValidationErrors =
    submitCount > 0 && Object.keys(errors).length > 0;

  const onSubmit = async (data: ContactFormValues) => {
    if (isSubmitting) return;
    setFormBannerError(null);
    setIsSubmitting(true);

    try {
      const receipt = await submitPublicInquiry({
        name: data.name,
        email: data.email,
        subject: data.subject,
        message: data.message,
      });

      setSubmittedInquiry({
        reference: receipt.reference,
        data,
      });
    } catch (err) {
      if (err instanceof ApiClientError) {
        setFormBannerError(err.message);
      } else {
        setFormBannerError(
          "We could not submit your inquiry right now. Please try again in a moment."
        );
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  const onInvalid = () => {
    setFormBannerError(
      "Please review the highlighted fields below before sending your inquiry."
    );
  };

  const handleResetInquiry = () => {
    setSubmittedInquiry(null);
    setFormBannerError(null);
    reset();
  };

  return (
    <div className="min-h-screen flex flex-col bg-background text-text-main selection:bg-accent selection:text-white">
      <Header />

      <main className="flex-1 py-8 sm:py-12 lg:py-16">
        <Container size="2xl">
          {/* Breadcrumb */}
          <div className="mb-8">
            <Breadcrumb items={[{ label: "Contact Us", isCurrent: true }]} />
          </div>

          {/* Contact Heading & Brand Introduction */}
          <header className="max-w-3xl pb-10 sm:pb-12 border-b border-border">
            <span className="text-[10px] sm:text-[11px] font-semibold uppercase tracking-[0.25em] text-accent block mb-2.5">
              Private Client Concierge • {brand.name}
            </span>
            <h1 className="text-3xl sm:text-4xl md:text-5xl font-normal font-heading text-primary tracking-tight leading-[1.12]">
              Inquiries &amp; Private Consultations
            </h1>
            <p className="mt-4 text-sm sm:text-base text-text-muted font-light leading-relaxed">
              {brand.description} Whether you are commissioning a bespoke architectural silhouette, requesting material samples, or coordinating white-glove delivery for a private residence, our design specialists are here to assist.
            </p>
          </header>

          {/* Main 2-Column Layout: Brand Details (Left) & Form (Right) */}
          <div className="mt-10 sm:mt-14 grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-14 items-start">
            {/* ============================================================= */}
            {/* LEFT COLUMN: BRAND INTRODUCTION & CONTACT DIRECTORY           */}
            {/* ============================================================= */}
            <aside
              aria-label="Brand Contact Directory"
              className="lg:col-span-5 space-y-6"
            >
              {/* Brand Editorial Manifesto Card */}
              <div className="p-6 sm:p-7 bg-surface-subtle/80 border border-border rounded-card space-y-3">
                <p className="text-[10px] font-semibold uppercase tracking-[0.22em] text-accent">
                  {brand.tagline}
                </p>
                <h2 className="text-xl sm:text-2xl font-normal font-heading text-primary">
                  Studio {brand.name}
                </h2>
                <p className="text-xs sm:text-sm text-text-muted font-light leading-relaxed">
                  Every piece is crafted to live calmly in natural light. Visit our flagship showroom for private appointments or connect directly with our concierge and trade teams by email or telephone.
                </p>
              </div>

              {/* Brand Config Contact Cards */}
              <div className="bg-surface border border-border rounded-card shadow-subtle divide-y divide-border">
                {/* Primary Concierge Email */}
                <div className="p-5 sm:p-6 flex items-start gap-4">
                  <div className="w-10 h-10 rounded-full bg-surface-subtle border border-border flex items-center justify-center text-accent shrink-0">
                    <Mail className="w-4 h-4 stroke-[1.5]" />
                  </div>
                  <div className="min-w-0 space-y-1">
                    <p className="text-[10px] font-semibold uppercase tracking-[0.2em] text-accent">
                      Concierge &amp; Commissions
                    </p>
                    <a
                      href={`mailto:${brand.contact.email}`}
                      className="block text-sm font-medium text-primary hover:text-accent transition-colors break-all"
                    >
                      {brand.contact.email}
                    </a>
                    <p className="text-xs text-text-muted font-light">
                      Client Care:{" "}
                      <a
                        href={`mailto:${brand.contact.supportEmail}`}
                        className="hover:text-primary underline underline-offset-2 transition-colors"
                      >
                        {brand.contact.supportEmail}
                      </a>
                    </p>
                  </div>
                </div>

                {/* Direct Telephone */}
                <div className="p-5 sm:p-6 flex items-start gap-4">
                  <div className="w-10 h-10 rounded-full bg-surface-subtle border border-border flex items-center justify-center text-accent shrink-0">
                    <Phone className="w-4 h-4 stroke-[1.5]" />
                  </div>
                  <div className="space-y-1">
                    <p className="text-[10px] font-semibold uppercase tracking-[0.2em] text-accent">
                      Telephone
                    </p>
                    <a
                      href={`tel:${brand.contact.phone.replace(/[^\d+]/g, "")}`}
                      className="block text-sm font-medium text-primary hover:text-accent transition-colors"
                    >
                      {brand.contact.phone}
                    </a>
                    <p className="text-xs text-text-muted font-light">
                      Dedicated support for orders, finishes, and trade inquiries.
                    </p>
                  </div>
                </div>

                {/* Showroom Location */}
                <div className="p-5 sm:p-6 flex items-start gap-4">
                  <div className="w-10 h-10 rounded-full bg-surface-subtle border border-border flex items-center justify-center text-accent shrink-0">
                    <MapPin className="w-4 h-4 stroke-[1.5]" />
                  </div>
                  <div className="space-y-1">
                    <p className="text-[10px] font-semibold uppercase tracking-[0.2em] text-accent">
                      Flagship Gallery
                    </p>
                    <address className="not-italic text-xs sm:text-sm text-primary leading-relaxed">
                      {brand.contact.address.street}
                      <br />
                      {brand.contact.address.city}, {brand.contact.address.state}{" "}
                      {brand.contact.address.postalCode}
                      <br />
                      {brand.contact.address.country}
                    </address>
                  </div>
                </div>

                {/* Studio Hours */}
                <div className="p-5 sm:p-6 flex items-start gap-4">
                  <div className="w-10 h-10 rounded-full bg-surface-subtle border border-border flex items-center justify-center text-accent shrink-0">
                    <Clock className="w-4 h-4 stroke-[1.5]" />
                  </div>
                  <div className="space-y-1">
                    <p className="text-[10px] font-semibold uppercase tracking-[0.2em] text-accent">
                      Studio Hours
                    </p>
                    <p className="text-xs sm:text-sm text-primary">
                      {brand.contact.businessHours}
                    </p>
                    <p className="text-xs text-text-muted font-light">
                      Private Sunday gallery viewings available by appointment.
                    </p>
                  </div>
                </div>
              </div>
            </aside>

            {/* ============================================================= */}
            {/* RIGHT COLUMN: CONTACT FORM OR SUBMISSION SUCCESS FEEDBACK     */}
            {/* ============================================================= */}
            <section
              aria-label="Contact Form"
              className="lg:col-span-7 bg-surface border border-border rounded-card shadow-card p-6 sm:p-8 lg:p-10"
            >
              {submittedInquiry ? (
                /* --------------------------------------------------------- */
                /* SUBMISSION SUCCESS FEEDBACK STATE                         */
                /* --------------------------------------------------------- */
                <div
                  role="status"
                  aria-live="polite"
                  className="py-6 sm:py-10 text-center space-y-6 animate-fadeIn"
                >
                  <div className="w-16 h-16 mx-auto rounded-full bg-success/10 border border-success/30 flex items-center justify-center text-success">
                    <CheckCircle2 className="w-8 h-8 stroke-[1.75]" />
                  </div>

                  <div className="space-y-2.5 max-w-lg mx-auto">
                    <span className="inline-flex items-center gap-1.5 text-[10px] sm:text-[11px] font-semibold uppercase tracking-[0.25em] text-accent">
                      <Sparkles className="w-3.5 h-3.5" />
                      Inquiry Received
                    </span>
                    <h2 className="text-2xl sm:text-3xl font-normal font-heading text-primary">
                      Thank You, {submittedInquiry.data.name}
                    </h2>
                    <p className="text-xs sm:text-sm text-text-muted font-light leading-relaxed">
                      We have prepared your consultation request regarding{" "}
                      <strong className="font-medium text-primary">
                        &ldquo;{submittedInquiry.data.subject}&rdquo;
                      </strong>{" "}
                      for{" "}
                      <strong className="font-medium text-primary">
                        {submittedInquiry.data.email}
                      </strong>
                      .
                    </p>
                  </div>

                  <div className="max-w-md mx-auto p-4 bg-surface-subtle/70 border border-border rounded-card text-left space-y-2 text-xs">
                    <div className="flex items-center justify-between">
                      <span className="text-text-muted">Reference ID</span>
                      <span className="font-mono font-semibold text-primary">
                        {submittedInquiry.reference}
                      </span>
                    </div>
                    <div className="flex items-center justify-between">
                      <span className="text-text-muted">Studio Desk</span>
                      <span className="text-primary font-medium">
                        {brand.contact.email}
                      </span>
                    </div>
                    <p className="pt-2 border-t border-border/70 text-[11px] text-text-muted italic">
                      Frontend mock submission only — no email or backend request was dispatched.
                    </p>
                  </div>

                  <div className="flex flex-col sm:flex-row items-center justify-center gap-3 pt-2">
                    <Button
                      variant="primary"
                      size="md"
                      onClick={handleResetInquiry}
                    >
                      Send Another Message
                    </Button>
                    <Link href="/products">
                      <Button
                        variant="outline"
                        size="md"
                        rightIcon={<ArrowRight className="w-3.5 h-3.5" />}
                      >
                        Explore Collections
                      </Button>
                    </Link>
                  </div>
                </div>
              ) : (
                /* --------------------------------------------------------- */
                /* INTERACTIVE CONTACT FORM                                  */
                /* --------------------------------------------------------- */
                <div className="space-y-6">
                  <div className="flex items-start justify-between gap-4 pb-5 border-b border-border">
                    <div>
                      <span className="text-[10px] font-semibold uppercase tracking-[0.22em] text-accent block mb-1">
                        Direct Message
                      </span>
                      <h2 className="text-2xl sm:text-3xl font-normal font-heading text-primary">
                        Write to Our Concierge
                      </h2>
                      <p className="text-xs sm:text-sm text-text-muted font-light mt-1">
                        Expect a thoughtful response within one business day.
                      </p>
                    </div>
                    <MessageSquare className="w-5 h-5 text-accent shrink-0 mt-1 stroke-[1.5]" />
                  </div>

                  {/* Validation Alert Summary */}
                  {(formBannerError || hasValidationErrors) && (
                    <div
                      role="alert"
                      className="p-4 bg-error/8 border border-error/40 rounded-card flex items-start gap-3 text-xs sm:text-sm text-error animate-fadeIn"
                    >
                      <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                      <div>
                        <p className="font-semibold">
                          Unable to Submit Inquiry
                        </p>
                        <p className="font-light mt-0.5">
                          {formBannerError ||
                            "Please correct the highlighted fields below."}
                        </p>
                      </div>
                    </div>
                  )}

                  <form
                    onSubmit={handleSubmit(onSubmit, onInvalid)}
                    noValidate
                    className="space-y-5"
                  >
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
                      {/* Name */}
                      <div className="space-y-1.5">
                        <label
                          htmlFor="contact-name"
                          className="block text-[11px] font-medium uppercase tracking-widest text-text-muted"
                        >
                          Full Name *
                        </label>
                        <input
                          id="contact-name"
                          type="text"
                          autoComplete="name"
                          placeholder="Clara Vance"
                          aria-invalid={!!errors.name}
                          aria-describedby={
                            errors.name ? "contact-name-error" : undefined
                          }
                          {...register("name")}
                          className={cn(
                            inputBaseClass,
                            errors.name
                              ? "border-error focus:border-error focus:ring-error"
                              : "border-border focus:border-accent focus:ring-accent"
                          )}
                        />
                        {errors.name && (
                          <p
                            id="contact-name-error"
                            className="text-[11px] text-error font-medium"
                          >
                            {errors.name.message}
                          </p>
                        )}
                      </div>

                      {/* Email */}
                      <div className="space-y-1.5">
                        <label
                          htmlFor="contact-email"
                          className="block text-[11px] font-medium uppercase tracking-widest text-text-muted"
                        >
                          Email Address *
                        </label>
                        <input
                          id="contact-email"
                          type="email"
                          autoComplete="email"
                          placeholder="clara@atelier.com"
                          aria-invalid={!!errors.email}
                          aria-describedby={
                            errors.email ? "contact-email-error" : undefined
                          }
                          {...register("email")}
                          className={cn(
                            inputBaseClass,
                            errors.email
                              ? "border-error focus:border-error focus:ring-error"
                              : "border-border focus:border-accent focus:ring-accent"
                          )}
                        />
                        {errors.email && (
                          <p
                            id="contact-email-error"
                            className="text-[11px] text-error font-medium"
                          >
                            {errors.email.message}
                          </p>
                        )}
                      </div>
                    </div>

                    {/* Subject + Quick Topic Pills */}
                    <div className="space-y-2.5">
                      <label
                        htmlFor="contact-subject"
                        className="block text-[11px] font-medium uppercase tracking-widest text-text-muted"
                      >
                        Subject *
                      </label>

                      <div className="flex flex-wrap gap-2">
                        {SUGGESTED_SUBJECTS.map((topic) => {
                          const isSelected = currentSubject === topic;
                          return (
                            <button
                              key={topic}
                              type="button"
                              onClick={() =>
                                setValue("subject", topic, {
                                  shouldValidate: true,
                                  shouldTouch: true,
                                })
                              }
                              className={cn(
                                "px-3 py-1 text-[11px] rounded-badge border transition-colors cursor-pointer",
                                isSelected
                                  ? "bg-primary text-primary-foreground border-primary"
                                  : "bg-surface-subtle/70 text-text-muted border-border hover:border-border-hover hover:text-primary"
                              )}
                            >
                              {topic}
                            </button>
                          );
                        })}
                      </div>

                      <input
                        id="contact-subject"
                        type="text"
                        placeholder="Select a topic above or enter your subject..."
                        aria-invalid={!!errors.subject}
                        aria-describedby={
                          errors.subject ? "contact-subject-error" : undefined
                        }
                        {...register("subject")}
                        className={cn(
                          inputBaseClass,
                          errors.subject
                            ? "border-error focus:border-error focus:ring-error"
                            : "border-border focus:border-accent focus:ring-accent"
                        )}
                      />
                      {errors.subject && (
                        <p
                          id="contact-subject-error"
                          className="text-[11px] text-error font-medium"
                        >
                          {errors.subject.message}
                        </p>
                      )}
                    </div>

                    {/* Message */}
                    <div className="space-y-1.5">
                      <div className="flex items-center justify-between">
                        <label
                          htmlFor="contact-message"
                          className="block text-[11px] font-medium uppercase tracking-widest text-text-muted"
                        >
                          Message *
                        </label>
                        <span className="text-[10px] text-text-muted">
                          {currentMessage?.length || 0} / 1500
                        </span>
                      </div>

                      <textarea
                        id="contact-message"
                        rows={5}
                        placeholder="Share details about your room dimensions, preferred materials, or delivery timeline..."
                        aria-invalid={!!errors.message}
                        aria-describedby={
                          errors.message ? "contact-message-error" : undefined
                        }
                        {...register("message")}
                        className={cn(
                          inputBaseClass,
                          "resize-y min-h-[130px]",
                          errors.message
                            ? "border-error focus:border-error focus:ring-error"
                            : "border-border focus:border-accent focus:ring-accent"
                        )}
                      />
                      {errors.message && (
                        <p
                          id="contact-message-error"
                          className="text-[11px] text-error font-medium"
                        >
                          {errors.message.message}
                        </p>
                      )}
                    </div>

                    {/* Submit Footer */}
                    <div className="pt-2 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                      <p className="text-[11px] text-text-muted font-light">
                        Local frontend preview — messages are simulated client-side.
                      </p>

                      <Button
                        type="submit"
                        variant="primary"
                        size="lg"
                        isLoading={isSubmitting}
                        leftIcon={<Send className="w-3.5 h-3.5" />}
                        className="w-full sm:w-auto shadow-subtle"
                      >
                        {isSubmitting ? "Sending Inquiry..." : "Send Inquiry"}
                      </Button>
                    </div>
                  </form>
                </div>
              )}
            </section>
          </div>
        </Container>
      </main>

      <Footer />
    </div>
  );
};
