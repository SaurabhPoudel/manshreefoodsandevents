import type { Metadata, Viewport } from "next";
import { Fraunces, Inter, Mukta } from "next/font/google";
import { getSettings } from "@/lib/data";
import { siteUrl } from "@/lib/format";
import "./globals.css";

const fraunces = Fraunces({ variable: "--font-fraunces", subsets: ["latin"], display: "swap" });
const inter = Inter({ variable: "--font-inter", subsets: ["latin"], display: "swap" });
const mukta = Mukta({ variable: "--font-mukta", subsets: ["devanagari", "latin"], weight: ["400", "600"], display: "swap" });

export async function generateMetadata(): Promise<Metadata> {
  const s = await getSettings();
  return {
    metadataBase: new URL(siteUrl("/")),
    title: { default: s.seo.title, template: `%s | ${s.brand.name}` },
    description: s.seo.description,
    keywords: s.seo.keywords,
    applicationName: s.brand.name,
    alternates: { canonical: "/" },
    openGraph: {
      type: "website",
      siteName: s.brand.name,
      title: s.seo.title,
      description: s.seo.description,
      locale: "en_NP",
      url: "/",
    },
    twitter: { card: "summary_large_image", title: s.seo.title, description: s.seo.description },
    robots: { index: true, follow: true, "max-image-preview": "large" },
    formatDetection: { telephone: true },
  };
}

export const viewport: Viewport = {
  themeColor: "#7a1f1f",
  width: "device-width",
  initialScale: 1,
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className={`${fraunces.variable} ${inter.variable} ${mukta.variable}`}>
      <body className="min-h-dvh">{children}</body>
    </html>
  );
}
