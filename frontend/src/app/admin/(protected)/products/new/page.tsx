import type { Metadata } from "next";
import { AdminNewProductClient } from "./AdminNewProductClient";

export const metadata: Metadata = {
  title: "Add New Product",
};

export default function AdminNewProductPage() {
  return <AdminNewProductClient />;
}
