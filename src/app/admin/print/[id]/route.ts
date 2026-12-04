import { getAdmin } from "@/lib/auth";
import { getOrderById } from "@/lib/orders";
import { getSettings } from "@/lib/data";
import { printPayload } from "@/lib/printing/payload";

/** Print data for one order (kitchen ticket and receipt), for any signed-in team member's printer. */
export async function GET(_req: Request, ctx: RouteContext<"/admin/print/[id]">) {
  const user = await getAdmin();
  if (!user) return Response.json({ error: "Please sign in again." }, { status: 401 });
  const { id } = await ctx.params;
  if (!/^[0-9a-f-]{36}$/i.test(id)) return Response.json({ error: "Not found" }, { status: 404 });
  const [found, settings] = await Promise.all([getOrderById(user.tenantId, id), getSettings()]);
  if (!found) return Response.json({ error: "Not found" }, { status: 404 });
  return Response.json(printPayload(found.order, found.items, settings), { headers: { "Cache-Control": "private, no-store" } });
}
