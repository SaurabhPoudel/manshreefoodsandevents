import type { Metadata } from "next";
import Link from "next/link";
import { getSettings } from "@/lib/data";
import { Ankhijhyal, Divider, Pagoda } from "@/components/site/motifs";

export async function generateMetadata(): Promise<Metadata> {
  const { brand, contact } = await getSettings();
  return {
    title: "Our story",
    description: `${brand.name} cooks traditional recipes to order in ${contact.city}, for everyday meals, festivals and family celebrations.`,
    alternates: { canonical: "/about" },
  };
}

export default async function AboutPage() {
  const { brand, home } = await getSettings();
  return (
    <div className="container-x py-16">
      <div className="grid items-center gap-12 lg:grid-cols-2">
        <div>
          <p className="eyebrow">Our story</p>
          <h1 className="h-display mt-3 text-4xl sm:text-6xl">Taste, warmth and tradition</h1>
          <p className="mt-3 font-nepali text-2xl text-brass-600">{brand.taglineNe}</p>
          <p className="mt-8 text-lg leading-relaxed text-ink-700">{home.story}</p>
          <Divider className="mt-10 justify-start" />
          <div className="mt-10 grid gap-6 sm:grid-cols-3">
            {[
              ["Traditional", "Recipes and spices passed down through Newari kitchens."],
              ["Made to order", "Nothing sits waiting. We cook when you order."],
              ["Hygienic", "Small batches, clean kitchen, careful packing."],
            ].map(([t, d]) => (
              <div key={t}>
                <h2 className="font-display text-xl font-semibold text-maroon-700">{t}</h2>
                <p className="mt-1 text-sm text-ink-500">{d}</p>
              </div>
            ))}
          </div>
          <Link href="/menu" className="btn-primary mt-10">
            Taste it for yourself
          </Link>
        </div>
        <div className="relative mx-auto aspect-square w-full max-w-md rounded-[2rem] bg-maroon-700 p-10 shadow-lift">
          <div className="pattern-lattice absolute inset-0 rounded-[2rem] opacity-30" />
          <Ankhijhyal className="absolute inset-8 text-brass-300/30" />
          <Pagoda className="relative mx-auto h-full w-3/4 text-brass-200" />
        </div>
      </div>
    </div>
  );
}
