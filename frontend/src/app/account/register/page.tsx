import React, { Suspense } from "react";
import type { Metadata } from "next";
import { RegisterClient } from "./RegisterClient";

export const metadata: Metadata = {
  title: "Create Account",
  description:
    "Create your AUREN LIVING account to curate a Private Wishlist and sync your Sanctuary Bag.",
};

export default function CustomerRegisterPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-background flex items-center justify-center p-6">
          <div className="w-full max-w-lg h-[520px] rounded-card bg-surface border border-border animate-pulse" />
        </div>
      }
    >
      <RegisterClient />
    </Suspense>
  );
}
