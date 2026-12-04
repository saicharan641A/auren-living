import React from "react";
import type { Metadata } from "next";
import { OrdersHistoryClient } from "./OrdersHistoryClient";

export const metadata: Metadata = {
  title: "My Orders",
  description:
    "View your AUREN LIVING order history, payment status, and delivery tracking.",
};

export default function CustomerOrdersPage() {
  return <OrdersHistoryClient />;
}
