import type { MetadataRoute } from "next";
import { siteUrl } from "@/lib/format";

/** Search engines and AI assistants are welcome on public pages; private areas stay closed. */
export default function robots(): MetadataRoute.Robots {
  const disallow = ["/admin", "/api", "/checkout", "/order", "/pay", "/receipt", "/quote", "/unsubscribe"];
  return {
    rules: [
      { userAgent: "*", allow: "/", disallow },
      ...["GPTBot", "OAI-SearchBot", "ChatGPT-User", "ClaudeBot", "Claude-SearchBot", "Claude-User", "PerplexityBot", "Google-Extended", "Applebot-Extended", "Bingbot"].map(
        (userAgent) => ({ userAgent, allow: "/", disallow }),
      ),
    ],
    sitemap: siteUrl("/sitemap.xml"),
    host: siteUrl(),
  };
}
