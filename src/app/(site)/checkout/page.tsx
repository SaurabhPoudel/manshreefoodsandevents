import type { Metadata } from "next";
import { Suspense } from "react";
import { connection } from "next/server";
import { getSettings, getTenantId, getZones } from "@/lib/data";
import { publicCoupons } from "@/lib/coupons";
import { couponLabel } from "@/lib/coupon-math";
import { npr } from "@/lib/format";
import { paymentAvailability } from "@/lib/checkout";
import { CheckoutForm } from "./checkout-form";

export const metadata: Metadata = {
  title: "Checkout",
  robots: { index: false },
};

async function Checkout() {
  await connection(); // payment keys are read at request time
  const tenantId = await getTenantId();
  const [settings, zones, payments, coupons] = await Promise.all([
    getSettings(),
    getZones(),
    paymentAvailability(),
    tenantId ? publicCoupons(tenantId).catch(() => []) : [],
  ]);
  const offers = coupons.map((c) => ({ code: c.code, label: couponLabel(c, npr), description: c.description }));
  return <CheckoutForm ordering={settings.ordering} zones={zones} payments={payments} phone={settings.contact.phones[0]} offers={offers} />;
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
