"use server";

import { randomUUID } from "node:crypto";
import { and, eq, inArray } from "drizzle-orm";
import { refresh } from "next/cache";
import { db, schema as s } from "@/db";
import { MANAGERS, requireAdmin } from "@/lib/auth";
import { getSettings } from "@/lib/data";
import { dayFromInput } from "@/lib/finance";
import { getEvent, paidTotal } from "@/lib/events";
import { depositFor, EVENT_PAYMENT_METHODS, quoteTotals, type EventStatus, type QuoteLine } from "@/lib/event-math";

export type EventFormState = { ok?: boolean; error?: string; message?: string } | undefined;

const DAY = 86_400_000;
const text = (f: FormData, k: string, max = 255) => String(f.get(k) ?? "").trim().slice(0, max);
const num = (v: unknown) => {
  const n = Number(String(v ?? "").replace(/,/g, ""));
  return Number.isFinite(n) ? n : NaN;
};

async function load(id: string) {
  const user = await requireAdmin(MANAGERS);
  const found = await getEvent(user.tenantId, id);
  return { user, found };
}

/** Saves the quote (and event details); with intent=send it is also marked as sent to the customer. */
export async function saveQuote(id: string, _: EventFormState, form: FormData): Promise<EventFormState> {
  const { user, found } = await load(id);
  if (!found) return { error: "Event not found." };
  const names = form.getAll("line.name").map(String);
  const qtys = form.getAll("line.qty");
  const units = form.getAll("line.unit").map(String);
  const prices = form.getAll("line.price");
  const lines: QuoteLine[] = [];
  for (let i = 0; i < Math.min(names.length, 60); i++) {
    const name = names[i].trim().slice(0, 160);
    if (!name) continue;
    const qty = num(qtys[i]);
    const price = num(prices[i]);
    if (!(qty > 0) || !(price >= 0) || qty > 1_000_000 || price > 100_000_000) return { error: `Check the quantity and rate for "${name}".` };
    lines.push({ name, qty: Math.round(qty * 100) / 100, unit: (units[i] ?? "").trim().slice(0, 24), price: Math.round(price) });
  }
  const discount = Math.max(0, Math.round(num(text(form, "discount", 20)) || 0));
  const totals = quoteTotals(lines, discount);
  const { catering } = await getSettings();
  const depositRaw = text(form, "depositDue", 20);
  const depositDue = depositRaw === "" ? depositFor(totals.total, catering.depositPercent) : Math.round(num(depositRaw));
  if (!(depositDue >= 0) || depositDue > totals.total) return { error: "The advance can't be more than the total." };
  const day = dayFromInput(text(form, "eventDate", 10));
  const guests = Math.round(num(text(form, "guests", 10)));
  if (!day || !(guests > 0)) return { error: "Check the event date and number of guests." };
  const validDays = Math.min(90, Math.max(1, Math.round(num(text(form, "validDays", 3)) || catering.quoteValidDays)));
  const send = form.get("intent") === "send";
  if (send && !lines.length) return { error: "Add at least one line before sending the quote." };

  const e = found.event;
  const resend = send && (e.status === "new" || e.status === "quoted" || e.status === "lost");
  await db()
    .update(s.events)
    .set({
      quoteLines: lines,
      discount: totals.discount,
      total: totals.total,
      depositDue,
      quoteNotes: text(form, "quoteNotes", 3000) || null,
      internalNotes: text(form, "internalNotes", 3000) || null,
      eventDate: day,
      eventTime: text(form, "eventTime", 40) || null,
      guests,
      venue: text(form, "venue", 300) || null,
      ...(resend ? { status: "quoted" as const, quotedAt: new Date(), quoteValidUntil: new Date(Date.now() + validDays * DAY) } : {}),
      updatedAt: new Date(),
    })
    .where(and(eq(s.events.tenantId, user.tenantId), eq(s.events.id, id)));
  refresh();
  if (send && !resend) return { ok: true, message: "Saved. The customer already accepted, so the quote page now shows these changes." };
  return { ok: true, message: resend ? "Quote saved and ready to send. Share the link with the customer." : "Saved." };
}

export async function recordEventPayment(id: string, _: EventFormState, form: FormData): Promise<EventFormState> {
  const { user, found } = await load(id);
  if (!found) return { error: "Event not found." };
  const kind = text(form, "kind", 16);
  if (kind !== "deposit" && kind !== "balance" && kind !== "refund") return { error: "Choose what the payment is for." };
  const method = text(form, "method", 16);
  if (!(method in EVENT_PAYMENT_METHODS)) return { error: "Choose how it was paid." };
  const amount = Math.round(num(text(form, "amount", 20)));
  if (!(amount > 0) || amount > 100_000_000) return { error: "Enter the amount." };
  const paidAt = dayFromInput(text(form, "paidAt", 10)) ?? new Date();
  await db()
    .insert(s.eventPayments)
    .values({
      id: randomUUID(),
      tenantId: user.tenantId,
      eventId: id,
      kind,
      amount: kind === "refund" ? -amount : amount,
      method: method as keyof typeof EVENT_PAYMENT_METHODS,
      reference: text(form, "reference", 64) || null,
      paidAt: paidAt.getTime() > Date.now() ? new Date() : paidAt,
      note: text(form, "note") || null,
      createdBy: user.name,
    });
  // An advance that covers the deposit confirms the booking.
  const e = found.event;
  const paid = paidTotal(found.payments) + (kind === "refund" ? -amount : amount);
  if ((e.status === "new" || e.status === "quoted" || e.status === "accepted") && e.depositDue > 0 && paid >= e.depositDue) {
    await db()
      .update(s.events)
      .set({ status: "confirmed", acceptedAt: e.acceptedAt ?? new Date(), updatedAt: new Date() })
      .where(eq(s.events.id, id));
  }
  refresh();
  return { ok: true, message: "Payment recorded." };
}

export async function deleteEventPayment(eventId: string, paymentId: string) {
  const user = await requireAdmin(MANAGERS);
  await db()
    .delete(s.eventPayments)
    .where(and(eq(s.eventPayments.tenantId, user.tenantId), eq(s.eventPayments.eventId, eventId), eq(s.eventPayments.id, paymentId)));
  refresh();
}

const MANUAL: EventStatus[] = ["new", "quoted", "accepted", "confirmed", "completed", "cancelled", "lost"];

export async function setEventStatus(id: string, status: string) {
  const user = await requireAdmin(MANAGERS);
  if (!MANUAL.includes(status as EventStatus)) return;
  await db()
    .update(s.events)
    .set({ status: status as EventStatus, updatedAt: new Date() })
    .where(and(eq(s.events.tenantId, user.tenantId), eq(s.events.id, id), inArray(s.events.status, MANUAL)));
  refresh();
}

