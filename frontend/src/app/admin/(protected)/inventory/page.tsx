import type { Metadata } from "next";
import { AdminInventoryClient } from "./AdminInventoryClient";

export const metadata: Metadata = {
  title: "Inventory",
};

export default function AdminInventoryPage() {
  return <AdminInventoryClient />;
}
