import { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { MOCK_PRODUCTS, getProductByIdOrSlug, getRelatedProducts } from "@/lib/mock-data";
import { ProductDetailClient } from "./ProductDetailClient";
import { Container } from "@/components/ui/Container";

export function generateStaticParams() {
  return MOCK_PRODUCTS.flatMap((p) => [
    { slug: p.id },
    ...(p.slug ? [{ slug: p.slug }] : []),
  ]);
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const product = getProductByIdOrSlug(slug);

  if (!product) {
    return {
      title: "Artifact Not Found | AUREN LIVING",
    };
  }

  return {
    title: `${product.name} — ${product.category} Sanctuary`,
    description: product.subtitle || `${product.name} handcrafted by AUREN LIVING.`,
    openGraph: {
      title: product.name,
      description: product.subtitle,
      images: [
        {
          url: product.images[0],
          width: 800,
          height: 1000,
          alt: product.name,
        },
      ],
    },
  };
}

function ProductDetailSkeleton() {
  return (
    <div className="bg-background min-h-screen animate-pulse">
      <Container className="py-6 sm:py-8 lg:py-12">
        {/* Breadcrumb Skeleton */}
        <div className="h-4 w-48 bg-surface-hover rounded mb-8" />

        {/* Product Grid Skeleton */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-16">
          {/* Gallery Skeleton (7 cols) */}
          <div className="lg:col-span-7 space-y-4">
            <div className="aspect-[4/5] bg-surface rounded-2xl w-full" />
            <div className="flex gap-3">
              {[1, 2, 3, 4].map((i) => (
                <div key={i} className="w-20 h-20 bg-surface rounded-lg shrink-0" />
              ))}
            </div>
          </div>

          {/* Details Skeleton (5 cols) */}
          <div className="lg:col-span-5 space-y-6">
            <div className="h-3 w-24 bg-surface-hover rounded" />
            <div className="h-9 w-3/4 bg-surface rounded" />
            <div className="h-5 w-1/2 bg-surface-hover rounded" />
            <div className="h-7 w-32 bg-surface rounded" />
            <div className="h-20 w-full bg-surface-hover/60 rounded-lg" />

            {/* Swatches Skeleton */}
            <div className="space-y-2 pt-4">
              <div className="h-4 w-28 bg-surface-hover rounded" />
              <div className="flex gap-2">
                {[1, 2, 3].map((i) => (
                  <div key={i} className="w-8 h-8 rounded-full bg-surface" />
                ))}
              </div>
            </div>

            {/* Actions Skeleton */}
            <div className="flex gap-4 pt-4">
              <div className="h-12 w-32 bg-surface rounded-lg" />
              <div className="h-12 flex-1 bg-surface rounded-lg" />
            </div>
          </div>
        </div>
      </Container>
    </div>
  );
}

async function ProductDetailContent({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const product = getProductByIdOrSlug(slug);

  if (!product) {
    notFound();
  }

  const relatedProducts = getRelatedProducts(product.id, product.category, 4);

  return (
    <ProductDetailClient
      product={product}
      relatedProducts={relatedProducts}
    />
  );
}

export default function ProductDetailPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  return (
    <Suspense fallback={<ProductDetailSkeleton />}>
      <ProductDetailContent params={params} />
    </Suspense>
  );
}

