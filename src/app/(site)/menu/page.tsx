import type { Metadata } from "next";
import { getMenu, getSettings } from "@/lib/data";
import { MenuBrowser } from "@/components/site/menu-browser";
import { JsonLd, breadcrumbJsonLd, menuJsonLd } from "@/lib/seo";

export async function generateMetadata(): Promise<Metadata> {
  const { brand, contact } = await getSettings();
  return {
    title: "Menu",
    description: `Full ${brand.name} menu with prices, festival specials and party orders. Order online for delivery or pickup in ${contact.city}.`,
    alternates: { canonical: "/menu" },
  };
}

export default async function MenuPage() {
  const [settings, { categories, items }] = await Promise.all([getSettings(), getMenu()]);
  return (
    <div className="container-x pb-10">
      <JsonLd data={[menuJsonLd(settings, categories, items), breadcrumbJsonLd([{ name: "Home", path: "/" }, { name: "Menu", path: "/menu" }])]} />
      <header className="py-12 text-center sm:py-16">
        <p className="eyebrow">Order online</p>
        <h1 className="h-display mt-3 text-4xl sm:text-6xl">Our menu</h1>
        <p className="mx-auto mt-4 max-w-2xl text-lg text-ink-500">
          Cooked fresh to order in Pokhara. Add dishes to your order, pick a delivery time and pay with Khalti, eSewa or cash.
        </p>
      </header>
      <MenuBrowser categories={categories} items={items} />
    </div>
  );
}
