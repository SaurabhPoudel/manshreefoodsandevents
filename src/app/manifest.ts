import type { MetadataRoute } from "next";
import { getSettings } from "@/lib/data";

export default async function manifest(): Promise<MetadataRoute.Manifest> {
  const s = await getSettings();
  return {
    name: s.brand.name,
    short_name: s.brand.shortName,
    description: s.brand.description,
    start_url: "/",
    display: "standalone",
    background_color: s.brand.colors.background,
    theme_color: s.brand.colors.primary,
    icons: [
      { src: "/brand/logo.png", sizes: "512x512", type: "image/png", purpose: "any" },
      { src: "/brand/maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}
