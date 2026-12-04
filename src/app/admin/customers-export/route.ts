import { requireAdmin, MANAGERS } from "@/lib/auth";
import { listCustomers } from "@/lib/admin-data";
import { unsubscribeUrl } from "@/lib/unsubscribe";

/** Neutralise spreadsheet formulas (CSV injection) and quote every cell. */
function cell(v: unknown) {
  let s = v == null ? "" : v instanceof Date ? v.toISOString() : String(v);
  if (/^[=+\-@\t\r]/.test(s)) s = `'${s}`;
  return `"${s.replace(/"/g, '""')}"`;
}

export async function GET(req: Request) {
  const user = await requireAdmin(MANAGERS);
  const url = new URL(req.url);
  const marketing = url.searchParams.get("marketing") === "1";
  const segment = url.searchParams.get("segment") ?? "all";
  const q = url.searchParams.get("q") ?? "";
  const rows = (await listCustomers(user.tenantId, { segment, q, limit: 50_000 })).filter((c) => !marketing || c.marketingOptIn);

  const header = ["name", "phone", "email", "orders", "total_spent", "first_order", "last_order", "subscribed", "subscribed_at", "unsubscribe_url"];
  const lines = [header.map(cell).join(",")];
  for (const c of rows) {
    lines.push(
      [
        c.name,
        c.phone,
        c.email,
        c.orderCount,
        c.totalSpent,
        c.firstOrderAt,
        c.lastOrderAt,
        c.marketingOptIn ? "yes" : "no",
        c.optInAt,
        c.marketingOptIn ? await unsubscribeUrl(c.id, user.tenantId) : "",
      ]
        .map(cell)
        .join(","),
    );
  }
  const stamp = new Date().toISOString().slice(0, 10);
  return new Response("﻿" + lines.join("\r\n") + "\r\n", {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="customers-${marketing ? "marketing-" : ""}${segment}-${stamp}.csv"`,
      "Cache-Control": "no-store",
    },
  });
}
