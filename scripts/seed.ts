import { drizzle } from "drizzle-orm/mysql2";
import { and, eq } from "drizzle-orm";
import mysql from "mysql2/promise";
import bcrypt from "bcryptjs";
import * as s from "../src/db/schema";
import { seedCategories, seedItems, seedZones, seedTestimonials, seedFaqs } from "../src/db/seed-data";
import { settingsSchema } from "../src/lib/settings-schema";

/**
 * Creates a tenant with starter content. Safe to run more than once: it only
 * fills in what is missing and never overwrites edits made in the admin.
 *   TENANT_SLUG=manshree TENANT_NAME="Manshree Foods & Events" npm run db:seed
 */
async function main() {
  const url = process.env.DATABASE_URL;
  if (!url) throw new Error("DATABASE_URL is not set");
  const client = await mysql.createConnection({ uri: url, timezone: "Z", charset: "utf8mb4" });
  const db = drizzle(client, { schema: s, mode: "default" });

  const slug = process.env.TENANT_SLUG ?? "manshree";
  const name = process.env.TENANT_NAME ?? "Manshree Foods & Events";

  let [tenant] = await db.select().from(s.tenants).where(eq(s.tenants.slug, slug));
  if (!tenant) {
    await db.insert(s.tenants).values({ slug, name, domain: process.env.TENANT_DOMAIN ?? "manshreefoodsandevents.com" });
    [tenant] = await db.select().from(s.tenants).where(eq(s.tenants.slug, slug));
    console.log(`Created tenant ${slug}`);
  }
  const tenantId = tenant.id;

  await db
    .insert(s.settings)
    .values({ tenantId, data: settingsSchema.parse({}) })
    .onDuplicateKeyUpdate({ set: { tenantId } }); // no-op when settings already exist

  // One-time copy update: replace retired default wording, but only where the owner has not edited it.
  const [current] = await db.select().from(s.settings).where(eq(s.settings.tenantId, tenantId));
  if (current) {
    const data = settingsSchema.parse(current.data);
    const fresh = settingsSchema.parse({});
    const retired = {
      heroEyebrow: "Pokhara's Newari cloud kitchen",
      description:
        "Authentic Newari and Nepali home-style food from a Pokhara cloud kitchen. Daily meals, festival specials, pre-orders, doorstep delivery and catering for parties and events.",
    };
    let changed = false;
    if (data.home.heroEyebrow === retired.heroEyebrow) {
      data.home.heroEyebrow = fresh.home.heroEyebrow;
      changed = true;
    }
    if (data.brand.description === retired.description) {
      data.brand.description = fresh.brand.description;
      changed = true;
    }
    const keywords = data.seo.keywords.filter((k) => k.toLowerCase() !== "cloud kitchen pokhara");
    if (keywords.length !== data.seo.keywords.length) {
      data.seo.keywords = keywords;
      changed = true;
    }
    if (changed) {
      await db.update(s.settings).set({ data, updatedAt: new Date() }).where(eq(s.settings.tenantId, tenantId));
      console.log("Updated retired default wording in settings");
    }
  }

  const existingCats = await db.select().from(s.categories).where(eq(s.categories.tenantId, tenantId));
  if (existingCats.length === 0) {
    await db.insert(s.categories).values(seedCategories.map((c, i) => ({ ...c, tenantId, sort: i })));
    const cats = await db.select().from(s.categories).where(eq(s.categories.tenantId, tenantId));
    const bySlug = new Map(cats.map((c) => [c.slug, c.id]));
    await db.insert(s.menuItems).values(
      seedItems.map((it, i) => ({
        tenantId,
        categoryId: bySlug.get(it.category) ?? null,
        slug: it.slug,
        name: it.name,
        nameNe: it.nameNe,
        description: it.description,
        price: it.price,
        unit: it.unit,
        variants: it.variants ?? [],
        isVeg: it.isVeg ?? false,
        spiceLevel: it.spiceLevel ?? 0,
        tags: it.tags ?? [],
        isBestseller: it.isBestseller ?? false,
        isAvailable: it.isAvailable ?? true,
        isFestival: it.isFestival ?? false,
        sort: i,
      })),
    );
    console.log(`Seeded ${cats.length} categories and ${seedItems.length} dishes`);
  }

  const zones = await db.select().from(s.deliveryZones).where(eq(s.deliveryZones.tenantId, tenantId));
  if (zones.length === 0) {
    await db.insert(s.deliveryZones).values(seedZones.map((z, i) => ({ ...z, tenantId, sort: i })));
  }
  const t = await db.select().from(s.testimonials).where(eq(s.testimonials.tenantId, tenantId));
  if (t.length === 0) {
    await db.insert(s.testimonials).values(seedTestimonials.map((x, i) => ({ ...x, tenantId, sort: i })));
  }
  const f = await db.select().from(s.faqs).where(eq(s.faqs.tenantId, tenantId));
  if (f.length === 0) {
    await db.insert(s.faqs).values(seedFaqs.map((x, i) => ({ ...x, tenantId, sort: i })));
  }

  const email = process.env.SEED_ADMIN_EMAIL?.toLowerCase();
  const password = process.env.SEED_ADMIN_PASSWORD;
  if (email && password) {
    const [existing] = await db
      .select()
      .from(s.adminUsers)
      .where(and(eq(s.adminUsers.tenantId, tenantId), eq(s.adminUsers.email, email)));
    if (!existing) {
      await db.insert(s.adminUsers).values({
        tenantId,
        email,
        name: "Owner",
        role: "owner",
        passwordHash: await bcrypt.hash(password, 12),
      });
      console.log(`Created owner account ${email}`);
    }
  }

  await client.end();
  console.log("Seed complete.");
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
