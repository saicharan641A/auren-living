import type { Metadata } from "next";
import { AdminProductEditClient } from "./AdminProductEditClient";

export const metadata: Metadata = {
  title: "Edit Product",
};

export default async function AdminProductEditPage({
  params,
}: {
  params: Promise<{ productId: string }>;
}) {
  const { productId } = await params;
  return <AdminProductEditClient productId={decodeURIComponent(productId)} />;
}
