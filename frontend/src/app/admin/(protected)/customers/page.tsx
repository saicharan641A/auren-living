import type { Metadata } from "next";
import { AdminCustomersListClient } from "./AdminCustomersListClient";

export const metadata: Metadata = {
  title: "Customers",
};

export default function AdminCustomersPage() {
  return <AdminCustomersListClient />;
}
