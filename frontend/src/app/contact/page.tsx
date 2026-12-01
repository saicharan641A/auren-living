import type { Metadata } from "next";
import { ContactClient } from "./ContactClient";

export const metadata: Metadata = {
  title: "Contact Us",
  description:
    "Connect with our private client concierge for bespoke architectural furniture inquiries, material samples, and showroom consultations.",
};

export default function ContactPage() {
  return <ContactClient />;
}
