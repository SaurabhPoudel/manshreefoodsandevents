import "server-only";
import { testPaymentsBlocked } from "./mode";

/** Khalti ePayment (KPG-2). Docs: https://docs.khalti.com/khalti-epayment */
function base() {
  return process.env.KHALTI_ENV === "live" ? "https://khalti.com/api/v2" : "https://dev.khalti.com/api/v2";
}

function headers() {
  const key = process.env.KHALTI_SECRET_KEY;
  if (!key) throw new Error("KHALTI_SECRET_KEY is not set");
  return { Authorization: `Key ${key}`, "Content-Type": "application/json" };
}

export function khaltiConfigured() {
  if (!process.env.KHALTI_SECRET_KEY) return false;
  return !(process.env.KHALTI_ENV !== "live" && testPaymentsBlocked("Khalti"));
}

export async function khaltiInitiate(input: {
  amountRupees: number;
  orderId: string;
  orderName: string;
  returnUrl: string;
  websiteUrl: string;
  customer: { name: string; phone: string; email?: string | null };
}): Promise<{ pidx: string; paymentUrl: string }> {
  const res = await fetch(`${base()}/epayment/initiate/`, {
    method: "POST",
    headers: headers(),
    body: JSON.stringify({
      return_url: input.returnUrl,
      website_url: input.websiteUrl,
      amount: Math.round(input.amountRupees * 100), // paisa
      purchase_order_id: input.orderId,
      purchase_order_name: input.orderName.slice(0, 100),
      customer_info: { name: input.customer.name, phone: input.customer.phone, email: input.customer.email || undefined },
    }),
    cache: "no-store",
  });
  const body = (await res.json().catch(() => ({}))) as { pidx?: string; payment_url?: string };
  if (!res.ok || !body.pidx || !body.payment_url) {
    throw new Error(`Khalti initiate failed (${res.status}): ${JSON.stringify(body).slice(0, 300)}`);
  }
  return { pidx: body.pidx, paymentUrl: body.payment_url };
}

export type KhaltiLookup = {
  pidx: string;
  total_amount: number;
  status: "Completed" | "Pending" | "Initiated" | "Refunded" | "Expired" | "User canceled" | "Partially Refunded" | string;
  transaction_id: string | null;
};

export async function khaltiLookup(pidx: string): Promise<KhaltiLookup> {
  const res = await fetch(`${base()}/epayment/lookup/`, {
    method: "POST",
    headers: headers(),
    body: JSON.stringify({ pidx }),
    cache: "no-store",
  });
  const body = (await res.json().catch(() => ({}))) as KhaltiLookup;
  if (!res.ok) throw new Error(`Khalti lookup failed (${res.status})`);
  return body;
}
