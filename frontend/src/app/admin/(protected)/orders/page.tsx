import type { Metadata } from "next";
import { AdminOrdersListClient } from "./AdminOrdersListClient";

export const metadata: Metadata = {
  title: "Orders",
};

export default function AdminOrdersPage() {
  return <AdminOrdersListClient />;
}
