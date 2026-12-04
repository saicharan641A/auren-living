import React, { Suspense } from "react";
import type { Metadata } from "next";
import { LoginClient } from "./LoginClient";

export const metadata: Metadata = {
  title: "Sign In",
  description:
    "Sign in to your AUREN LIVING account to view your saved pieces and synchronized Sanctuary Bag.",
};

export default function CustomerLoginPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-background flex items-center justify-center p-6">
          <div className="w-full max-w-md h-96 rounded-card bg-surface border border-border animate-pulse" />
        </div>
      }
    >
      <LoginClient />
    </Suspense>
  );
}
