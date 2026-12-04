"use server";

import { and, eq } from "drizzle-orm";
import { redirect } from "next/navigation";
import { db, schema as s } from "@/db";
import { readUnsubscribeToken } from "@/lib/unsubscribe";

export async function unsubscribe(form: FormData) {
  const t = String(form.get("t") ?? "");
  const who = await readUnsubscribeToken(t);
  if (!who) redirect(`/unsubscribe?t=${encodeURIComponent(t)}`);
  await db()
    .update(s.customers)
    .set({ marketingOptIn: false, optOutAt: new Date(), updatedAt: new Date() })
    .where(and(eq(s.customers.id, who.customerId), eq(s.customers.tenantId, who.tenantId)));
  redirect(`/unsubscribe?t=${encodeURIComponent(t)}&done=1`);
}
