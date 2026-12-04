import type { Metadata } from "next";
import { AdminLoginClient } from "./AdminLoginClient";

export const metadata: Metadata = {
  title: "Admin Portal Sign In",
  description: "Authorized administrator sign-in for AUREN LIVING.",
  robots: {
    index: false,
    follow: false,
  },
};

export default function AdminLoginPage() {
  return <AdminLoginClient />;
}
