import type { Metadata } from "next";
import { CheckoutClient } from "./CheckoutClient";

export const metadata: Metadata = {
  title: "Checkout",
  description:
    "Complete your delivery coordination and review your architectural furnishing order summary.",
};

export default function CheckoutPage() {
  return <CheckoutClient />;
}
