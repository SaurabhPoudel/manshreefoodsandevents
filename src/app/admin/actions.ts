"use server";

import { randomUUID } from "node:crypto";
import bcrypt from "bcryptjs";
import { and, eq, ne } from "drizzle-orm";
import { redirect } from "next/navigation";
import { refresh, updateTag } from "next/cache";
import { z } from "zod";
import { db, schema as s } from "@/db";
import { createSession, destroySession, requireAdmin, COUNTER, MANAGERS } from "@/lib/auth";
import { getTenantId, TAGS } from "@/lib/data";
import { parseSettings, settingsSchema } from "@/lib/settings-schema";
import { slugify } from "@/lib/format";
import type { OrderStatus } from "@/lib/orders";
import { notifyStaff, sendTelegram, telegramConfigured } from "@/lib/notify";
import { countOrderForCustomer } from "@/lib/customers";
import { releaseCoupon } from "@/lib/coupons";
import { adjustPoints, refundSpentPoints } from "@/lib/loyalty";
import { assignBillNumber, toSummary } from "@/lib/orders";
import { after } from "next/server";
import { clientIp, hit, reset } from "@/lib/security/rate-limit";
import { sniffImage } from "@/lib/security/image";
import { safeUrl } from "@/lib/security/url";

export type FormState = { ok?: boolean; error?: string; message?: string } | undefined;

const str = (f: FormData, k: string) => String(f.get(k) ?? "").trim();
const num = (f: FormData, k: string, d = 0) => {
  const v = Number(String(f.get(k) ?? "").replace(/,/g, ""));
  return Number.isFinite(v) ? Math.round(v) : d;
};
const bool = (f: FormData, k: string) => f.get(k) === "on" || f.get(k) === "true";

// ---------- Session ----------

export async function login(_: FormState, form: FormData): Promise<FormState> {
  const email = str(form, "email").toLowerCase().slice(0, 200);
  const password = str(form, "password").slice(0, 200);
  // Brute-force protection: 5 tries per account per IP, 30 per IP across accounts, 20 per account from anywhere, per 15 minutes.
  const ip = await clientIp();
  const window = 15 * 60_000;
  const limits = [hit(`login:${ip}:${email}`, 5, window), hit(`login-ip:${ip}`, 30, window), hit(`login-acct:${email}`, 20, window)];
  const blocked = limits.find((l) => !l.ok);
  if (blocked) return { error: `Too many sign-in attempts. Please wait ${Math.ceil(blocked.retryAfterSec / 60)} minutes and try again.` };
  const tenantId = await getTenantId();
  if (!tenantId) return { error: "The database is not connected yet." };
  const [user] = await db()
    .select()
    .from(s.adminUsers)
    .where(and(eq(s.adminUsers.tenantId, tenantId), eq(s.adminUsers.email, email)));
  // Compare even when the user is missing so timing does not reveal which emails exist.
  const ok = await bcrypt.compare(password, user?.passwordHash ?? "$2b$12$invalidinvalidinvalidinvalidinvalidinvalidinvalidinv");
  if (!user || !ok) {
    console.warn(`[auth] failed admin sign-in for ${email || "(blank)"} from ${ip}`);
    return { error: "Wrong email or password." };
  }
  reset(`login:${ip}:${email}`);
  await createSession(user);
  redirect(user.role === "kitchen" ? "/admin/kitchen" : user.role === "cashier" ? "/admin/pos" : "/admin");
}

export async function logout() {
  await destroySession();
  redirect("/admin/login");
}

// ---------- Orders ----------

const statuses = ["new", "confirmed", "preparing", "ready", "out_for_delivery", "delivered", "cancelled"] as const;

export async function setOrderStatus(orderId: string, status: OrderStatus) {
  const user = await requireAdmin();
  // Cancelling always goes through cancelOrder so a reason is recorded.
  if (!statuses.includes(status) || status === "cancelled") return;
  await db()
    .update(s.orders)
    .set({ status, updatedAt: new Date() })
    .where(and(eq(s.orders.id, orderId), eq(s.orders.tenantId, user.tenantId)));
  refresh();
}

/** Cancels an order with a required reason; the customer sees it on their tracking page. */
export async function cancelOrder(orderId: string, reason: string): Promise<FormState> {
  const user = await requireAdmin();
  const why = reason.trim().slice(0, 255);
  if (why.length < 3) return { error: "Please give a reason for cancelling." };
  const [order] = await db()
    .select()
    .from(s.orders)
    .where(and(eq(s.orders.id, orderId), eq(s.orders.tenantId, user.tenantId)));
  if (!order) return { error: "Order not found." };
  if (order.status === "cancelled") return { ok: true, message: "Already cancelled." };
  if (order.status === "delivered") return { error: "Delivered orders cannot be cancelled." };
  const [result] = await db()
    .update(s.orders)
    .set({ status: "cancelled", cancelReason: why, cancelledAt: new Date(), cancelledBy: user.name, updatedAt: new Date() })
    .where(and(eq(s.orders.id, orderId), ne(s.orders.status, "cancelled")));
  if (result.affectedRows > 0 && (order.paymentMethod === "cod" || order.paymentStatus === "paid")) {
    await countOrderForCustomer(db(), order, -1);
  }
  if (result.affectedRows > 0) {
    await releaseCoupon(user.tenantId, order.couponCode);
    await refundSpentPoints(db(), order);
  }
  const items = await db().select().from(s.orderItems).where(eq(s.orderItems.orderId, orderId));
  after(() => notifyStaff("cancelled", { ...toSummary(order, items), cancelReason: why, cancelledBy: user.name }));
  refresh();
  return { ok: true, message: "Order cancelled." };
}

export async function setOrderPaid(orderId: string) {
  const user = await requireAdmin(COUNTER);
  const [result] = await db()
    .update(s.orders)
    .set({ paymentStatus: "paid", paidAt: new Date(), updatedAt: new Date() })
    .where(and(eq(s.orders.id, orderId), eq(s.orders.tenantId, user.tenantId), ne(s.orders.paymentStatus, "paid")));
  if (result.affectedRows > 0) {
    await assignBillNumber(user.tenantId, orderId);
    // Cash-on-delivery orders were counted when placed; anything else counts once it is paid.
    const [order] = await db().select().from(s.orders).where(eq(s.orders.id, orderId));
    if (order && order.paymentMethod !== "cod") await countOrderForCustomer(db(), order, 1);
  }
  refresh();
}

// ---------- Media ----------

const MAX_IMAGE = 4 * 1024 * 1024;

async function saveUpload(tenantId: string, file: File | null): Promise<string | null> {
  if (!file || file.size === 0) return null;
  if (file.size > MAX_IMAGE) throw new Error("Images must be under 4 MB.");
  const bytes = Buffer.from(await file.arrayBuffer());
  // Trust the file's contents, not the name or type the browser claims.
  const mime = sniffImage(bytes);
  if (!mime) throw new Error("Please upload a JPG, PNG, WebP or AVIF image.");
  const id = randomUUID();
  await db().insert(s.media).values({ id, tenantId, mime, bytes, size: bytes.length });
  return `/media/${id}`;
}

// ---------- Menu ----------

export async function saveDish(_: FormState, form: FormData): Promise<FormState> {
  const user = await requireAdmin(MANAGERS);
  const id = str(form, "id");
  const name = str(form, "name");
  if (name.length < 2) return { error: "Please enter a dish name." };
  const price = num(form, "price", -1);
  if (price < 0) return { error: "Please enter a valid price." };

  let variants: { name: string; price: number }[] = [];
  const names = form.getAll("variantName").map(String);
  const prices = form.getAll("variantPrice").map((p) => Number(p));
  variants = names
    .map((n, i) => ({ name: n.trim(), price: Math.round(prices[i] ?? 0) }))
    .filter((v) => v.name && Number.isFinite(v.price) && v.price > 0);

  let imageUrl: string | null = safeUrl(str(form, "imageUrl")) || null;
  try {
    const uploaded = await saveUpload(user.tenantId, form.get("image") as File | null);
    if (uploaded) imageUrl = uploaded;
  } catch (e) {
    return { error: (e as Error).message };
  }
  if (bool(form, "removeImage")) imageUrl = null;

  const values = {
    name,
    nameNe: str(form, "nameNe") || null,
    slug: slugify(str(form, "slug") || name),
    categoryId: str(form, "categoryId") || null,
    description: str(form, "description"),
    price,
    unit: str(form, "unit") || "plate",
    variants,
    imageUrl,
    isVeg: bool(form, "isVeg"),
    spiceLevel: Math.min(3, Math.max(0, num(form, "spiceLevel"))),
    tags: str(form, "tags")
      .split(",")
      .map((t) => t.trim().toLowerCase())
      .filter(Boolean),
    isBestseller: bool(form, "isBestseller"),
    isAvailable: bool(form, "isAvailable"),
    isFestival: bool(form, "isFestival"),
    sort: num(form, "sort"),
    updatedAt: new Date(),
  };

  const clash = await db()
    .select({ id: s.menuItems.id })
    .from(s.menuItems)
    .where(and(eq(s.menuItems.tenantId, user.tenantId), eq(s.menuItems.slug, values.slug), id ? ne(s.menuItems.id, id) : undefined));
  if (clash.length) return { error: "Another dish already uses that web address. Change the name or slug." };

  if (id) {
    await db()
      .update(s.menuItems)
      .set(values)
      .where(and(eq(s.menuItems.id, id), eq(s.menuItems.tenantId, user.tenantId)));
  } else {
    await db().insert(s.menuItems).values({ ...values, tenantId: user.tenantId });
  }
  updateTag(TAGS.menu);
  redirect("/admin/menu?saved=1");
}

export async function toggleDish(id: string, field: "isAvailable" | "isBestseller") {
  if (field !== "isAvailable" && field !== "isBestseller") return;
  // Kitchen staff may mark dishes sold out; only managers change what is promoted.
  const user = await requireAdmin(field === "isBestseller" ? MANAGERS : undefined);
  const [row] = await db()
    .select()
    .from(s.menuItems)
    .where(and(eq(s.menuItems.id, id), eq(s.menuItems.tenantId, user.tenantId)));
  if (!row) return;
  await db()
    .update(s.menuItems)
    .set({ [field]: !row[field], updatedAt: new Date() })
    .where(and(eq(s.menuItems.id, id), eq(s.menuItems.tenantId, user.tenantId)));
  updateTag(TAGS.menu);
}

export async function deleteDish(id: string) {
  const user = await requireAdmin(MANAGERS);
  await db()
    .delete(s.menuItems)
    .where(and(eq(s.menuItems.id, id), eq(s.menuItems.tenantId, user.tenantId)));
  updateTag(TAGS.menu);
  redirect("/admin/menu");
}

// ---------- Categories ----------

export async function saveCategory(form: FormData) {
  const user = await requireAdmin(MANAGERS);
  const id = str(form, "id");
  const name = str(form, "name");
  if (!name) return;
  const values = {
    name,
    nameNe: str(form, "nameNe") || null,
    slug: slugify(str(form, "slug") || name),
    description: str(form, "description") || null,
    sort: num(form, "sort"),
    active: bool(form, "active"),
  };
  if (id)
    await db()
      .update(s.categories)
      .set(values)
      .where(and(eq(s.categories.id, id), eq(s.categories.tenantId, user.tenantId)));
  else await db().insert(s.categories).values({ ...values, tenantId: user.tenantId });
  updateTag(TAGS.menu);
}

export async function deleteCategory(id: string) {
  const user = await requireAdmin(MANAGERS);
  await db()
    .delete(s.categories)
    .where(and(eq(s.categories.id, id), eq(s.categories.tenantId, user.tenantId)));
  updateTag(TAGS.menu);
}

// ---------- Delivery zones ----------

export async function saveZone(form: FormData) {
  const user = await requireAdmin(MANAGERS);
  const id = str(form, "id");
  const values = { name: str(form, "name"), fee: num(form, "fee"), minOrder: num(form, "minOrder"), sort: num(form, "sort"), active: bool(form, "active") };
  if (!values.name) return;
  if (id)
    await db()
      .update(s.deliveryZones)
      .set(values)
      .where(and(eq(s.deliveryZones.id, id), eq(s.deliveryZones.tenantId, user.tenantId)));
  else await db().insert(s.deliveryZones).values({ ...values, tenantId: user.tenantId });
  updateTag(TAGS.zones);
}

export async function deleteZone(id: string) {
  const user = await requireAdmin(MANAGERS);
  await db()
    .delete(s.deliveryZones)
    .where(and(eq(s.deliveryZones.id, id), eq(s.deliveryZones.tenantId, user.tenantId)));
  updateTag(TAGS.zones);
}

// ---------- Content ----------

export async function saveTestimonial(form: FormData) {
  const user = await requireAdmin(MANAGERS);
  const id = str(form, "id");
  const values = {
    name: str(form, "name"),
    text: str(form, "text"),
    rating: Math.min(5, Math.max(1, num(form, "rating", 5))),
    source: str(form, "source") || null,
    sort: num(form, "sort"),
    active: bool(form, "active"),
  };
  if (!values.name || !values.text) return;
  if (id)
    await db()
      .update(s.testimonials)
      .set(values)
      .where(and(eq(s.testimonials.id, id), eq(s.testimonials.tenantId, user.tenantId)));
  else await db().insert(s.testimonials).values({ ...values, tenantId: user.tenantId });
  updateTag(TAGS.content);
}

export async function deleteTestimonial(id: string) {
  const user = await requireAdmin(MANAGERS);
  await db()
    .delete(s.testimonials)
    .where(and(eq(s.testimonials.id, id), eq(s.testimonials.tenantId, user.tenantId)));
  updateTag(TAGS.content);
}

export async function saveFaq(form: FormData) {
  const user = await requireAdmin(MANAGERS);
  const id = str(form, "id");
  const values = { question: str(form, "question"), answer: str(form, "answer"), sort: num(form, "sort"), active: bool(form, "active") };
  if (!values.question || !values.answer) return;
  if (id)
    await db()
      .update(s.faqs)
      .set(values)
      .where(and(eq(s.faqs.id, id), eq(s.faqs.tenantId, user.tenantId)));
  else await db().insert(s.faqs).values({ ...values, tenantId: user.tenantId });
  updateTag(TAGS.content);
}

export async function deleteFaq(id: string) {
  const user = await requireAdmin(MANAGERS);
  await db()
    .delete(s.faqs)
    .where(and(eq(s.faqs.id, id), eq(s.faqs.tenantId, user.tenantId)));
  updateTag(TAGS.content);
}

// ---------- Settings ----------

const lines = (v: string) =>
  v
    .split("\n")
    .map((l) => l.trim())
    .filter(Boolean);

export async function saveSettings(_: FormState, form: FormData): Promise<FormState> {
  const user = await requireAdmin(MANAGERS);
  const [row] = await db().select().from(s.settings).where(eq(s.settings.tenantId, user.tenantId));
  const current = parseSettings(row?.data);

  let logoUrl = safeUrl(str(form, "brand.logoUrl"));
  let heroImage = safeUrl(str(form, "home.heroImage"));
  const qrCodes: { label: string; imageUrl: string }[] = [];
  try {
    logoUrl = (await saveUpload(user.tenantId, form.get("logoFile") as File | null)) ?? logoUrl;
    heroImage = (await saveUpload(user.tenantId, form.get("heroFile") as File | null)) ?? heroImage;
    for (const i of [0, 1, 2]) {
      if (bool(form, `pos.qr.${i}.remove`)) continue;
      const uploaded = await saveUpload(user.tenantId, form.get(`qrFile${i}`) as File | null);
      const imageUrl = uploaded ?? safeUrl(str(form, `pos.qr.${i}.url`));
      if (imageUrl) qrCodes.push({ label: str(form, `pos.qr.${i}.label`).slice(0, 40) || "Scan to pay", imageUrl });
    }
  } catch (e) {
    return { error: (e as Error).message };
  }

  const hours = lines(str(form, "hours"))
    .map((l) => {
      const m = l.match(/^(.+?)\s*[:,]\s*(\d{1,2}:\d{2})\s*(?:-|to)\s*(\d{1,2}:\d{2})$/i);
      return m ? { days: m[1].trim(), open: m[2].padStart(5, "0"), close: m[3].padStart(5, "0") } : null;
    })
    .filter((h): h is { days: string; open: string; close: string } => h !== null);

  const stats = lines(str(form, "home.stats"))
    .map((l) => {
      const [value, ...rest] = l.split("|");
      return { value: value.trim(), label: rest.join("|").trim() };
    })
    .filter((x) => x.value && x.label);

  const next = {
    ...current,
    brand: {
      ...current.brand,
      name: str(form, "brand.name") || current.brand.name,
      shortName: str(form, "brand.shortName") || current.brand.shortName,
      tagline: str(form, "brand.tagline"),
      taglineNe: str(form, "brand.taglineNe"),
      description: str(form, "brand.description"),
      logoUrl,
    },
    contact: {
      ...current.contact,
      phones: str(form, "contact.phones")
        .split(/[,\n]/)
        .map((p) => p.trim())
        .filter(Boolean),
      whatsapp: str(form, "contact.whatsapp").replace(/\D/g, ""),
      email: str(form, "contact.email"),
      address: str(form, "contact.address"),
      city: str(form, "contact.city"),
      mapUrl: safeUrl(str(form, "contact.mapUrl")),
      latitude: Number(str(form, "contact.latitude")) || current.contact.latitude,
      longitude: Number(str(form, "contact.longitude")) || current.contact.longitude,
    },
    hours: hours.length ? hours : current.hours,
    social: { tiktok: safeUrl(str(form, "social.tiktok")), instagram: safeUrl(str(form, "social.instagram")), facebook: safeUrl(str(form, "social.facebook")) },
    ordering: {
      ...current.ordering,
      acceptingOrders: bool(form, "ordering.acceptingOrders"),
      minOrder: num(form, "ordering.minOrder"),
      sameDayCutoff: str(form, "ordering.sameDayCutoff") || current.ordering.sameDayCutoff,
      leadTimeMinutes: num(form, "ordering.leadTimeMinutes", current.ordering.leadTimeMinutes),
      maxDaysAhead: num(form, "ordering.maxDaysAhead", current.ordering.maxDaysAhead),
      slotStart: str(form, "ordering.slotStart") || current.ordering.slotStart,
      slotEnd: str(form, "ordering.slotEnd") || current.ordering.slotEnd,
      slotMinutes: num(form, "ordering.slotMinutes", current.ordering.slotMinutes),
      pickupEnabled: bool(form, "ordering.pickupEnabled"),
      codEnabled: bool(form, "ordering.codEnabled"),
      khaltiEnabled: bool(form, "ordering.khaltiEnabled"),
      esewaEnabled: bool(form, "ordering.esewaEnabled"),
      notice: str(form, "ordering.notice"),
      cancelReasons: (() => {
        const list = String(form.get("ordering.cancelReasons") ?? "")
          .split("\n")
          .map((r) => r.trim().slice(0, 120))
          .filter(Boolean)
          .slice(0, 12);
        return list.length ? list : current.ordering.cancelReasons;
      })(),
    },
    billing: {
      legalName: str(form, "billing.legalName").slice(0, 120),
      pan: str(form, "billing.pan").replace(/[^\w-]/g, "").slice(0, 20),
      vatRegistered: bool(form, "billing.vatRegistered"),
      vatRate: Math.min(50, Math.max(0, Number(str(form, "billing.vatRate")) || 0)),
      billPrefix: str(form, "billing.billPrefix").replace(/[^\w-]/g, "").slice(0, 12),
      receiptFooter: str(form, "billing.receiptFooter").slice(0, 200),
    },
    catering: {
      eventTypes: (() => {
        const list = String(form.get("catering.eventTypes") ?? "")
          .split("\n")
          .map((c) => c.trim().slice(0, 60))
          .filter(Boolean)
          .slice(0, 20);
        return list.length ? [...new Set(list)] : current.catering.eventTypes;
      })(),
      minGuests: Math.max(1, Math.round(Number(str(form, "catering.minGuests")) || current.catering.minGuests)),
      depositPercent: Math.min(100, Math.max(0, Math.round(Number(str(form, "catering.depositPercent")) || 0))),
      quoteValidDays: Math.min(90, Math.max(1, Math.round(Number(str(form, "catering.quoteValidDays")) || current.catering.quoteValidDays))),
      paymentNote: str(form, "catering.paymentNote").slice(0, 400),
    },
    loyalty: {
      enabled: bool(form, "loyalty.enabled"),
      pointsPer100: Math.min(100, Math.max(0, Number(str(form, "loyalty.pointsPer100")) || 0)),
      pointValue: Math.min(100, Math.max(0.01, Number(str(form, "loyalty.pointValue")) || current.loyalty.pointValue)),
      minRedeem: Math.max(0, Math.round(Number(str(form, "loyalty.minRedeem")) || 0)),
      maxRedeemPercent: Math.min(100, Math.max(1, Math.round(Number(str(form, "loyalty.maxRedeemPercent")) || current.loyalty.maxRedeemPercent))),
    },
    finance: {
      expenseCategories: (() => {
        const list = String(form.get("finance.expenseCategories") ?? "")
          .split("\n")
          .map((c) => c.trim().slice(0, 64))
          .filter(Boolean)
          .slice(0, 40);
        return list.length ? [...new Set(list)] : current.finance.expenseCategories;
      })(),
    },
    pos: {
      enabled: bool(form, "pos.enabled"),
      dineInEnabled: bool(form, "pos.dineInEnabled"),
      tables: str(form, "pos.tables")
        .split(/[,\n]/)
        .map((t) => t.trim().slice(0, 32))
        .filter(Boolean)
        .slice(0, 60),
      qrCodes,
    },
    home: {
      ...current.home,
      heroEyebrow: str(form, "home.heroEyebrow"),
      heroTitle: str(form, "home.heroTitle") || current.home.heroTitle,
      heroSubtitle: str(form, "home.heroSubtitle"),
      heroImage,
      stats: stats.length ? stats : current.home.stats,
      story: str(form, "home.story"),
    },
    seo: {
      title: str(form, "seo.title") || current.seo.title,
      description: str(form, "seo.description") || current.seo.description,
      keywords: str(form, "seo.keywords")
        .split(",")
        .map((k) => k.trim())
        .filter(Boolean),
    },
  };
  const parsed = settingsSchema.safeParse(next);
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? "Some settings are invalid." };
  await db()
    .insert(s.settings)
    .values({ tenantId: user.tenantId, data: parsed.data })
    .onDuplicateKeyUpdate({ set: { data: parsed.data, updatedAt: new Date() } });
  updateTag(TAGS.settings);
  return { ok: true, message: "Settings saved. The website is updated." };
}

// ---------- Team ----------

const memberSchema = z.object({
  name: z.string().trim().min(2),
  email: z.email().transform((e) => e.toLowerCase()),
  password: z.string().min(10, "Password must be at least 10 characters").max(200),
  role: z.enum(["owner", "manager", "cashier", "kitchen"]),
});

export async function addMember(_: FormState, form: FormData): Promise<FormState> {
  const user = await requireAdmin(["owner"]);
  const parsed = memberSchema.safeParse(Object.fromEntries(form));
  if (!parsed.success) return { error: parsed.error.issues[0]?.message };
  const { name, email, password, role } = parsed.data;
  try {
    await db()
      .insert(s.adminUsers)
      .values({ tenantId: user.tenantId, name, email, role, passwordHash: await bcrypt.hash(password, 12) });
  } catch {
    return { error: "That email already has an account." };
  }
  return { ok: true, message: `${name} can now sign in.` };
}

export async function removeMember(id: string) {
  const user = await requireAdmin(["owner"]);
  if (id === user.id) return;
  await db()
    .delete(s.adminUsers)
    .where(and(eq(s.adminUsers.id, id), eq(s.adminUsers.tenantId, user.tenantId)));
  refresh();
}

export async function changePassword(_: FormState, form: FormData): Promise<FormState> {
  const user = await requireAdmin();
  if (!hit(`pw:${user.id}`, 5, 15 * 60_000).ok) return { error: "Too many attempts. Please wait 15 minutes." };
  const current = str(form, "current").slice(0, 200);
  const next = str(form, "next").slice(0, 200);
  if (next.length < 10) return { error: "New password must be at least 10 characters." };
  const [row] = await db()
    .select()
    .from(s.adminUsers)
    .where(and(eq(s.adminUsers.id, user.id), eq(s.adminUsers.tenantId, user.tenantId)));
  if (!row || !(await bcrypt.compare(current, row.passwordHash))) return { error: "Current password is wrong." };
  const passwordHash = await bcrypt.hash(next, 12);
  await db().update(s.adminUsers).set({ passwordHash }).where(eq(s.adminUsers.id, user.id));
  // Every other device signed in as this user is now signed out; keep this one signed in.
  await createSession({ ...row, passwordHash });
  return { ok: true, message: "Password changed. Other devices have been signed out." };
}

// ---------- Alerts ----------

export async function sendTestAlert(): Promise<FormState> {
  await requireAdmin(MANAGERS);
  if (!telegramConfigured()) {
    return { error: "Telegram is not set up yet. Add TELEGRAM_BOT_TOKEN and TELEGRAM_CHAT_ID in Hostinger, then restart the app." };
  }
  try {
    await sendTelegram("🔔 Test alert from your website. New orders will show up here.");
    return { ok: true, message: "Sent. Check the kitchen Telegram group." };
  } catch (err) {
    const msg = err instanceof Error ? err.message : "";
    return { error: msg.startsWith("Telegram said") ? msg : "Could not reach Telegram from the server. Check the bot token and try again." };
  }
}

// ---------- Customers ----------

export async function saveCustomerNotes(customerId: string, form: FormData): Promise<void> {
  const user = await requireAdmin(MANAGERS);
  await db()
    .update(s.customers)
    .set({ notes: str(form, "notes").slice(0, 2000) || null, updatedAt: new Date() })
    .where(and(eq(s.customers.id, customerId), eq(s.customers.tenantId, user.tenantId)));
  refresh();
}

/** Manager adds or removes points by hand (e.g. a goodwill gesture), with a reason kept in the history. */
export async function adjustCustomerPoints(customerId: string, form: FormData): Promise<void> {
  const user = await requireAdmin(MANAGERS);
  const points = Math.round(Number(str(form, "points")));
  const note = str(form, "note").slice(0, 180);
  if (!Number.isFinite(points) || points === 0 || Math.abs(points) > 1_000_000 || note.length < 2) return;
  const [c] = await db()
    .select({ id: s.customers.id })
    .from(s.customers)
    .where(and(eq(s.customers.id, customerId), eq(s.customers.tenantId, user.tenantId)));
  if (!c) return;
  await adjustPoints(user.tenantId, c.id, points, note, user.name);
  refresh();
}

/** Staff can only withdraw consent; customers give it themselves at checkout. */
export async function unsubscribeCustomer(customerId: string): Promise<void> {
  const user = await requireAdmin(MANAGERS);
  await db()
    .update(s.customers)
    .set({ marketingOptIn: false, optOutAt: new Date(), updatedAt: new Date() })
    .where(and(eq(s.customers.id, customerId), eq(s.customers.tenantId, user.tenantId)));
  refresh();
}
