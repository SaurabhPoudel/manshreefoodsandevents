import { and, eq } from "drizzle-orm";
import { getTenantId } from "@/lib/data";
import { db, schema as s } from "@/db";

/** Serves uploaded images from the database with long-lived caching (ids are immutable). */
export async function GET(_req: Request, ctx: RouteContext<"/media/[id]">) {
  const { id } = await ctx.params;
  if (!/^[0-9a-f-]{36}$/i.test(id)) return new Response("Not found", { status: 404 });
  const tenantId = await getTenantId();
  if (!tenantId) return new Response("Not found", { status: 404 });
  const [row] = await db()
    .select()
    .from(s.media)
    .where(and(eq(s.media.tenantId, tenantId), eq(s.media.id, id)));
  if (row && !/^image\/(jpeg|png|gif|webp|avif)$/.test(row.mime)) return new Response("Not found", { status: 404 });
  if (!row) return new Response("Not found", { status: 404 });
  return new Response(new Uint8Array(row.bytes), {
    headers: {
      "Content-Type": row.mime,
      "Content-Length": String(row.size),
      "Cache-Control": "public, max-age=31536000, immutable",
      "X-Content-Type-Options": "nosniff",
      "Content-Security-Policy": "default-src 'none'; style-src 'unsafe-inline'; sandbox",
      "Cross-Origin-Resource-Policy": "same-origin",
    },
  });
}
