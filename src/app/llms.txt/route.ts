import { getFaqs, getMenu, getSettings, getZones } from "@/lib/data";
import { npr, siteUrl } from "@/lib/format";

/** A plain-text summary for AI assistants (llms.txt convention). */
export async function GET() {
  const [s, { categories, items }, zones, faqs] = await Promise.all([getSettings(), getMenu(), getZones(), getFaqs()]);
  const lines: string[] = [
    `# ${s.brand.name}`,
    "",
    `> ${s.brand.description}`,
    "",
    `- Location: ${s.contact.address}, Nepal`,
    `- Phone: ${s.contact.phones.join(", ")}`,
    `- WhatsApp: https://wa.me/${s.contact.whatsapp}`,
    `- Hours: ${s.hours.map((h) => `${h.days} ${h.open}-${h.close}`).join("; ")}`,
    `- Order online: ${siteUrl("/menu")}`,
    `- Catering and events: ${siteUrl("/catering")}`,
    "",
    "## Menu",
  ];
  for (const c of categories) {
    const list = items.filter((d) => d.categoryId === c.id && d.isAvailable);
    if (!list.length) continue;
    lines.push("", `### ${c.name}`);
    for (const d of list) lines.push(`- [${d.name}](${siteUrl(`/menu/${d.slug}`)}): ${npr(d.price)}${d.unit ? ` ${d.unit}` : ""}. ${d.description}`);
  }
  if (zones.length) {
    lines.push("", "## Delivery areas");
    for (const z of zones) lines.push(`- ${z.name}: delivery ${npr(z.fee)}${z.minOrder ? `, minimum order ${npr(z.minOrder)}` : ""}`);
  }
  if (faqs.length) {
    lines.push("", "## FAQ");
    for (const f of faqs) lines.push("", `**${f.question}**`, f.answer);
  }
  return new Response(lines.join("\n") + "\n", {
    headers: { "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "public, max-age=3600" },
  });
}
