import React from "react";
import type { Metadata } from "next";
import { AccountClient } from "./AccountClient";

export const metadata: Metadata = {
  title: "My Account",
  description:
    "View your AUREN LIVING profile, Private Wishlist, and synchronized Sanctuary Bag.",
};

export default function CustomerAccountPage() {
  return <AccountClient />;
}
