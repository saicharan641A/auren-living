import type { Metadata } from "next";
import { AdminProductInventoryDetailClient } from "./AdminProductInventoryDetailClient";

export const metadata: Metadata = {
  title: "Product Inventory History",
};

export default async function AdminProductInventoryDetailPage({
  params,
}: {
  params: Promise<{ productId: string }>;
}) {
  const { productId } = await params;
  return (
    <AdminProductInventoryDetailClient
      productId={decodeURIComponent(productId)}
    />
  );
}
