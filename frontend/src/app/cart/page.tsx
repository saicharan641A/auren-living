import type { Metadata } from "next";
import { CartClient } from "./CartClient";

export const metadata: Metadata = {
  title: "Shopping Bag",
  description:
    "Review your curated architectural furnishings, finish selections, and white-glove delivery estimate.",
};

export default function CartPage() {
  return <CartClient />;
}
