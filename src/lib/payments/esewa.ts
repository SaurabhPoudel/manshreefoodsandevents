import { createHmac, timingSafeEqual } from "node:crypto";
import { testPaymentsBlocked } from "./mode";

/** eSewa ePay v2. Docs: https://developer.esewa.com.np/pages/Epay-V2 */
const live = () => process.env.ESEWA_ENV === "live";

export function esewaFormUrl() {
  return process.env.ESEWA_FORM_URL ?? (live() ? "https://epay.esewa.com.np/api/epay/main/v2/form" : "https://rc-epay.esewa.com.np/api/epay/main/v2/form");
}

function statusUrl() {
  return process.env.ESEWA_STATUS_URL ?? (live() ? "https://epay.esewa.com.np/api/epay/transaction/status/" : "https://uat.esewa.com.np/api/epay/transaction/status/");
}

function secret() {
  return process.env.ESEWA_SECRET_KEY ?? "";
}

export function productCode() {
  return process.env.ESEWA_PRODUCT_CODE ?? "EPAYTEST";
}

/** True when using eSewa's public test merchant, whose secret key is published in their docs. */
export function esewaIsTest() {
  return !live() || productCode() === "EPAYTEST";
}

export function esewaConfigured() {
  if (!secret() || !productCode()) return false;
  return !(esewaIsTest() && testPaymentsBlocked("eSewa"));
}

export function esewaSign(fields: Record<string, string>, signedFieldNames: string, key = secret()) {
  const message = signedFieldNames
    .split(",")
    .map((name) => `${name}=${fields[name] ?? ""}`)
    .join(",");
  return createHmac("sha256", key).update(message).digest("base64");
}

export function esewaFormFields(input: { totalRupees: number; transactionUuid: string; successUrl: string; failureUrl: string }) {
  const amount = String(input.totalRupees);
  const fields: Record<string, string> = {
    amount,
    tax_amount: "0",
    total_amount: amount,
    transaction_uuid: input.transactionUuid,
    product_code: productCode(),
    product_service_charge: "0",
    product_delivery_charge: "0",
    success_url: input.successUrl,
    failure_url: input.failureUrl,
    signed_field_names: "total_amount,transaction_uuid,product_code",
  };
  fields.signature = esewaSign(fields, fields.signed_field_names);
  return fields;
}

export type EsewaResponse = {
  transaction_code: string;
  status: string;
  total_amount: string | number;
  transaction_uuid: string;
  product_code: string;
  signed_field_names: string;
  signature: string;
};

/** Decode and verify the base64 `data` eSewa appends to the success URL. */
export function esewaDecode(data: string, key = secret()): EsewaResponse | null {
  if (!key || typeof data !== "string" || data.length > 4096) return null;
  try {
    const json = JSON.parse(Buffer.from(data, "base64").toString("utf8")) as EsewaResponse;
    const fields = Object.fromEntries(Object.entries(json).map(([k, v]) => [k, String(v)]));
    // The signed fields must cover everything we act on, or a tampered amount or status could slip through.
    const signed = String(json.signed_field_names ?? "").split(",");
    for (const f of ["transaction_code", "status", "total_amount", "transaction_uuid", "product_code"]) if (!signed.includes(f)) return null;
    if (json.product_code !== productCode()) return null;
    const expected = Buffer.from(esewaSign(fields, json.signed_field_names, key));
    const given = Buffer.from(String(json.signature ?? ""));
    return expected.length === given.length && timingSafeEqual(expected, given) ? json : null;
  } catch {
    return null;
  }
}

export async function esewaStatus(input: { totalRupees: number; transactionUuid: string }) {
  const url = new URL(statusUrl());
  url.searchParams.set("product_code", productCode());
  url.searchParams.set("total_amount", String(input.totalRupees));
  url.searchParams.set("transaction_uuid", input.transactionUuid);
  const res = await fetch(url, { cache: "no-store" });
  const body = (await res.json().catch(() => ({}))) as { status?: string; ref_id?: string | null };
  return { status: body.status ?? "UNKNOWN", refId: body.ref_id ?? null };
}
