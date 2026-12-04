import type { Metadata } from "next";
import { AdminOrderDetailClient } from "./AdminOrderDetailClient";

export const metadata: Metadata = {
  title: "Order Detail",
};

export default async function AdminOrderDetailPage({
  params,
}: {
  params: Promise<{ orderReference: string }>;
}) {
  const { orderReference } = await params;
  return <AdminOrderDetailClient orderReference={decodeURIComponent(orderReference)} />;
}
