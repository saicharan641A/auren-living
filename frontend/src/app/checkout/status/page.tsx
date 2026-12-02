import React, { Suspense } from "react";
import type { Metadata } from "next";
import { CheckoutStatusClient } from "./CheckoutStatusClient";

export const metadata: Metadata = {
  title: "Payment Status | AUREN LIVING",
  description: "Verify your AUREN LIVING order and payment status.",
};

export default function CheckoutStatusPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen flex items-center justify-center bg-background text-text-muted text-sm">
          Verifying payment status...
        </div>
      }
    >
      <CheckoutStatusClient />
    </Suspense>
  );
}
