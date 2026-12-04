import type { Metadata } from "next";
import { Suspense } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ChevronRight, Clock, Truck } from "lucide-react";
import { getDish, getMenu, getSettings } from "@/lib/data";
import { DishVisual } from "@/components/site/dish-visual";
import { DishBadges, DishCard } from "@/components/site/dish-card";
import { AddToCart } from "@/components/cart/add-to-cart";
import { JsonLd, breadcrumbJsonLd, menuItemJsonLd } from "@/lib/seo";
import { npr } from "@/lib/format";

export async function generateStaticParams() {
  const { items } = await getMenu();
  return items.length ? items.map((d) => ({ slug: d.slug })) : [{ slug: "__placeholder__" }];
}

export async function generateMetadata({ params }: PageProps<"/menu/[slug]">): Promise<Metadata> {
  const { slug } = await params;
  const found = await getDish(slug);
  if (!found) return { title: "Dish not found" };
  const { dish } = found;
  const settings = await getSettings();
  const title = `${dish.name}${dish.nameNe ? ` (${dish.nameNe})` : ""}, order online in ${settings.contact.city}`;
  return {
    title,
    description: `${dish.description} ${npr(dish.price)} per ${dish.unit}. Delivered across ${settings.contact.city} by ${settings.brand.name}.`,
    alternates: { canonical: `/menu/${dish.slug}` },
    openGraph: { title, description: dish.description, images: dish.imageUrl ? [dish.imageUrl] : undefined },
  };
}

export default function DishPage(props: PageProps<"/menu/[slug]">) {
  // The slug is URL data, so the page streams inside Suspense; known dishes are still prerendered.
  return (
    <Suspense fallback={<div className="container-x min-h-[60vh] py-10" aria-busy="true" />}>
      <DishView {...props} />
    </Suspense>
  );
}

async function DishView({ params }: PageProps<"/menu/[slug]">) {
  const { slug } = await params;
  const [found, menu, settings] = await Promise.all([getDish(slug), getMenu(), getSettings()]);
  if (!found) notFound();
  const { dish, category } = found;
  const related = menu.items.filter((d) => d.categoryId === dish.categoryId && d.id !== dish.id && d.isAvailable).slice(0, 4);

  return (
    <div className="container-x py-10">
      <JsonLd
        data={[
          { "@context": "https://schema.org", ...menuItemJsonLd(dish) },
          breadcrumbJsonLd([
            { name: "Home", path: "/" },
            { name: "Menu", path: "/menu" },
            { name: dish.name, path: `/menu/${dish.slug}` },
          ]),
        ]}
      />
      <nav aria-label="Breadcrumb" className="flex items-center gap-1 text-sm text-ink-500">
        <Link href="/" className="hover:text-maroon-600">
          Home
        </Link>
        <ChevronRight className="h-4 w-4" />
        <Link href="/menu" className="hover:text-maroon-600">
          Menu
        </Link>
        {category && (
          <>
            <ChevronRight className="h-4 w-4" />
            <Link href={`/menu#${category.slug}`} className="hover:text-maroon-600">
              {category.name}
            </Link>
          </>
        )}
      </nav>

      <div className="mt-8 grid gap-10 lg:grid-cols-2 lg:gap-16">
        <DishVisual name={dish.name} imageUrl={dish.imageUrl} priority className="aspect-square rounded-[2rem] shadow-lift" sizes="(min-width: 1024px) 50vw, 100vw" />
        <div className="flex flex-col justify-center">
          <DishBadges dish={dish} />
          <h1 className="h-display mt-4 text-4xl sm:text-5xl">{dish.name}</h1>
          {dish.nameNe && <p className="mt-1 font-nepali text-2xl text-ink-500">{dish.nameNe}</p>}
          <p className="mt-4 font-display text-3xl font-semibold text-maroon-700">
            {npr(dish.price)} <span className="text-base font-normal text-ink-500">/ {dish.unit}</span>
          </p>
          <p className="mt-6 text-lg leading-relaxed text-ink-700">{dish.description}</p>
          <div className="mt-8">
            <AddToCart dish={dish} size="lg" />
          </div>
          <ul className="mt-8 space-y-2 text-sm text-ink-500">
            <li className="flex items-center gap-2">
              <Truck className="h-4 w-4 text-brass-500" /> Doorstep delivery across {settings.contact.city}, or pick up from our kitchen
            </li>
            <li className="flex items-center gap-2">
              <Clock className="h-4 w-4 text-brass-500" /> Same-day orders before {settings.ordering.sameDayCutoff}, or schedule up to {settings.ordering.maxDaysAhead} days ahead
            </li>
          </ul>
        </div>
      </div>

      {related.length > 0 && (
        <section className="mt-24" aria-labelledby="related">
          <h2 id="related" className="h-display text-3xl">
            You may also like
          </h2>
          <div className="mt-6 grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
            {related.map((d) => (
              <DishCard key={d.id} dish={d} />
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
