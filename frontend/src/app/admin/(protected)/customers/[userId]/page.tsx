import type { Metadata } from "next";
import { AdminCustomerDetailClient } from "./AdminCustomerDetailClient";

export const metadata: Metadata = {
  title: "Customer Detail",
};

export default async function AdminCustomerDetailPage({
  params,
}: {
  params: Promise<{ userId: string }>;
}) {
  const { userId } = await params;
  return <AdminCustomerDetailClient userId={decodeURIComponent(userId)} />;
}
