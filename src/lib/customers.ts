import "server-only";
import { and, eq, sql } from "drizzle-orm";
import { db, schema as s } from "@/db";
import type { OrderRow } from "@/lib/orders";
import { syncEarnedPoints } from "@/lib/loyalty";

type Db = ReturnType<typeof db>;
type Tx = Db | Parameters<Parameters<Db["transaction"]>[0]>[0];

/**
 * Creates or refreshes the customer record for a phone number. Consent is only ever
 * granted here (an unticked box never withdraws an earlier opt-in); staff can withdraw it in admin.
 */
export async function upsertCustomer(
  tx: Tx,
  tenantId: string,
  c: { phone: string; name: string; email: string | null; address: string | null; marketingOptIn: boolean },
) {
  const [existing] = await tx
    .select({ id: s.customers.id, marketingOptIn: s.customers.marketingOptIn })
    .from(s.customers)
    .where(and(eq(s.customers.tenantId, tenantId), eq(s.customers.phone, c.phone)));
  const now = new Date();
  const consent = c.marketingOptIn ? { marketingOptIn: true, optInAt: now, optOutAt: null } : {};
  if (existing) {
    await tx
      .update(s.customers)
      .set({
        name: c.name,
        ...(c.email ? { email: c.email } : {}),
        ...(c.address ? { lastAddress: c.address } : {}),
        ...(existing.marketingOptIn ? {} : consent),
        updatedAt: now,
      })
      .where(eq(s.customers.id, existing.id));
    return existing.id;
  }
  const id = crypto.randomUUID();
  await tx.insert(s.customers).values({
    id,
    tenantId,
    phone: c.phone,
    name: c.name,
    email: c.email,
    lastAddress: c.address,
    ...consent,
  });
  return id;
}

/** Adds (+1) or removes (-1) an order from the customer's totals. */
export async function countOrderForCustomer(
  tx: Tx,
  order: Pick<OrderRow, "id" | "tenantId" | "number" | "customerId" | "total" | "deliveryFee" | "createdAt">,
  delta: 1 | -1,
) {
  if (!order.customerId) return;
  await syncEarnedPoints(tx, order, delta);
  await tx
    .update(s.customers)
    .set({
      orderCount: sql`greatest(${s.customers.orderCount} + ${delta}, 0)`,
      totalSpent: sql`greatest(${s.customers.totalSpent} + ${delta * order.total}, 0)`,
      ...(delta > 0
        ? {
            firstOrderAt: sql`coalesce(${s.customers.firstOrderAt}, ${order.createdAt})`,
            lastOrderAt: sql`greatest(coalesce(${s.customers.lastOrderAt}, ${order.createdAt}), ${order.createdAt})`,
          }
        : {}),
      updatedAt: new Date(),
    })
    .where(eq(s.customers.id, order.customerId));
}
