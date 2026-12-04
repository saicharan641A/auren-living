import { Suspense } from "react";
import type { Metadata } from "next";
import { AdminDashboardOverviewClient } from "./AdminDashboardOverviewClient";

export const metadata: Metadata = {
  title: "Dashboard",
};

export const instant = false;

export default function AdminDashboardPage() {
  return (
    <Suspense
      fallback={
        <div className="space-y-4 animate-pulse">
          <div className="h-8 w-56 bg-surface-subtle rounded" />
          <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
            {[1, 2, 3, 4].map((i) => (
              <div
                key={i}
                className="h-28 bg-surface border border-border rounded-card"
              />
            ))}
          </div>
        </div>
      }
    >
      <AdminDashboardOverviewClient />
    </Suspense>
  );
}
