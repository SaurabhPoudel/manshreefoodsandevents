import "server-only";
import { headers } from "next/headers";

/**
 * Small in-memory fixed-window rate limiter. The site runs as one Node process on Hostinger,
 * so memory is shared by every request. If it ever runs on several servers, move this to the database or Redis.
 */
type Bucket = { count: number; resetAt: number };
const store = (globalThis as unknown as { __rl?: Map<string, Bucket> }).__rl ?? new Map<string, Bucket>();
(globalThis as unknown as { __rl?: Map<string, Bucket> }).__rl = store;

let lastSweep = 0;
function sweep(now: number) {
  if (now - lastSweep < 60_000) return;
  lastSweep = now;
  for (const [k, b] of store) if (b.resetAt <= now) store.delete(k);
}

/** Counts one hit against `key`. Returns ok=false once more than `limit` hits land inside `windowMs`. */
export function hit(key: string, limit: number, windowMs: number, now = Date.now()) {
  sweep(now);
  let b = store.get(key);
  if (!b || b.resetAt <= now) {
    b = { count: 0, resetAt: now + windowMs };
    store.set(key, b);
  }
  b.count++;
  return { ok: b.count <= limit, retryAfterSec: Math.max(1, Math.ceil((b.resetAt - now) / 1000)) };
}

/** Clears a key, e.g. after a successful login. */
export function reset(key: string) {
  store.delete(key);
}

/** Test helper. */
export function _resetAll() {
  store.clear();
}

/** Best-effort client IP. Hostinger's proxy sets X-Forwarded-For; the first entry is the visitor. */
export async function clientIp(): Promise<string> {
  const h = await headers();
  const fwd = h.get("x-forwarded-for")?.split(",")[0]?.trim();
  return (fwd || h.get("x-real-ip") || "unknown").slice(0, 64);
}
