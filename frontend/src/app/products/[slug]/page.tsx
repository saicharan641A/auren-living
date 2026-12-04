import { Metadata } from "next";
import { Suspense } from "react";
import { ProductDetailClient } from "./ProductDetailClient";
import { Container } from "@/components/ui/Container";

export const metadata: Metadata = {
  title: "Product Details | AUREN LIVING",
  description: "Explore handcrafted architectural furnishings by AUREN LIVING.",
};

function ProductDetailSkeleton() {
  return (
    <div className="bg-background min-h-screen animate-pulse">
      <Container className="py-6 sm:py-8 lg:py-12">
        <div className="h-4 w-48 bg-surface-subtle rounded mb-8" />
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-16">
          <div className="lg:col-span-7 space-y-4">
            <div className="aspect-[4/5] bg-surface rounded-2xl w-full" />
            <div className="flex gap-3">
              {[1, 2, 3, 4].map((i) => (
                <div key={i} className="w-20 h-20 bg-surface rounded-lg shrink-0" />
              ))}
            </div>
          </div>
          <div className="lg:col-span-5 space-y-6">
            <div className="h-3 w-24 bg-surface-subtle rounded" />
            <div className="h-9 w-3/4 bg-surface rounded" />
            <div className="h-5 w-1/2 bg-surface-subtle rounded" />
            <div className="h-7 w-32 bg-surface rounded" />
            <div className="h-20 w-full bg-surface-subtle/60 rounded-lg" />
          </div>
        </div>
      </Container>
    </div>
  );
}

async function ProductDetailLoader({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  return <ProductDetailClient slug={decodeURIComponent(slug)} />;
}

export default function ProductDetailPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  return (
    <Suspense fallback={<ProductDetailSkeleton />}>
      <ProductDetailLoader params={params} />
    </Suspense>
  );
}
