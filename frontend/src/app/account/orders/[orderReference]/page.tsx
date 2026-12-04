import React, { Suspense } from "react";
import type { Metadata } from "next";
import { OrderDetailClient } from "./OrderDetailClient";

export const metadata: Metadata = {
  title: "Order Details",
  description:
    "View your AUREN LIVING order summary, payment status, and delivery information.",
};

async function OrderDetailContent({
  params,
}: {
  params: Promise<{ orderReference: string }>;
}) {
  const { orderReference } = await params;
  return <OrderDetailClient orderReference={orderReference} />;
}

export default function CustomerOrderDetailPage({
  params,
}: {
  params: Promise<{ orderReference: string }>;
}) {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-background p-8">
          <div className="max-w-5xl mx-auto h-80 rounded-card bg-surface border border-border animate-pulse" />
        </div>
      }
    >
      <OrderDetailContent params={params} />
    </Suspense>
  );
}
