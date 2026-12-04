"use server";

import { and, eq } from "drizzle-orm";
import { after } from "next/server";
import { refresh } from "next/cache";
import { db, schema as s } from "@/db";
import { getEventByToken } from "@/lib/events";
import { sendTelegram, telegramConfigured } from "@/lib/notify";
import { npr, siteUrl } from "@/lib/format";
import { clientIp, hit } from "@/lib/security/rate-limit";

/** The customer accepts the quote from their private link. */
export async function acceptQuote(token: string): Promise<{ ok: boolean; error?: string }> {
  if (!hit(`accept:${await clientIp()}`, 10, 10 * 60_000).ok) return { ok: false, error: "Please wait a few minutes and try again." };
  const found = await getEventByToken(token);
  if (!found) return { ok: false, error: "Quote not found." };
  const e = found.event;
  if (e.status !== "quoted") return { ok: e.status === "accepted" || e.status === "confirmed", error: "This quote can't be accepted any more. Please contact us." };
  if (e.quoteValidUntil && e.quoteValidUntil.getTime() < Date.now()) return { ok: false, error: "This quote has expired. Please ask us for a fresh one." };
  const [r] = await db()
    .update(s.events)
    .set({ status: "accepted", acceptedAt: new Date(), updatedAt: new Date() })
    .where(and(eq(s.events.id, e.id), eq(s.events.status, "quoted")));
  if (r.affectedRows > 0 && telegramConfigured()) {
    after(() =>
      sendTelegram(`👍 ${e.customerName} accepted quote ${e.number} (${npr(e.total)}). Advance due: ${npr(e.depositDue)}.\n${siteUrl(`/admin/events/${e.id}`)}`).catch(() => {}),
    );
  }
  refresh();
  return { ok: true };
}
