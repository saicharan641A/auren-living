import type { Metadata } from "next";
import { AdminProductDetailClient } from "./AdminProductDetailClient";

export const metadata: Metadata = {
  title: "Product Detail",
};

export default async function AdminProductDetailPage({
  params,
}: {
  params: Promise<{ productId: string }>;
}) {
  const { productId } = await params;
  return <AdminProductDetailClient productId={decodeURIComponent(productId)} />;
}
