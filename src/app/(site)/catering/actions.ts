"use server";

import { randomUUID } from "node:crypto";
import { after } from "next/server";
import { z } from "zod";
import { db, schema as s } from "@/db";
import { getSettings, getTenantId } from "@/lib/data";
import { dayFromInput } from "@/lib/finance";
import { newToken, nextEventNumber } from "@/lib/orders";
import { upsertCustomer } from "@/lib/customers";
import { sendTelegram, telegramConfigured } from "@/lib/notify";
import { formatDateTime, siteUrl } from "@/lib/format";
import { REGION } from "@/lib/region";
import { clientIp, hit } from "@/lib/security/rate-limit";

const schema = z.object({
  name: z.string().trim().min(2, "Please enter your name").max(80),
  phone: z
    .string()
    .trim()
    .transform((v) => v.replace(/[\s-]/g, "").replace(new RegExp(`^\\+?${REGION.phoneCountryCode}`), ""))
    .pipe(z.string().regex(new RegExp(REGION.phonePattern), REGION.phoneHint)),
  email: z.union([z.literal(""), z.email("Enter a valid email")]).optional(),
  eventType: z.string().trim().min(1, "Choose the type of event").max(64),
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Choose the date"),
  time: z.string().trim().max(40).optional(),
  guests: z.coerce.number().int().min(1, "How many guests?").max(100_000),
  venue: z.string().trim().max(300).optional(),
  budget: z.union([z.literal(""), z.coerce.number().int().min(0).max(100_000_000)]).optional(),
  interests: z.array(z.string().max(120)).max(40).optional(),
  message: z.string().trim().max(2000).optional(),
  /** Hidden field real people leave empty. */
  website: z.string().max(0).optional(),
});

export type CateringRequest = z.input<typeof schema>;
export type CateringResult = { ok: true; token: string } | { ok: false; error: string; fieldErrors?: Record<string, string> };

export async function requestCatering(raw: CateringRequest): Promise<CateringResult> {
  const ip = await clientIp();
  if (!hit(`event:${ip}`, 5, 30 * 60_000).ok) return { ok: false, error: "Too many requests from your connection. Please call or WhatsApp us." };
  const parsed = schema.safeParse(raw);
  if (!parsed.success) {
    const fieldErrors: Record<string, string> = {};
    for (const i of parsed.error.issues) fieldErrors[String(i.path[0] ?? "form")] ??= i.message;
    return { ok: false, error: "Please check the highlighted fields.", fieldErrors };
  }
  const v = parsed.data;
  const tenantId = await getTenantId();
  if (!tenantId) return { ok: false, error: "Online requests aren't switched on yet. Please call or WhatsApp us." };
  const { catering } = await getSettings();
  if (v.guests < catering.minGuests) {
    return { ok: false, error: `We cater for ${catering.minGuests} guests or more. For smaller groups, order from the menu.`, fieldErrors: { guests: `At least ${catering.minGuests}` } };
  }
  const day = dayFromInput(v.date);
  const now = Date.now();
  if (!day || day.getTime() < now - 86_400_000 || day.getTime() > now + 2 * 365 * 86_400_000) {
    return { ok: false, error: "Please choose a date from today onwards.", fieldErrors: { date: "Choose a future date" } };
  }

  const number = await nextEventNumber(tenantId);
  const token = newToken();
  await db().transaction(async (tx) => {
    const customerId = await upsertCustomer(tx, tenantId, { phone: v.phone, name: v.name, email: v.email || null, address: null, marketingOptIn: false });
    await tx.insert(s.events).values({
      id: randomUUID(),
      tenantId,
      number,
      token,
      customerName: v.name,
      phone: v.phone,
      email: v.email || null,
      eventType: v.eventType,
      eventDate: day,
      eventTime: v.time || null,
      guests: v.guests,
      venue: v.venue || null,
      budget: typeof v.budget === "number" ? v.budget : null,
      interests: v.interests?.length ? v.interests : null,
      message: v.message || null,
      customerId,
    });
  });
  if (telegramConfigured()) {
    after(() =>
      sendTelegram(
        [
          `🎉 New catering request ${number}`,
          `${v.name} · ${v.phone}`,
          `${v.eventType} · ${v.guests} guests · ${formatDateTime(day).split(",")[0]}${v.time ? ` ${v.time}` : ""}`,
          v.venue ? `Venue: ${v.venue}` : "",
          v.interests?.length ? `Interested in: ${v.interests.join(", ")}` : "",
          v.message ? `Note: ${v.message}` : "",
          siteUrl("/admin/events"),
        ]
          .filter(Boolean)
          .join("\n"),
      ).catch((e) => console.error("[event notify]", e)),
    );
  }
  return { ok: true, token };
}
