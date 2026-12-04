import "server-only";
import { npr, siteUrl, formatDateTime } from "@/lib/format";
import { fulfilmentLabel, paymentLabel } from "@/lib/order-labels";

export type OrderSummary = {
  number: string;
  customerName: string;
  phone: string;
  fulfilment: string;
  tableLabel?: string | null;
  address: string | null;
  zoneName: string | null;
  scheduledFor: Date | null;
  total: number;
  paymentMethod: string;
  paymentStatus: string;
  items: { name: string; variant: string | null; quantity: number }[];
  notes: string | null;
  cancelReason?: string | null;
  cancelledBy?: string | null;
};

/** Sends staff alerts for new and paid orders. Every channel is optional and failures never block the order. */
export async function notifyStaff(event: "new" | "paid" | "cancelled", o: OrderSummary) {
  const heading =
    event === "new"
      ? `🛎 New order ${o.number}`
      : event === "paid"
        ? `✅ Payment received for ${o.number}`
        : `❌ Order ${o.number} cancelled${o.cancelledBy ? ` by ${o.cancelledBy}` : ""}: ${o.cancelReason ?? "no reason"}`;
  const lines = [
    heading,
    `${o.customerName} · ${o.phone}`,
    o.fulfilment === "delivery" ? `Deliver to: ${o.address ?? ""}${o.zoneName ? ` (${o.zoneName})` : ""}` : fulfilmentLabel(o.fulfilment, o.tableLabel),
    o.scheduledFor ? `For: ${formatDateTime(o.scheduledFor)}` : "",
    ...o.items.map((i) => `• ${i.quantity} × ${i.name}${i.variant ? ` (${i.variant})` : ""}`),
    `Total ${npr(o.total)} · ${paymentLabel(o.paymentMethod)} · ${o.paymentStatus}`,
    o.notes ? `Note: ${o.notes}` : "",
    siteUrl("/admin/orders"),
  ].filter(Boolean);
  const text = lines.join("\n");

  const jobs: Promise<unknown>[] = [];
  if (telegramConfigured()) jobs.push(sendTelegram(text));
  if (process.env.ORDER_WEBHOOK_URL) {
    jobs.push(
      fetch(process.env.ORDER_WEBHOOK_URL, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ event, order: o, text }),
      }),
    );
  }
  const results = await Promise.allSettled(jobs);
  for (const r of results) if (r.status === "rejected") console.error("[notify] failed:", r.reason);
}

export function telegramConfigured() {
  return Boolean(process.env.TELEGRAM_BOT_TOKEN && process.env.TELEGRAM_CHAT_ID);
}

/** Posts to the kitchen's Telegram group. Throws with Telegram's own explanation when it refuses. */
export async function sendTelegram(text: string) {
  const res = await fetch(`https://api.telegram.org/bot${process.env.TELEGRAM_BOT_TOKEN}/sendMessage`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ chat_id: process.env.TELEGRAM_CHAT_ID, text, disable_web_page_preview: true }),
    signal: AbortSignal.timeout(8000),
  });
  if (!res.ok) {
    const body = (await res.json().catch(() => null)) as { description?: string } | null;
    throw new Error(`Telegram said: ${body?.description ?? res.statusText}`);
  }
}
