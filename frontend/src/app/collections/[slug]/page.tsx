import { redirect } from "next/navigation";
import { Suspense } from "react";

async function CategoryRedirect({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<React.ReactNode> {
  const { slug } = await params;
  const normalized = slug.trim().toLowerCase();
  if (!normalized || normalized === "all") {
    redirect("/products");
  }
  redirect(`/products?category=${encodeURIComponent(normalized)}`);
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
