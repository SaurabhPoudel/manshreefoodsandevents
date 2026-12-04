import "server-only";
import { cacheLife, cacheTag } from "next/cache";
import { and, asc, eq } from "drizzle-orm";
import { db, hasDatabase, schema as s } from "@/db";
import { parseSettings, type SiteSettings } from "@/lib/settings-schema";
import { seedCategories, seedItems, seedZones, seedTestimonials, seedFaqs } from "@/db/seed-data";
import type { Category, Dish, Faq, Testimonial, Zone } from "@/lib/types";

export const TAGS = {
  settings: "settings",
  menu: "menu",
  zones: "zones",
  content: "content",
} as const;

export function tenantSlug() {
  return process.env.TENANT_SLUG ?? "manshree";
}

let warned = false;
function fallback<T>(err: unknown, value: T): T {
  if (!warned) {
    warned = true;
    console.warn("[data] Database unavailable, serving starter content:", err instanceof Error ? err.message : err);
  }
  return value;
}

export async function getTenantId(): Promise<string | null> {
  "use cache";
  cacheLife("days");
  cacheTag("tenant");
  if (!hasDatabase()) return null;
  try {
    const [t] = await db().select({ id: s.tenants.id }).from(s.tenants).where(eq(s.tenants.slug, tenantSlug()));
    return t?.id ?? null;
  } catch (err) {
    return fallback(err, null);
  }
}

export async function getSettings(): Promise<SiteSettings> {
  "use cache";
  cacheLife("hours");
  cacheTag(TAGS.settings);
  const tenantId = await getTenantId();
  if (!tenantId) return parseSettings({});
  try {
    const [row] = await db().select().from(s.settings).where(eq(s.settings.tenantId, tenantId));
    return parseSettings(row?.data);
  } catch (err) {
    return fallback(err, parseSettings({}));
  }
}

function seedMenu(): { categories: Category[]; items: Dish[] } {
  const categories = seedCategories.map((c) => ({
    id: c.slug,
    slug: c.slug,
    name: c.name,
    nameNe: c.nameNe ?? null,
    description: c.description,
  }));
  const items = seedItems.map((it) => ({
    id: it.slug,
    slug: it.slug,
    categoryId: it.category,
    name: it.name,
    nameNe: it.nameNe ?? null,
    description: it.description,
    price: it.price,
    unit: it.unit,
    variants: it.variants ?? [],
    imageUrl: it.image ?? null,
    isVeg: it.isVeg ?? false,
    spiceLevel: it.spiceLevel ?? 0,
    tags: it.tags ?? [],
    isBestseller: it.isBestseller ?? false,
    isAvailable: it.isAvailable ?? true,
    isFestival: it.isFestival ?? false,
  }));
  return { categories, items };
}

/** The public menu: active categories and every dish in them, in display order. */
export async function getMenu(): Promise<{ categories: Category[]; items: Dish[] }> {
  "use cache";
  cacheLife("hours");
  cacheTag(TAGS.menu);
  const tenantId = await getTenantId();
  if (!tenantId) return seedMenu();
  try {
    const categories = await db()
      .select({
        id: s.categories.id,
        slug: s.categories.slug,
        name: s.categories.name,
        nameNe: s.categories.nameNe,
        description: s.categories.description,
      })
      .from(s.categories)
      .where(and(eq(s.categories.tenantId, tenantId), eq(s.categories.active, true)))
      .orderBy(asc(s.categories.sort), asc(s.categories.name));
    const rows = await db()
      .select()
      .from(s.menuItems)
      .where(eq(s.menuItems.tenantId, tenantId))
      .orderBy(asc(s.menuItems.sort), asc(s.menuItems.name));
    const active = new Set(categories.map((c) => c.id));
    const items: Dish[] = rows
      .filter((r) => !r.categoryId || active.has(r.categoryId))
      .map((r) => ({
        id: r.id,
        slug: r.slug,
        categoryId: r.categoryId,
        name: r.name,
        nameNe: r.nameNe,
        description: r.description,
        price: r.price,
        unit: r.unit,
        variants: r.variants ?? [],
        imageUrl: r.imageUrl,
        isVeg: r.isVeg,
        spiceLevel: r.spiceLevel,
        tags: r.tags ?? [],
        isBestseller: r.isBestseller,
        isAvailable: r.isAvailable,
        isFestival: r.isFestival,
      }));
    return { categories, items };
  } catch (err) {
    return fallback(err, seedMenu());
  }
}

export async function getDish(slug: string): Promise<{ dish: Dish; category: Category | null } | null> {
  const menu = await getMenu();
  const dish = menu.items.find((d) => d.slug === slug);
  if (!dish) return null;
  return { dish, category: menu.categories.find((c) => c.id === dish.categoryId) ?? null };
}

export async function getZones(): Promise<Zone[]> {
  "use cache";
  cacheLife("hours");
  cacheTag(TAGS.zones);
  const tenantId = await getTenantId();
  const seed = seedZones.map((z, i) => ({ id: `zone-${i}`, ...z }));
  if (!tenantId) return seed;
  try {
    return await db()
      .select({ id: s.deliveryZones.id, name: s.deliveryZones.name, fee: s.deliveryZones.fee, minOrder: s.deliveryZones.minOrder })
      .from(s.deliveryZones)
      .where(and(eq(s.deliveryZones.tenantId, tenantId), eq(s.deliveryZones.active, true)))
      .orderBy(asc(s.deliveryZones.sort), asc(s.deliveryZones.name));
  } catch (err) {
    return fallback(err, seed);
  }
}

export async function getTestimonials(): Promise<Testimonial[]> {
  "use cache";
  cacheLife("hours");
  cacheTag(TAGS.content);
  const tenantId = await getTenantId();
  const seed = seedTestimonials.map((t, i) => ({ id: `t-${i}`, ...t }));
  if (!tenantId) return seed;
  try {
    return await db()
      .select({ id: s.testimonials.id, name: s.testimonials.name, text: s.testimonials.text, rating: s.testimonials.rating, source: s.testimonials.source })
      .from(s.testimonials)
      .where(and(eq(s.testimonials.tenantId, tenantId), eq(s.testimonials.active, true)))
      .orderBy(asc(s.testimonials.sort));
  } catch (err) {
    return fallback(err, seed);
  }
}

export async function getFaqs(): Promise<Faq[]> {
  "use cache";
  cacheLife("hours");
  cacheTag(TAGS.content);
  const tenantId = await getTenantId();
  const seed = seedFaqs.map((f, i) => ({ id: `f-${i}`, ...f }));
  if (!tenantId) return seed;
  try {
    return await db()
      .select({ id: s.faqs.id, question: s.faqs.question, answer: s.faqs.answer })
      .from(s.faqs)
      .where(and(eq(s.faqs.tenantId, tenantId), eq(s.faqs.active, true)))
      .orderBy(asc(s.faqs.sort));
  } catch (err) {
    return fallback(err, seed);
  }
}
