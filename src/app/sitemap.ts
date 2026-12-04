import type { MetadataRoute } from "next";
import { getMenu } from "@/lib/data";
import { siteUrl } from "@/lib/format";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const { items } = await getMenu();
  const pages = ["", "/menu", "/catering", "/about", "/faq", "/contact"].map((p) => ({
    url: siteUrl(p),
    changeFrequency: p === "" || p === "/menu" ? ("daily" as const) : ("monthly" as const),
    priority: p === "" ? 1 : p === "/menu" ? 0.9 : 0.6,
  }));
  return [
    ...pages,
    ...items.map((d) => ({ url: siteUrl(`/menu/${d.slug}`), changeFrequency: "weekly" as const, priority: 0.7 })),
  ];
}
