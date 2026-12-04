import {
  pgTable,
  uuid,
  text,
  integer,
  boolean,
  timestamp,
  jsonb,
  primaryKey,
  uniqueIndex,
  index,
  customType,
} from "drizzle-orm/pg-core";
import { sql } from "drizzle-orm";
import type { SiteSettings } from "@/lib/settings-schema";

const bytea = customType<{ data: Buffer; driverData: Buffer }>({
  dataType() {
    return "bytea";
  },
});

const id = () => uuid("id").primaryKey().default(sql`gen_random_uuid()`);
const tenantId = () => uuid("tenant_id").notNull().references(() => tenants.id, { onDelete: "cascade" });
const createdAt = () => timestamp("created_at", { withTimezone: true }).notNull().defaultNow();
const updatedAt = () => timestamp("updated_at", { withTimezone: true }).notNull().defaultNow();

/** One row per business. Every other table belongs to a tenant, so the same code serves many clients. */
export const tenants = pgTable("tenants", {
  id: id(),
  slug: text("slug").notNull().unique(),
  name: text("name").notNull(),
  domain: text("domain"),
  createdAt: createdAt(),
});

export const settings = pgTable("settings", {
  tenantId: uuid("tenant_id")
    .primaryKey()
    .references(() => tenants.id, { onDelete: "cascade" }),
  data: jsonb("data").$type<SiteSettings>().notNull(),
  updatedAt: updatedAt(),
});

export const categories = pgTable(
  "categories",
  {
    id: id(),
    tenantId: tenantId(),
    slug: text("slug").notNull(),
    name: text("name").notNull(),
    nameNe: text("name_ne"),
    description: text("description"),
    sort: integer("sort").notNull().default(0),
    active: boolean("active").notNull().default(true),
    createdAt: createdAt(),
  },
  (t) => [uniqueIndex("categories_tenant_slug").on(t.tenantId, t.slug)],
);

export type Variant = { name: string; price: number };

export const menuItems = pgTable(
  "menu_items",
  {
    id: id(),
    tenantId: tenantId(),
    categoryId: uuid("category_id").references(() => categories.id, { onDelete: "set null" }),
    slug: text("slug").notNull(),
    name: text("name").notNull(),
    nameNe: text("name_ne"),
    description: text("description").notNull().default(""),
    /** Price in whole Nepali rupees for the base unit. */
    price: integer("price").notNull(),
    unit: text("unit").notNull().default("plate"),
    variants: jsonb("variants").$type<Variant[]>().notNull().default([]),
    imageUrl: text("image_url"),
    isVeg: boolean("is_veg").notNull().default(false),
    spiceLevel: integer("spice_level").notNull().default(0),
    tags: text("tags").array().notNull().default(sql`'{}'::text[]`),
    isBestseller: boolean("is_bestseller").notNull().default(false),
    isAvailable: boolean("is_available").notNull().default(true),
    isFestival: boolean("is_festival").notNull().default(false),
    sort: integer("sort").notNull().default(0),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [uniqueIndex("menu_items_tenant_slug").on(t.tenantId, t.slug), index("menu_items_category").on(t.categoryId)],
);

export const deliveryZones = pgTable("delivery_zones", {
  id: id(),
  tenantId: tenantId(),
  name: text("name").notNull(),
  fee: integer("fee").notNull().default(0),
  minOrder: integer("min_order").notNull().default(0),
  active: boolean("active").notNull().default(true),
  sort: integer("sort").notNull().default(0),
});

export const orders = pgTable(
  "orders",
  {
    id: id(),
    tenantId: tenantId(),
    /** Short human number shown to customers and staff, e.g. MS-1042. */
    number: text("number").notNull(),
    /** Unguessable token for the public order-tracking link. */
    trackingToken: text("tracking_token").notNull().unique(),
    customerName: text("customer_name").notNull(),
    phone: text("phone").notNull(),
    email: text("email"),
    fulfilment: text("fulfilment", { enum: ["delivery", "pickup"] }).notNull(),
    address: text("address"),
    zoneId: uuid("zone_id"),
    zoneName: text("zone_name"),
    scheduledFor: timestamp("scheduled_for", { withTimezone: true }),
    notes: text("notes"),
    subtotal: integer("subtotal").notNull(),
    deliveryFee: integer("delivery_fee").notNull().default(0),
    discount: integer("discount").notNull().default(0),
    total: integer("total").notNull(),
    paymentMethod: text("payment_method", { enum: ["cod", "khalti", "esewa"] }).notNull(),
    paymentStatus: text("payment_status", { enum: ["pending", "paid", "failed", "refunded"] })
      .notNull()
      .default("pending"),
    paymentRef: text("payment_ref"),
    status: text("status", {
      enum: ["new", "confirmed", "preparing", "out_for_delivery", "ready", "delivered", "cancelled"],
    })
      .notNull()
      .default("new"),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [uniqueIndex("orders_tenant_number").on(t.tenantId, t.number), index("orders_tenant_created").on(t.tenantId, t.createdAt)],
);

export const orderItems = pgTable("order_items", {
  id: id(),
  orderId: uuid("order_id")
    .notNull()
    .references(() => orders.id, { onDelete: "cascade" }),
  menuItemId: uuid("menu_item_id"),
  name: text("name").notNull(),
  variant: text("variant"),
  unitPrice: integer("unit_price").notNull(),
  quantity: integer("quantity").notNull(),
  lineTotal: integer("line_total").notNull(),
});

export const testimonials = pgTable("testimonials", {
  id: id(),
  tenantId: tenantId(),
  name: text("name").notNull(),
  text: text("text").notNull(),
  rating: integer("rating").notNull().default(5),
  source: text("source"),
  active: boolean("active").notNull().default(true),
  sort: integer("sort").notNull().default(0),
});

export const faqs = pgTable("faqs", {
  id: id(),
  tenantId: tenantId(),
  question: text("question").notNull(),
  answer: text("answer").notNull(),
  active: boolean("active").notNull().default(true),
  sort: integer("sort").notNull().default(0),
});

export const adminUsers = pgTable(
  "admin_users",
  {
    id: id(),
    tenantId: tenantId(),
    email: text("email").notNull(),
    name: text("name").notNull(),
    passwordHash: text("password_hash").notNull(),
    role: text("role", { enum: ["owner", "manager", "kitchen"] }).notNull().default("manager"),
    createdAt: createdAt(),
  },
  (t) => [uniqueIndex("admin_users_tenant_email").on(t.tenantId, t.email)],
);

/** Uploaded images live in the database so they survive redeploys on any host. */
export const media = pgTable("media", {
  id: id(),
  tenantId: tenantId(),
  mime: text("mime").notNull(),
  bytes: bytea("bytes").notNull(),
  size: integer("size").notNull(),
  createdAt: createdAt(),
});

export const counters = pgTable(
  "counters",
  {
    tenantId: tenantId(),
    name: text("name").notNull(),
    value: integer("value").notNull().default(1000),
  },
  (t) => [primaryKey({ columns: [t.tenantId, t.name] })],
);
