import { and, eq } from "drizzle-orm";
import { db, schema as s } from "@/db";
import { getAdmin } from "@/lib/auth";

/** Bill photos and PDFs: only the business owner can open them, and they are never cached publicly. */
export async function GET(_req: Request, ctx: RouteContext<"/admin/finance/files/[id]">) {
  const user = await getAdmin();
  if (!user || user.role !== "owner") return new Response("Not found", { status: 404 });
  const { id } = await ctx.params;
  if (!/^[0-9a-f-]{36}$/i.test(id)) return new Response("Not found", { status: 404 });
  const [row] = await db()
    .select()
    .from(s.expenseFiles)
    .where(and(eq(s.expenseFiles.tenantId, user.tenantId), eq(s.expenseFiles.id, id)));
  if (!row) return new Response("Not found", { status: 404 });
  const isPdf = row.mime === "application/pdf";
  const safeName = row.name.replace(/[^\w.\- ]+/g, "_").slice(0, 120) || "bill";
  return new Response(new Uint8Array(row.bytes), {
    headers: {
      "Content-Type": row.mime,
      "Content-Length": String(row.size),
      "Content-Disposition": `${isPdf ? "attachment" : "inline"}; filename="${safeName}"`,
      "Cache-Control": "private, no-store",
      "X-Content-Type-Options": "nosniff",
      // PDFs download (a sandboxed inline PDF breaks the browser viewer); images open in a locked-down frame.
      ...(isPdf ? {} : { "Content-Security-Policy": "default-src 'none'; img-src 'self'; style-src 'unsafe-inline'; sandbox" }),
      "Cross-Origin-Resource-Policy": "same-origin",
    },
  });
}
