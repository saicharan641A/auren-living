import type { Metadata } from "next";
import { AdminProductImportClient } from "./AdminProductImportClient";

export const metadata: Metadata = {
  title: "Import Products",
};

export default function AdminProductImportPage() {
  return <AdminProductImportClient />;
}
