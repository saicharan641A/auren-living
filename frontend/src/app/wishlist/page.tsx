import React from "react";
import type { Metadata } from "next";
import { WishlistClient } from "./WishlistClient";

export const metadata: Metadata = {
  title: "Private Wishlist",
  description:
    "View and manage your saved AUREN LIVING architectural furnishings and objects.",
};

export default function WishlistPage() {
  return <WishlistClient />;
}
