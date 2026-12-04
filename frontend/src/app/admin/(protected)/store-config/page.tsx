import type { Metadata } from "next";
import { AdminStoreConfigClient } from "./AdminStoreConfigClient";

export const metadata: Metadata = {
  title: "Store Configuration",
};

export default function AdminStoreConfigPage() {
  return <AdminStoreConfigClient />;
}
