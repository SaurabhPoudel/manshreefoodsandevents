import type { Metadata } from "next";
import { Suspense } from "react";
import { and, eq } from "drizzle-orm";
import { connection } from "next/server";
import { db, schema as s } from "@/db";
import { readUnsubscribeToken } from "@/lib/unsubscribe";
import { getSettings } from "@/lib/data";
import { unsubscribe } from "./actions";

export const metadata: Metadata = { title: "Unsubscribe", robots: { index: false } };

async function Unsubscribe({ searchParams }: { searchParams: Promise<{ t?: string; done?: string }> }) {
  await connection();
  const { t = "", done } = await searchParams;
  const [who, settings] = await Promise.all([readUnsubscribeToken(t), getSettings()]);
  const [customer] = who
    ? await db()
        .select({ name: s.customers.name, optedIn: s.customers.marketingOptIn })
        .from(s.customers)
        .where(and(eq(s.customers.id, who.customerId), eq(s.customers.tenantId, who.tenantId)))
    : [];

  if (!customer) {
    return <p className="text-ink-700">This unsubscribe link is not valid. Please contact us and we will remove you by hand.</p>;
  }
  if (done || !customer.optedIn) {
    return (
      <p className="text-ink-700">
        You are unsubscribed, {customer.name}. {settings.brand.name} will not send you offers. Order updates still reach you.
      </p>
    );
  }
  return (
    <form action={unsubscribe}>
      <input type="hidden" name="t" value={t} />
      <p className="text-ink-700">
        Stop receiving offers and festival specials from {settings.brand.name}, {customer.name}?
      </p>
      <button className="btn-primary mt-6">Unsubscribe</button>
    </form>
  );
}

export default function Page(props: PageProps<"/unsubscribe">) {
  return (
    <section className="container-x max-w-xl py-20 text-center">
      <h1 className="h-display text-4xl">Unsubscribe</h1>
      <div className="card mt-8 p-8">
        <Suspense fallback={<p className="text-ink-500">Loading…</p>}>
          <Unsubscribe searchParams={props.searchParams as Promise<{ t?: string; done?: string }>} />
        </Suspense>
      </div>
    </section>
  );
}
