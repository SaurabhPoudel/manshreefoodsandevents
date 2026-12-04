import "server-only";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { createHmac } from "node:crypto";
import { SignJWT, jwtVerify } from "jose";
import { and, eq } from "drizzle-orm";
import { db, schema as s } from "@/db";
import { getTenantId } from "@/lib/data";

export const SESSION_COOKIE = "ms_admin";
const MAX_AGE = 60 * 60 * 24 * 14; // 14 days

export type Role = "owner" | "manager" | "cashier" | "kitchen";
export type AdminUser = { id: string; tenantId: string; name: string; email: string; role: Role };

function key() {
  const secret = process.env.AUTH_SECRET;
  if (!secret || secret.length < 16) throw new Error("AUTH_SECRET must be set (at least 16 characters)");
  return new TextEncoder().encode(secret);
}

/** Ties a session to the password it was created with, so changing a password signs out every other device. */
function passwordStamp(passwordHash: string) {
  return createHmac("sha256", key()).update(passwordHash).digest("base64url").slice(0, 16);
}

export async function createSession(user: { id: string; tenantId: string; passwordHash: string }) {
  const token = await new SignJWT({ tid: user.tenantId, pv: passwordStamp(user.passwordHash) })
    .setProtectedHeader({ alg: "HS256" })
    .setSubject(user.id)
    .setIssuedAt()
    .setExpirationTime(`${MAX_AGE}s`)
    .sign(key());
  (await cookies()).set(SESSION_COOKIE, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: MAX_AGE,
  });
}

export async function destroySession() {
  (await cookies()).delete(SESSION_COOKIE);
}

export async function getAdmin(): Promise<AdminUser | null> {
  const token = (await cookies()).get(SESSION_COOKIE)?.value;
  if (!token) return null;
  try {
    const { payload } = await jwtVerify(token, key(), { algorithms: ["HS256"] });
    const tenantId = await getTenantId();
    if (!payload.sub || payload.tid !== tenantId || !tenantId) return null;
    const [u] = await db()
      .select({ id: s.adminUsers.id, tenantId: s.adminUsers.tenantId, name: s.adminUsers.name, email: s.adminUsers.email, role: s.adminUsers.role, passwordHash: s.adminUsers.passwordHash })
      .from(s.adminUsers)
      .where(and(eq(s.adminUsers.id, payload.sub), eq(s.adminUsers.tenantId, tenantId)));
    if (!u || payload.pv !== passwordStamp(u.passwordHash)) return null;
    return { id: u.id, tenantId: u.tenantId, name: u.name, email: u.email, role: u.role };
  } catch {
    return null;
  }
}

/** Use at the top of every admin page and admin server action. */
export async function requireAdmin(roles: Role[] = ["owner", "manager", "cashier", "kitchen"]): Promise<AdminUser> {
  const user = await getAdmin();
  if (!user) redirect("/admin/login");
  if (!roles.includes(user.role)) redirect("/admin?denied=1");
  return user;
}

export const MANAGERS: Role[] = ["owner", "manager"];
/** Who can take orders and payments at the counter. */
export const COUNTER: Role[] = ["owner", "manager", "cashier"];
