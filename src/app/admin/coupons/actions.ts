"use server";

import { randomUUID } from "node:crypto";
import { and, eq } from "drizzle-orm";
import { redirect } from "next/navigation";
import { refresh } from "next/cache";
import { db, schema as s } from "@/db";
import { MANAGERS, requireAdmin } from "@/lib/auth";
import { CODE_PATTERN, normalizeCode } from "@/lib/coupon-math";
import { dayFromInput } from "@/lib/finance";

export type CouponState = { ok?: boolean; error?: string; message?: string; nonce?: string } | undefined;

const DAY = 86_400_000;
const text = (f: FormData, k: string, max = 255) => String(f.get(k) ?? "").trim().slice(0, max);
/** Blank means "no limit"; otherwise a whole number of at least `min`. */
const optInt = (f: FormData, k: string, min = 0): number | null | "bad" => {
  const raw = text(f, k, 20).replace(/,/g, "");
  if (!raw) return null;
  const n = Number(raw);
  return Number.isInteger(n) && n >= min && n <= 100_000_000 ? n : "bad";
};

export async function saveCoupon(_: CouponState, form: FormData): Promise<CouponState> {
  const user = await requireAdmin(MANAGERS);
  const id = text(form, "id", 36) || null;
  const code = normalizeCode(text(form, "code", 40));
  if (!CODE_PATTERN.test(code)) return { error: "Codes are 3 to 32 letters or numbers (dashes allowed), like DASHAIN15." };
  const kind = text(form, "kind", 16);
  if (kind !== "percent" && kind !== "flat" && kind !== "free_delivery") return { error: "Choose the type of offer." };
  const value = kind === "free_delivery" ? 0 : optInt(form, "value", 1);
  if (value === null || value === "bad") return { error: kind === "percent" ? "Enter the percentage off (1 to 100)." : "Enter the amount off." };
  if (kind === "percent" && value > 100) return { error: "A percentage can't be more than 100." };
  const minOrder = optInt(form, "minOrder");
  const maxDiscount = kind === "percent" ? optInt(form, "maxDiscount", 1) : null;
  const usageLimit = optInt(form, "usageLimit", 1);
  const perCustomerLimit = optInt(form, "perCustomerLimit", 1);
  if ([minOrder, maxDiscount, usageLimit, perCustomerLimit].includes("bad")) return { error: "Limits must be whole numbers, or left blank." };
  const startsRaw = text(form, "startsAt", 10);
  const endsRaw = text(form, "endsAt", 10);
  const startsAt = startsRaw ? dayFromInput(startsRaw) : null;
  const endDay = endsRaw ? dayFromInput(endsRaw) : null;
  if ((startsRaw && !startsAt) || (endsRaw && !endDay)) return { error: "Check the dates." };
  const endsAt = endDay ? new Date(endDay.getTime() + DAY - 1) : null; // valid to the end of that day
  if (startsAt && endsAt && endsAt < startsAt) return { error: "The end date is before the start date." };
  const channel = text(form, "channel", 16);
  if (channel !== "all" && channel !== "online" && channel !== "counter") return { error: "Choose where the code works." };

  const values = {
    code,
    description: text(form, "description") || null,
    kind,
    value,
    minOrder: (minOrder as number | null) ?? 0,
    maxDiscount: maxDiscount as number | null,
    startsAt,
    endsAt,
    usageLimit: usageLimit as number | null,
    perCustomerLimit: perCustomerLimit as number | null,
    firstOrderOnly: form.get("firstOrderOnly") === "on",
    channel,
    isPublic: form.get("isPublic") === "on",
    active: form.get("active") === "on",
    updatedAt: new Date(),
  } as const;

  const [clash] = await db()
    .select({ id: s.coupons.id })
    .from(s.coupons)
    .where(and(eq(s.coupons.tenantId, user.tenantId), eq(s.coupons.code, code)));
  if (clash && clash.id !== id) return { error: `There is already a code ${code}.` };

  if (id) {
    const [old] = await db()
      .select({ code: s.coupons.code, usedCount: s.coupons.usedCount })
      .from(s.coupons)
      .where(and(eq(s.coupons.tenantId, user.tenantId), eq(s.coupons.id, id)));
    if (!old) return { error: "Code not found." };
    if (old.code !== code && old.usedCount > 0) return { error: "This code has been used, so it can't be renamed. Make a new code instead." };
    await db().update(s.coupons).set(values).where(and(eq(s.coupons.tenantId, user.tenantId), eq(s.coupons.id, id)));
    refresh();
    redirect("/admin/coupons?saved=1");
  }
  await db().insert(s.coupons).values({ id: randomUUID(), tenantId: user.tenantId, ...values });
  refresh();
  return { ok: true, message: `${code} is ready to use.`, nonce: randomUUID() };
}

export async function setCouponActive(id: string, active: boolean) {
  const user = await requireAdmin(MANAGERS);
  await db()
    .update(s.coupons)
    .set({ active, updatedAt: new Date() })
    .where(and(eq(s.coupons.tenantId, user.tenantId), eq(s.coupons.id, id)));
  refresh();
}

/** Deletes a code nobody has used. Used codes stay (switched off) so old orders still explain their discount. */
export async function deleteCoupon(id: string) {
  const user = await requireAdmin(MANAGERS);
  const [c] = await db()
    .select({ usedCount: s.coupons.usedCount })
    .from(s.coupons)
    .where(and(eq(s.coupons.tenantId, user.tenantId), eq(s.coupons.id, id)));
  if (!c) return;
  if (c.usedCount > 0) {
    await db().update(s.coupons).set({ active: false, updatedAt: new Date() }).where(eq(s.coupons.id, id));
  } else {
    await db().delete(s.coupons).where(and(eq(s.coupons.tenantId, user.tenantId), eq(s.coupons.id, id)));
  }
  refresh();
}
