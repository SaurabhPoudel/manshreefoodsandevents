"use client";

import { kitchenTicket, receipt, type TicketData } from "./layout";
import type { PrintPayload } from "./payload";
import { loadPrefs, openDrawer, printSlip } from "./printer";

async function payload(orderId: string): Promise<PrintPayload> {
  const res = await fetch(`/admin/print/${orderId}`, { cache: "no-store" });
  const body = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(body.error || "Couldn't load the order to print.");
  return body as PrintPayload;
}

/** Kitchen ticket from data already on screen, or fetched by order id. */
export async function printKitchenTicket(order: TicketData | string) {
  const data = typeof order === "string" ? (await payload(order)).ticket : order;
  await printSlip(kitchenTicket(data));
}

/** Customer receipt; opens the cash drawer too when asked (cash payments). */
export async function printReceipt(orderId: string, opts: { openDrawer?: boolean } = {}) {
  const { receipt: data } = await payload(orderId);
  await printSlip(receipt(data, loadPrefs().cols), { openDrawer: opts.openDrawer, copies: 1 });
}

/** What the counter does after an order or payment, following this device's printer settings. Never throws. */
export async function afterCounterSale(r: { orderId: string; placed: boolean; paid: boolean; cash: boolean }): Promise<string | null> {
  const p = loadPrefs();
  const problems: string[] = [];
  try {
    if (r.placed && p.counterKitchenTicket) await printKitchenTicket(r.orderId);
  } catch (e) {
    problems.push(`Kitchen ticket: ${(e as Error).message}`);
  }
  try {
    const drawer = r.paid && r.cash && p.drawerOnCash && p.transport !== "browser";
    if (r.paid && p.autoReceipt) await printReceipt(r.orderId, { openDrawer: drawer });
    else if (drawer) await openDrawer();
  } catch (e) {
    problems.push(`Receipt: ${(e as Error).message}`);
  }
  return problems.length ? problems.join(" ") : null;
}
