import type { Metadata } from "next";
import { Suspense } from "react";
import { connection } from "next/server";
import { getSettings, getZones } from "@/lib/data";
import { paymentAvailability } from "@/lib/checkout";
import { CheckoutForm } from "./checkout-form";

export const metadata: Metadata = {
  title: "Checkout",
  robots: { index: false },
};

async function Checkout() {
  await connection(); // payment keys are read at request time
  const [settings, zones, payments] = await Promise.all([getSettings(), getZones(), paymentAvailability()]);
  return <CheckoutForm ordering={settings.ordering} zones={zones} payments={payments} phone={settings.contact.phones[0]} />;
}

export default function CheckoutPage() {
  return (
    <div className="container-x py-12" data-hide-wa>
      <h1 className="h-display text-4xl sm:text-5xl">Checkout</h1>
      <Suspense fallback={<div className="mt-10 h-96 animate-pulse rounded-3xl bg-cream-200/60" />}>
        <Checkout />
      </Suspense>
    </div>
  );
}
