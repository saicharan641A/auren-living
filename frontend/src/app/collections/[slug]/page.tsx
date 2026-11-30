import { redirect } from "next/navigation";
import { Suspense } from "react";

export function generateStaticParams() {
  return [
    { slug: "all" },
    { slug: "living" },
    { slug: "dining" },
    { slug: "bedroom" },
    { slug: "lighting" },
    { slug: "objects" },
  ];
}

async function CategoryRedirect({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<React.ReactNode> {
  const { slug } = await params;
  const capitalized = slug.charAt(0).toUpperCase() + slug.slice(1);
  redirect(`/products?category=${capitalized}`);
  return null;
}

export default function CategorySlugPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  return (
    <Suspense fallback={null}>
      <CategoryRedirect params={params} />
    </Suspense>
  );
}

