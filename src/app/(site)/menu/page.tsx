import type { Metadata } from "next";
import { getMenu, getSettings } from "@/lib/data";
import { MenuBrowser } from "@/components/site/menu-browser";
import { JsonLd, breadcrumbJsonLd, menuJsonLd } from "@/lib/seo";

export const metadata: Metadata = {
  title: "Menu: Newari food, festival rotis and party orders",
  description:
    "Full Manshree menu with prices: Chicken and Buff Choila, Haluwa Swari, Sel Roti, Khuwa Yomari, festival rotis and party orders by the kg. Order online for delivery in Pokhara.",
  alternates: { canonical: "/menu" },
};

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
