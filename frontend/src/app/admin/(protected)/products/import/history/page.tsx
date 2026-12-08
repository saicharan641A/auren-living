import type { Metadata } from "next";
import { AdminProductImportHistoryClient } from "./AdminProductImportHistoryClient";

export const metadata: Metadata = {
  title: "Product Import History",
};

export default function AdminProductImportHistoryPage() {
  return <AdminProductImportHistoryClient />;
}
