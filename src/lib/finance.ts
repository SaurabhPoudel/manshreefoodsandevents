import "server-only";
import { and, asc, desc, eq, gte, like, lt, or, sql } from "drizzle-orm";
import { db, schema as s } from "@/db";
import { REGION } from "@/lib/region";
import { eventIncome } from "@/lib/events";
import { refundTotal } from "@/lib/refunds";

export const EXPENSE_METHODS = {
  cash: "Cash",
  bank: "Bank transfer / cheque",
  wallet: "eSewa / Khalti / QR",
  credit: "On credit (pay later)",
} as const;
export type ExpenseMethod = keyof typeof EXPENSE_METHODS;

const OFF_MS = REGION.utcOffsetMinutes * 60_000;

/** "2026-12" for the month containing `ms`, in the business's time zone. */
export function monthKey(ms: number) {
  const d = new Date(ms + OFF_MS);
  return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, "0")}`;
}

/** Start (inclusive) and end (exclusive) of a "YYYY-MM" month in the business's time zone, as UTC dates. */
export function monthRange(key: string) {
  const m = /^(\d{4})-(\d{2})$/.exec(key);
  const y = m ? Number(m[1]) : 2000;
  const mo = m ? Math.min(12, Math.max(1, Number(m[2]))) : 1;
  return {
    start: new Date(Date.UTC(y, mo - 1, 1) - OFF_MS),
    end: new Date(Date.UTC(y, mo, 1) - OFF_MS),
    label: new Date(Date.UTC(y, mo - 1, 15)).toLocaleDateString("en-GB", { month: "long", year: "numeric", timeZone: "UTC" }),
    prev: `${mo === 1 ? y - 1 : y}-${String(mo === 1 ? 12 : mo - 1).padStart(2, "0")}`,
    next: `${mo === 12 ? y + 1 : y}-${String(mo === 12 ? 1 : mo + 1).padStart(2, "0")}`,
  };
}

/** A "YYYY-MM-DD" date picked in a form, as midnight in the business's time zone. */
export function dayFromInput(value: string): Date | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  if (!m) return null;
  const d = new Date(Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3])) - OFF_MS);
  return Number.isNaN(d.getTime()) ? null : d;
}

/** The "YYYY-MM-DD" value for a date input, in the business's time zone. */
export function dayToInput(d: Date) {
  return new Date(d.getTime() + OFF_MS).toISOString().slice(0, 10);
}

const off = sql.raw(String(REGION.utcOffsetMinutes));
/** When a sale counts: the moment it was paid, or when it was placed for cash-on-delivery orders delivered unpaid. */
const saleAt = sql`coalesce(${s.orders.paidAt}, ${s.orders.createdAt})`;
/** A sale is money in: paid, or cash on delivery that was delivered (cash collected by the rider). */
const isSale = sql`(${s.orders.status} <> 'cancelled' and (${s.orders.paymentStatus} = 'paid' or (${s.orders.paymentMethod} = 'cod' and ${s.orders.status} = 'delivered')))`;

export async function profitAndLoss(tenantId: string, start: Date, end: Date) {
  const inRange = and(eq(s.orders.tenantId, tenantId), sql`${saleAt} >= ${start}`, sql`${saleAt} < ${end}`);
  const [sales] = await db()
    .select({
      count: sql<number>`count(*)`.mapWith(Number),
      total: sql<number>`coalesce(sum(${s.orders.total}), 0)`.mapWith(Number),
      discount: sql<number>`coalesce(sum(${s.orders.discount}), 0)`.mapWith(Number),
      delivery: sql<number>`coalesce(sum(${s.orders.deliveryFee}), 0)`.mapWith(Number),
    })
    .from(s.orders)
    .where(and(inRange, isSale));
  const bySource = await db()
    .select({
      source: s.orders.source,
      method: s.orders.paymentMethod,
      count: sql<number>`count(*)`.mapWith(Number),
      total: sql<number>`coalesce(sum(${s.orders.total}), 0)`.mapWith(Number),
    })
    .from(s.orders)
    .where(and(inRange, isSale))
    .groupBy(s.orders.source, s.orders.paymentMethod)
    .orderBy(desc(sql`sum(${s.orders.total})`));
  const [outstanding] = await db()
    .select({
      count: sql<number>`count(*)`.mapWith(Number),
      total: sql<number>`coalesce(sum(${s.orders.total}), 0)`.mapWith(Number),
    })
    .from(s.orders)
    .where(
      and(
        eq(s.orders.tenantId, tenantId),
        gte(s.orders.createdAt, start),
        lt(s.orders.createdAt, end),
        sql`not ${isSale}`,
        sql`${s.orders.status} <> 'cancelled'`,
        sql`${s.orders.paymentMethod} in ('cod', 'cash', 'qr')`,
      ),
    );

  const exScope = and(eq(s.expenses.tenantId, tenantId), gte(s.expenses.spentOn, start), lt(s.expenses.spentOn, end));
  const byCategory = await db()
    .select({
      category: s.expenses.category,
      count: sql<number>`count(*)`.mapWith(Number),
      total: sql<number>`coalesce(sum(${s.expenses.amount}), 0)`.mapWith(Number),
    })
    .from(s.expenses)
    .where(exScope)
    .groupBy(s.expenses.category)
    .orderBy(desc(sql`sum(${s.expenses.amount})`));
  const [exTotals] = await db()
    .select({
      total: sql<number>`coalesce(sum(${s.expenses.amount}), 0)`.mapWith(Number),
      vat: sql<number>`coalesce(sum(${s.expenses.vatAmount}), 0)`.mapWith(Number),
      owed: sql<number>`coalesce(sum(case when ${s.expenses.paid} then 0 else ${s.expenses.amount} end), 0)`.mapWith(Number),
    })
    .from(s.expenses)
    .where(exScope);

  const salesDays = await db()
    .select({
      day: sql<string>`date_format(date_add(${saleAt}, interval ${off} minute), '%Y-%m-%d')`,
      total: sql<number>`coalesce(sum(${s.orders.total}), 0)`.mapWith(Number),
      count: sql<number>`count(*)`.mapWith(Number),
    })
    .from(s.orders)
    .where(and(inRange, isSale))
    .groupBy(sql`1`);
  const expenseDays = await db()
    .select({
      day: sql<string>`date_format(date_add(${s.expenses.spentOn}, interval ${off} minute), '%Y-%m-%d')`,
      total: sql<number>`coalesce(sum(${s.expenses.amount}), 0)`.mapWith(Number),
    })
    .from(s.expenses)
    .where(exScope)
    .groupBy(sql`1`);
  const days = new Map<string, { day: string; sales: number; orders: number; expenses: number }>();
  for (const d of salesDays) days.set(d.day, { day: d.day, sales: d.total, orders: d.count, expenses: 0 });
  for (const d of expenseDays) {
    const row = days.get(d.day) ?? { day: d.day, sales: 0, orders: 0, expenses: 0 };
    row.expenses = d.total;
    days.set(d.day, row);
  }

  const [events, refunds] = await Promise.all([eventIncome(tenantId, start, end), refundTotal(tenantId, start, end)]);
  const income = sales.total + events.total - refunds.total;
  const profit = income - exTotals.total;
  return {
    sales,
    /** Catering advances and payments received (refunds subtract). */
    events,
    /** Money given back on orders this period (counted when refunded). */
    refunds,
    income,
    bySource,
    outstanding,
    expenses: exTotals,
    byCategory,
    profit,
    margin: income > 0 ? Math.round((profit / income) * 1000) / 10 : null,
    days: [...days.values()].sort((a, b) => a.day.localeCompare(b.day)),
  };
}

export async function listExpenses(tenantId: string, opts: { id?: string; start?: Date; end?: Date; category?: string; q?: string; limit?: number }) {
  const where = [eq(s.expenses.tenantId, tenantId)];
  if (opts.id) where.push(eq(s.expenses.id, opts.id));
  if (opts.start) where.push(gte(s.expenses.spentOn, opts.start));
  if (opts.end) where.push(lt(s.expenses.spentOn, opts.end));
  if (opts.category) where.push(eq(s.expenses.category, opts.category));
  const q = opts.q?.trim().slice(0, 80);
  if (q) {
    const pat = `%${q.replace(/[%_\\]/g, "\\$&")}%`;
    where.push(or(like(s.expenses.supplier, pat), like(s.expenses.note, pat), like(s.expenses.reference, pat))!);
  }
  const rows = await db()
    .select()
    .from(s.expenses)
    .where(and(...where))
    .orderBy(desc(s.expenses.spentOn), desc(s.expenses.createdAt))
    .limit(opts.limit ?? 500);
  const files = rows.length
    ? await db()
        .select({ id: s.expenseFiles.id, expenseId: s.expenseFiles.expenseId, name: s.expenseFiles.name, mime: s.expenseFiles.mime, size: s.expenseFiles.size })
        .from(s.expenseFiles)
        .where(and(eq(s.expenseFiles.tenantId, tenantId), sql`${s.expenseFiles.expenseId} in (${sql.join(rows.map((r) => sql`${r.id}`), sql`, `)})`))
        .orderBy(asc(s.expenseFiles.createdAt))
    : [];
  return rows.map((r) => ({ ...r, files: files.filter((f) => f.expenseId === r.id) }));
}

export async function getExpense(tenantId: string, id: string) {
  if (!/^[0-9a-f-]{36}$/i.test(id)) return null;
  const [row] = await listExpenses(tenantId, { id, limit: 1 });
  return row ?? null;
}

/** Supplier names used before, for quick entry. */
export async function knownSuppliers(tenantId: string) {
  const rows = await db()
    .select({ supplier: s.expenses.supplier })
    .from(s.expenses)
    .where(and(eq(s.expenses.tenantId, tenantId), sql`${s.expenses.supplier} is not null and ${s.expenses.supplier} <> ''`))
    .groupBy(s.expenses.supplier)
    .orderBy(desc(sql`max(${s.expenses.spentOn})`))
    .limit(200);
  return rows.map((r) => r.supplier!).filter(Boolean);
}

/** Paid sales for the accountant export. */
export async function salesForExport(tenantId: string, start: Date, end: Date) {
  return db()
    .select()
    .from(s.orders)
    .where(and(eq(s.orders.tenantId, tenantId), sql`${saleAt} >= ${start}`, sql`${saleAt} < ${end}`, isSale))
    .orderBy(asc(saleAt));
}

/** Detects PDFs by their first bytes ("%PDF-"). */
export function isPdf(b: Uint8Array) {
  return b[0] === 0x25 && b[1] === 0x50 && b[2] === 0x44 && b[3] === 0x46 && b[4] === 0x2d;
}
