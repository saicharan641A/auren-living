"use client";

import React from "react";
import Link from "next/link";
import { MapPin, Phone, Mail, Clock } from "lucide-react";
import { InstagramIcon, FacebookIcon, LinkedinIcon } from "./SocialIcons";
import { Logo } from "./Logo";
import { Container } from "@/components/ui/Container";
import { useTheme } from "@/theme";
import { cn } from "@/lib/utils";

export interface FooterProps {
  copyrightYear?: number;
  className?: string;
}

export const Footer: React.FC<FooterProps> = ({ copyrightYear = 2026, className }) => {
  const { brand } = useTheme();

  return (
    <footer
      aria-label="Site Footer"
      className={cn("bg-primary text-primary-foreground pt-16 sm:pt-20 pb-12 border-t border-border/10", className)}
    >
      <Container size="2xl">
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-5 gap-10 lg:gap-12 pb-16 border-b border-white/10">
          {/* Brand & Story Column */}
          <div className="lg:col-span-2 space-y-4 max-w-sm">
            <Logo variant="light" width={160} height={32} />
            <p className="text-xs text-primary-foreground/70 leading-relaxed font-light pt-2">
              {brand.description}
            </p>
            <div className="space-y-2 pt-2 text-xs text-primary-foreground/75">
              <div className="flex items-start gap-2.5">
                <MapPin className="w-3.5 h-3.5 text-accent mt-0.5 shrink-0 stroke-[1.5]" />
                <span>{brand.contact.address.street}, {brand.contact.address.city}, {brand.contact.address.state} {brand.contact.address.postalCode}</span>
              </div>
              <div className="flex items-center gap-2.5">
                <Phone className="w-3.5 h-3.5 text-accent shrink-0 stroke-[1.5]" />
                <span>{brand.contact.phone}</span>
              </div>
              <div className="flex items-center gap-2.5">
                <Mail className="w-3.5 h-3.5 text-accent shrink-0 stroke-[1.5]" />
                <span>{brand.contact.email}</span>
              </div>
            </div>
          </div>

          {/* Collections Column */}
          <div className="space-y-3">
            <h3 className="text-[11px] font-semibold uppercase tracking-[0.2em] text-accent">
              Collections
            </h3>
            <ul className="space-y-2 text-xs text-primary-foreground/70">
              <li>
                <Link href="/collections/living" className="hover:text-primary-foreground transition-colors">
                  Living Sanctuaries
                </Link>
              </li>
              <li>
                <Link href="/collections/dining" className="hover:text-primary-foreground transition-colors">
                  Dining & Entertaining
                </Link>
              </li>
              <li>
                <Link href="/collections/bedroom" className="hover:text-primary-foreground transition-colors">
                  Bedroom Retreat
                </Link>
              </li>
              <li>
                <Link href="/collections/lighting" className="hover:text-primary-foreground transition-colors">
                  Sculptural Lighting
                </Link>
              </li>
              <li>
                <Link href="/collections/objects" className="hover:text-primary-foreground transition-colors">
                  Ceramic & Stone Objects
                </Link>
              </li>
            </ul>
          </div>

          {/* Client Care Column */}
          <div className="space-y-3">
            <h3 className="text-[11px] font-semibold uppercase tracking-[0.2em] text-accent">
              Client Care
            </h3>
            <ul className="space-y-2 text-xs text-primary-foreground/70">
              <li>
                <Link href="/contact" className="hover:text-primary-foreground transition-colors">
                  Contact Us
                </Link>
              </li>
              <li>
                <Link href="/contact" className="hover:text-primary-foreground transition-colors">
                  Private Concierge
                </Link>
              </li>
              <li>
                <Link href="/contact" className="hover:text-primary-foreground transition-colors">
                  Architect & Trade Program
                </Link>
              </li>
              <li>
                <Link href="/delivery" className="hover:text-primary-foreground transition-colors">
                  White-Glove Delivery
                </Link>
              </li>
              <li>
                <Link href="/materials-care" className="hover:text-primary-foreground transition-colors">
                  Material Care Guides
                </Link>
              </li>
              <li>
                <Link href="/returns" className="hover:text-primary-foreground transition-colors">
                  Returns & Warranties
                </Link>
              </li>
            </ul>
          </div>

          {/* Socials & Studio Hours Column */}
          <div className="space-y-4">
            <h3 className="text-[11px] font-semibold uppercase tracking-[0.2em] text-accent">
              Connect
            </h3>
            <div className="flex items-center gap-3">
              {brand.socialLinks.instagram && (
                <a
                  href={brand.socialLinks.instagram}
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-label="Instagram"
                  className="p-2 rounded-full border border-white/20 text-primary-foreground/80 hover:text-primary-foreground hover:border-white transition-colors"
                >
                  <InstagramIcon className="w-4 h-4" />
                </a>
              )}
              {brand.socialLinks.facebook && (
                <a
                  href={brand.socialLinks.facebook}
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-label="Facebook"
                  className="p-2 rounded-full border border-white/20 text-primary-foreground/80 hover:text-primary-foreground hover:border-white transition-colors"
                >
                  <FacebookIcon className="w-4 h-4" />
                </a>
              )}
              {brand.socialLinks.linkedin && (
                <a
                  href={brand.socialLinks.linkedin}
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-label="LinkedIn"
                  className="p-2 rounded-full border border-white/20 text-primary-foreground/80 hover:text-primary-foreground hover:border-white transition-colors"
                >
                  <LinkedinIcon className="w-4 h-4" />
                </a>
              )}
            </div>

            <div className="pt-2">
              <div className="flex items-start gap-2 text-xs text-primary-foreground/70">
                <Clock className="w-3.5 h-3.5 text-accent mt-0.5 shrink-0 stroke-[1.5]" />
                <span>{brand.contact.businessHours}</span>
              </div>
            </div>
          </div>
        </div>

        {/* Bottom Sub-footer */}
        <div className="pt-8 flex flex-col sm:flex-row items-center justify-between gap-4 text-[11px] text-primary-foreground/50 font-light">
          <p>© {copyrightYear} {brand.legalName || brand.name}. All rights reserved.</p>
          <div className="flex items-center gap-6">
            <Link href="/privacy" className="hover:text-primary-foreground transition-colors">
              Privacy Policy
            </Link>
            <Link href="/terms" className="hover:text-primary-foreground transition-colors">
              Terms of Service
            </Link>
            <Link href="/accessibility" className="hover:text-primary-foreground transition-colors">
              Accessibility
            </Link>
          </div>
        </div>
      </Container>
    </footer>
  );
};
