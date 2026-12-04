import "server-only";
import { SignJWT, jwtVerify } from "jose";
import { siteUrl } from "@/lib/format";

/** Separate audience from admin sessions so an unsubscribe token can never be used as a login. */
const AUDIENCE = "unsubscribe";

function key() {
  const secret = process.env.AUTH_SECRET;
  if (!secret || secret.length < 16) throw new Error("AUTH_SECRET must be set (at least 16 characters)");
  return new TextEncoder().encode(secret);
}

/** A permanent, per-customer link for the footer of every marketing message. */
export async function unsubscribeUrl(customerId: string, tenantId: string) {
  const token = await new SignJWT({ tid: tenantId })
    .setProtectedHeader({ alg: "HS256" })
    .setSubject(customerId)
    .setAudience(AUDIENCE)
    .sign(key());
  return siteUrl(`/unsubscribe?t=${token}`);
}

export async function readUnsubscribeToken(token: string) {
  try {
    const { payload } = await jwtVerify(token, key(), { audience: AUDIENCE, algorithms: ["HS256"] });
    if (!payload.sub || typeof payload.tid !== "string") return null;
    return { customerId: payload.sub, tenantId: payload.tid };
  } catch {
    return null;
  }
}
