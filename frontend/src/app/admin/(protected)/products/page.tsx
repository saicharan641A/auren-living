import type { Metadata } from "next";
import { AdminProductsListClient } from "./AdminProductsListClient";

export const metadata: Metadata = {
  title: "Products",
};

export default function AdminProductsPage() {
  return <AdminProductsListClient />;
}
