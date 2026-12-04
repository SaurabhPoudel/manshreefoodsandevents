import {
  mysqlTable,
  varchar,
  text,
  int,
  boolean,
  datetime,
  primaryKey,
  uniqueIndex,
  index,
  customType,
} from "drizzle-orm/mysql-core";
import { sql } from "drizzle-orm";
import { randomUUID } from "node:crypto";
import type { SiteSettings } from "@/lib/settings-schema";

/**
 * MySQL / MariaDB schema (Hostinger's databases are MariaDB).
 * JSON is stored as LONGTEXT and parsed here, because MariaDB's JSON type is an alias
 * for LONGTEXT and drivers return it as a string.
 */
const jsonText = <T>(name: string) =>
  customType<{ data: T; driverData: string }>({
    dataType: () => "longtext",
    toDriver: (v) => JSON.stringify(v),
    fromDriver: (v) => (typeof v === "string" ? JSON.parse(v) : v) as T,
  })(name);

const longblob = customType<{ data: Buffer; driverData: Buffer }>({
  dataType: () => "longblob",
});

const uuidCol = (name: string) => varchar(name, { length: 36 });
const id = () => uuidCol("id").primaryKey().$defaultFn(() => randomUUID());
const tenantId = () => uuidCol("tenant_id").notNull().references(() => tenants.id, { onDelete: "cascade" });
const ts = (name: string) => datetime(name, { mode: "date", fsp: 3 });
const createdAt = () => ts("created_at").notNull().default(sql`CURRENT_TIMESTAMP(3)`);
const updatedAt = () => ts("updated_at").notNull().default(sql`CURRENT_TIMESTAMP(3)`);
const str = (name: string, length = 191) => varchar(name, { length });

/** One row per business. Every other table belongs to a tenant, so the same code serves many clients. */
export const tenants = mysqlTable("tenants", {
  id: id(),
  slug: str("slug").notNull().unique(),
  name: str("name").notNull(),
  domain: str("domain"),
  createdAt: createdAt(),
});

export const settings = mysqlTable("settings", {
  tenantId: uuidCol("tenant_id")
    .primaryKey()
    .references(() => tenants.id, { onDelete: "cascade" }),
  data: jsonText<SiteSettings>("data").notNull(),
  updatedAt: updatedAt(),
});

export const categories = mysqlTable(
  "categories",
  {
    id: id(),
    tenantId: tenantId(),
    slug: str("slug").notNull(),
    name: str("name").notNull(),
    nameNe: str("name_ne"),
    description: text("description"),
    sort: int("sort").notNull().default(0),
    active: boolean("active").notNull().default(true),
    createdAt: createdAt(),
  },
  (t) => [uniqueIndex("categories_tenant_slug").on(t.tenantId, t.slug)],
);

export type Variant = { name: string; price: number };

export const menuItems = mysqlTable(
  "menu_items",
  {
    id: id(),
    tenantId: tenantId(),
    categoryId: uuidCol("category_id").references(() => categories.id, { onDelete: "set null" }),
    slug: str("slug").notNull(),
    name: str("name").notNull(),
    nameNe: str("name_ne"),
    description: text("description").notNull().$default(() => ""),
    /** Price in whole Nepali rupees for the base unit. */
    price: int("price").notNull(),
    unit: str("unit", 64).notNull().default("plate"),
    variants: jsonText<Variant[]>("variants").notNull().$default(() => []),
    imageUrl: str("image_url", 512),
    isVeg: boolean("is_veg").notNull().default(false),
    spiceLevel: int("spice_level").notNull().default(0),
    tags: jsonText<string[]>("tags").notNull().$default(() => []),
    isBestseller: boolean("is_bestseller").notNull().default(false),
    isAvailable: boolean("is_available").notNull().default(true),
    isFestival: boolean("is_festival").notNull().default(false),
    sort: int("sort").notNull().default(0),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [uniqueIndex("menu_items_tenant_slug").on(t.tenantId, t.slug), index("menu_items_category").on(t.categoryId)],
);

export const deliveryZones = mysqlTable("delivery_zones", {
  id: id(),
  tenantId: tenantId(),
  name: str("name").notNull(),
  fee: int("fee").notNull().default(0),
  minOrder: int("min_order").notNull().default(0),
  active: boolean("active").notNull().default(true),
  sort: int("sort").notNull().default(0),
});

export const orders = mysqlTable(
  "orders",
  {
    id: id(),
    tenantId: tenantId(),
    /** Short human number shown to customers and staff, e.g. MS-1042. */
    number: str("number", 32).notNull(),
    /** Unguessable token for the public order-tracking link. */
    trackingToken: str("tracking_token", 64).notNull().unique(),
    customerName: str("customer_name").notNull(),
    phone: str("phone", 32).notNull(),
    email: str("email"),
    /** Where the order came from: the website, or the counter (POS). */
    source: str("source", 16).$type<"online" | "pos">().notNull().default("online"),
    fulfilment: str("fulfilment", 16).$type<"delivery" | "pickup" | "dine_in">().notNull(),
    /** Table or seat for dine-in counter orders. */
    tableLabel: str("table_label", 32),
    address: text("address"),
    zoneId: uuidCol("zone_id"),
    zoneName: str("zone_name"),
    scheduledFor: ts("scheduled_for"),
    notes: text("notes"),
    subtotal: int("subtotal").notNull(),
    deliveryFee: int("delivery_fee").notNull().default(0),
    discount: int("discount").notNull().default(0),
    /** Promo code used on this order (its discount is part of `discount`). */
    couponCode: str("coupon_code", 32),
    /** Loyalty points spent on this order (their value is part of `discount`). */
    pointsRedeemed: int("points_redeemed").notNull().default(0),
    total: int("total").notNull(),
    /** cod = cash on delivery (online); cash and qr are taken at the counter. */
    paymentMethod: str("payment_method", 16).$type<"cod" | "khalti" | "esewa" | "cash" | "qr">().notNull(),
    paymentStatus: str("payment_status", 16).$type<"pending" | "paid" | "failed" | "refunded">().notNull().default("pending"),
    paymentRef: str("payment_ref"),
    /** Cash handed over at the counter, to work out change. */
    amountTendered: int("amount_tendered"),
    paidAt: ts("paid_at"),
    /** Sequential bill number, given once the order is paid. */
    billNumber: str("bill_number", 32),
    /** Staff member who took a counter order or confirmed its payment. */
    takenBy: str("taken_by"),
    customerId: uuidCol("customer_id"),
    /** Required when an order is cancelled; shown to the customer and reported in admin. */
    /** Money given back so far (see order_refunds). */
    refundedAmount: int("refunded_amount").notNull().default(0),
    cancelReason: str("cancel_reason", 255),
    cancelledAt: ts("cancelled_at"),
    cancelledBy: str("cancelled_by"),
    status: str("status", 32)
      .$type<"new" | "confirmed" | "preparing" | "out_for_delivery" | "ready" | "delivered" | "cancelled">()
      .notNull()
      .default("new"),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [
    uniqueIndex("orders_tenant_number").on(t.tenantId, t.number),
    uniqueIndex("orders_tenant_bill").on(t.tenantId, t.billNumber),
    index("orders_tenant_created").on(t.tenantId, t.createdAt),
  ],
);

export const orderItems = mysqlTable("order_items", {
  id: id(),
  orderId: uuidCol("order_id")
    .notNull()
    .references(() => orders.id, { onDelete: "cascade" }),
  menuItemId: uuidCol("menu_item_id"),
  name: str("name").notNull(),
  variant: str("variant"),
  unitPrice: int("unit_price").notNull(),
  quantity: int("quantity").notNull(),
  lineTotal: int("line_total").notNull(),
});

export const testimonials = mysqlTable("testimonials", {
  id: id(),
  tenantId: tenantId(),
  name: str("name").notNull(),
  text: text("text").notNull(),
  rating: int("rating").notNull().default(5),
  source: str("source"),
  active: boolean("active").notNull().default(true),
  sort: int("sort").notNull().default(0),
});

export const faqs = mysqlTable("faqs", {
  id: id(),
  tenantId: tenantId(),
  question: text("question").notNull(),
  answer: text("answer").notNull(),
  active: boolean("active").notNull().default(true),
  sort: int("sort").notNull().default(0),
});

export const adminUsers = mysqlTable(
  "admin_users",
  {
    id: id(),
    tenantId: tenantId(),
    email: str("email").notNull(),
    name: str("name").notNull(),
    passwordHash: str("password_hash").notNull(),
    role: str("role", 16).$type<"owner" | "manager" | "cashier" | "kitchen">().notNull().default("manager"),
    createdAt: createdAt(),
  },
  (t) => [uniqueIndex("admin_users_tenant_email").on(t.tenantId, t.email)],
);

/** Uploaded images live in the database so they survive redeploys on any host. */
export const media = mysqlTable("media", {
  id: id(),
  tenantId: tenantId(),
  mime: str("mime", 64).notNull(),
  bytes: longblob("bytes").notNull(),
  size: int("size").notNull(),
  createdAt: createdAt(),
});

export const counters = mysqlTable(
  "counters",
  {
    tenantId: tenantId(),
    name: str("name", 64).notNull(),
    value: int("value").notNull().default(1000),
  },
  (t) => [primaryKey({ columns: [t.tenantId, t.name] })],
);

/**
 * One row per customer (by phone) per business, kept up to date on every order.
 * Marketing consent is explicit and timestamped; exports only include people who opted in.
 */
export const customers = mysqlTable(
  "customers",
  {
    id: id(),
    tenantId: tenantId(),
    phone: str("phone", 32).notNull(),
    name: str("name").notNull(),
    email: str("email"),
    marketingOptIn: boolean("marketing_opt_in").notNull().default(false),
    optInAt: ts("opt_in_at"),
    optOutAt: ts("opt_out_at"),
    orderCount: int("order_count").notNull().default(0),
    totalSpent: int("total_spent").notNull().default(0),
    firstOrderAt: ts("first_order_at"),
    lastOrderAt: ts("last_order_at"),
    lastAddress: text("last_address"),
    /** Private staff notes, e.g. "prefers less spicy". */
    notes: text("notes"),
    /** Loyalty points balance; every change is in loyalty_ledger. */
    points: int("points").notNull().default(0),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [uniqueIndex("customers_tenant_phone").on(t.tenantId, t.phone), index("customers_tenant_last").on(t.tenantId, t.lastOrderAt)],
);

/** Purchases and running costs, entered by the owner, for profit and loss. */
export const expenses = mysqlTable(
  "expenses",
  {
    id: id(),
    tenantId: tenantId(),
    /** The day the expense belongs to (stored as midnight in the business's time zone, in UTC). */
    spentOn: ts("spent_on").notNull(),
    /** Whole currency units, including any VAT on the bill. */
    amount: int("amount").notNull(),
    /** VAT included in the amount, if the supplier's bill shows it (input VAT). */
    vatAmount: int("vat_amount").notNull().default(0),
    category: str("category", 64).notNull(),
    supplier: str("supplier", 120),
    /** The supplier's own bill or invoice number. */
    reference: str("reference", 64),
    paymentMethod: str("payment_method", 16).$type<"cash" | "bank" | "wallet" | "credit">().notNull().default("cash"),
    /** False while a credit purchase is still owed to the supplier. */
    paid: boolean("paid").notNull().default(true),
    note: text("note"),
    createdBy: str("created_by"),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [index("expenses_tenant_spent").on(t.tenantId, t.spentOn)],
);

/** Photos and PDFs of purchase bills. Private: only served to signed-in owners. */
export const expenseFiles = mysqlTable(
  "expense_files",
  {
    id: id(),
    tenantId: tenantId(),
    expenseId: uuidCol("expense_id")
      .notNull()
      .references(() => expenses.id, { onDelete: "cascade" }),
    name: str("name", 160).notNull(),
    mime: str("mime", 64).notNull(),
    size: int("size").notNull(),
    bytes: longblob("bytes").notNull(),
    createdAt: createdAt(),
  },
  (t) => [index("expense_files_expense").on(t.expenseId)],
);

/** Promo codes: a percentage or flat amount off, or free delivery, with limits and dates. */
export const coupons = mysqlTable(
  "coupons",
  {
    id: id(),
    tenantId: tenantId(),
    /** Stored in capitals; customers can type it in any case. */
    code: str("code", 32).notNull(),
    description: str("description", 255),
    kind: str("kind", 16).$type<"percent" | "flat" | "free_delivery">().notNull(),
    /** Percent (1-100) or amount in whole currency units. Unused for free delivery. */
    value: int("value").notNull().default(0),
    minOrder: int("min_order").notNull().default(0),
    /** Cap on a percentage discount. */
    maxDiscount: int("max_discount"),
    startsAt: ts("starts_at"),
    endsAt: ts("ends_at"),
    /** Total uses allowed across all customers; null means no limit. */
    usageLimit: int("usage_limit"),
    /** Uses allowed per phone number; null means no limit. */
    perCustomerLimit: int("per_customer_limit"),
    firstOrderOnly: boolean("first_order_only").notNull().default(false),
    channel: str("channel", 16).$type<"all" | "online" | "counter">().notNull().default("all"),
    /** Shown to customers on the checkout page as an offer they can tap. */
    isPublic: boolean("is_public").notNull().default(false),
    active: boolean("active").notNull().default(true),
    usedCount: int("used_count").notNull().default(0),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [uniqueIndex("coupons_tenant_code").on(t.tenantId, t.code)],
);

/** Every change to a customer's points: earned on an order, spent, given back, or adjusted by staff. */
export const loyaltyLedger = mysqlTable(
  "loyalty_ledger",
  {
    id: id(),
    tenantId: tenantId(),
    customerId: uuidCol("customer_id")
      .notNull()
      .references(() => customers.id, { onDelete: "cascade" }),
    orderId: uuidCol("order_id"),
    kind: str("kind", 16).$type<"earn" | "redeem" | "adjust">().notNull(),
    /** Positive adds points, negative takes them away. */
    points: int("points").notNull(),
    note: str("note"),
    createdBy: str("created_by"),
    createdAt: createdAt(),
  },
  (t) => [index("loyalty_customer").on(t.customerId, t.createdAt), index("loyalty_order").on(t.orderId)],
);

export type QuoteLine = { name: string; qty: number; unit: string; price: number };

/** Catering and event requests, their quote, and where they stand. */
export const events = mysqlTable(
  "events",
  {
    id: id(),
    tenantId: tenantId(),
    /** Like EV-1001. */
    number: str("number", 32).notNull(),
    /** Unguessable link for the customer's quote page. */
    token: str("token", 64).notNull(),
    status: str("status", 16)
      .$type<"new" | "quoted" | "accepted" | "confirmed" | "completed" | "cancelled" | "lost">()
      .notNull()
      .default("new"),
    customerName: str("customer_name").notNull(),
    phone: str("phone", 32).notNull(),
    email: str("email"),
    eventType: str("event_type", 64).notNull(),
    eventDate: ts("event_date").notNull(),
    /** Free text like "12:30 pm" or "evening". */
    eventTime: str("event_time", 40),
    guests: int("guests").notNull(),
    venue: text("venue"),
    /** What the customer asked for, in their words. */
    message: text("message"),
    /** Menu items the customer ticked as interesting. */
    interests: jsonText<string[]>("interests"),
    budget: int("budget"),
    quoteLines: jsonText<QuoteLine[]>("quote_lines"),
    quoteNotes: text("quote_notes"),
    discount: int("discount").notNull().default(0),
    total: int("total").notNull().default(0),
    /** Advance needed to confirm the booking. */
    depositDue: int("deposit_due").notNull().default(0),
    quoteValidUntil: ts("quote_valid_until"),
    quotedAt: ts("quoted_at"),
    acceptedAt: ts("accepted_at"),
    /** Staff-only notes. */
    internalNotes: text("internal_notes"),
    customerId: uuidCol("customer_id"),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [uniqueIndex("events_tenant_number").on(t.tenantId, t.number), uniqueIndex("events_token").on(t.token), index("events_tenant_date").on(t.tenantId, t.eventDate)],
);

/** Money received (or refunded) for an event: deposit, balance or refund. */
export const eventPayments = mysqlTable(
  "event_payments",
  {
    id: id(),
    tenantId: tenantId(),
    eventId: uuidCol("event_id")
      .notNull()
      .references(() => events.id, { onDelete: "cascade" }),
    kind: str("kind", 16).$type<"deposit" | "balance" | "refund">().notNull(),
    /** Positive for money in; refunds are stored as negative amounts. */
    amount: int("amount").notNull(),
    method: str("method", 16).$type<"cash" | "qr" | "bank" | "esewa" | "khalti" | "cheque">().notNull(),
    reference: str("reference", 64),
    paidAt: ts("paid_at").notNull(),
    note: str("note"),
    createdBy: str("created_by"),
    createdAt: createdAt(),
  },
  (t) => [index("event_payments_event").on(t.eventId), index("event_payments_tenant_paid").on(t.tenantId, t.paidAt)],
);

/** A customer's rating of a finished order, left from their order page. One per order. */
export const orderRatings = mysqlTable(
  "order_ratings",
  {
    id: id(),
    tenantId: tenantId(),
    orderId: uuidCol("order_id")
      .notNull()
      .references(() => orders.id, { onDelete: "cascade" }),
    rating: int("rating").notNull(),
    /** Quick tags the customer tapped, e.g. "Tasty", "Late". */
    tags: jsonText<string[]>("tags"),
    comment: text("comment"),
    /** Set when staff turn the rating into a website review. */
    testimonialId: uuidCol("testimonial_id"),
    createdAt: createdAt(),
  },
  (t) => [uniqueIndex("order_ratings_order").on(t.orderId), index("order_ratings_tenant").on(t.tenantId, t.createdAt)],
);

/** Money given back to a customer for an order (all or part of it). */
export const orderRefunds = mysqlTable(
  "order_refunds",
  {
    id: id(),
    tenantId: tenantId(),
    orderId: uuidCol("order_id")
      .notNull()
      .references(() => orders.id, { onDelete: "cascade" }),
    amount: int("amount").notNull(),
    method: str("method", 16).$type<"cash" | "qr" | "bank" | "esewa" | "khalti" | "store_credit">().notNull(),
    reason: str("reason", 255).notNull(),
    reference: str("reference", 64),
    createdBy: str("created_by"),
    createdAt: createdAt(),
  },
  (t) => [index("order_refunds_order").on(t.orderId), index("order_refunds_tenant").on(t.tenantId, t.createdAt)],
);
