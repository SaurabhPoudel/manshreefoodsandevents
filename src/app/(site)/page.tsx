import Link from "next/link";
import { ArrowRight, Bike, CalendarCheck, ChefHat, Clock, MapPin, PartyPopper, Quote, Star, UtensilsCrossed } from "lucide-react";
import { getFaqs, getMenu, getSettings, getTestimonials, getZones } from "@/lib/data";
import { DishCard } from "@/components/site/dish-card";
import { DishVisual } from "@/components/site/dish-visual";
import { SectionHeading } from "@/components/site/section-heading";
import { Ankhijhyal, Divider, Pagoda } from "@/components/site/motifs";
import { JsonLd, faqJsonLd, restaurantJsonLd } from "@/lib/seo";
import { npr } from "@/lib/format";

export default async function HomePage() {
  const [settings, menu, testimonials, zones, faqs] = await Promise.all([
    getSettings(),
    getMenu(),
    getTestimonials(),
    getZones(),
    getFaqs(),
  ]);
  const { home, brand, hours } = settings;
  const bestsellers = menu.items.filter((d) => d.isBestseller && d.isAvailable).slice(0, 4);
  const showcase = bestsellers.length ? bestsellers : menu.items.slice(0, 4);
  const festival = menu.items.filter((d) => d.isFestival).slice(0, 6);
  const hero = showcase[0];

  return (
    <>
      <JsonLd data={[restaurantJsonLd(settings, { testimonials }), faqJsonLd(faqs)]} />

      {/* Hero */}
      <section className="relative overflow-hidden">
        <div className="pattern-lattice absolute inset-0 opacity-60" aria-hidden />
        <div className="absolute -top-40 -right-40 h-[520px] w-[520px] rounded-full bg-brass-200/40 blur-3xl" aria-hidden />
        <div className="container-x relative grid items-center gap-12 py-14 sm:py-20 lg:grid-cols-[1.1fr_0.9fr] lg:py-24">
          <div className="animate-rise">
            <p className="eyebrow">{home.heroEyebrow}</p>
            <h1 className="h-display mt-4 text-4xl leading-[1.05] sm:text-5xl lg:text-6xl xl:text-7xl">{home.heroTitle}</h1>
            <p className="mt-6 max-w-xl text-lg leading-relaxed text-ink-500">{home.heroSubtitle}</p>
            <div className="mt-8 flex flex-wrap gap-3">
              <Link href="/menu" className="btn-primary px-8 py-4 text-base">
                <UtensilsCrossed className="h-5 w-5" /> Order food
              </Link>
              <Link href="/catering" className="btn-ghost px-8 py-4 text-base">
                <PartyPopper className="h-5 w-5" /> Plan an event
              </Link>
            </div>
            {settings.ordering.notice && (
              <p className="mt-6 inline-block rounded-full bg-brass-100 px-4 py-2 text-sm font-medium text-brass-600">{settings.ordering.notice}</p>
            )}
            <dl className="mt-10 grid max-w-xl grid-cols-3 gap-4 border-t border-maroon-900/10 pt-6">
              {home.stats.map((s) => (
                <div key={s.label}>
                  <dt className="sr-only">{s.label}</dt>
                  <dd className="font-display text-2xl font-semibold text-maroon-700 sm:text-3xl">{s.value}</dd>
                  <dd className="mt-1 text-xs leading-snug text-ink-500 sm:text-sm">{s.label}</dd>
                </div>
              ))}
            </dl>
          </div>

          <div className="relative mx-auto w-full max-w-md animate-rise [animation-delay:150ms] lg:max-w-none">
            <div className="relative aspect-[4/5] overflow-hidden rounded-[2rem] bg-maroon-700 shadow-lift">
              {home.heroImage ? (
                <DishVisual name={brand.name} imageUrl={home.heroImage} priority className="absolute inset-0" sizes="(min-width: 1024px) 40vw, 90vw" />
              ) : (
                <>
                  <div className="pattern-lattice absolute inset-0 opacity-30" />
                  <div className="absolute inset-x-0 top-8 mx-auto aspect-square w-[78%] rounded-full bg-cream-50/10 blur-2xl" aria-hidden />
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={brand.logoUrl || "/brand/logo.webp"}
                    alt={`${brand.name} emblem`}
                    width={512}
                    height={512}
                    fetchPriority="high"
                    className="absolute inset-x-0 top-8 mx-auto w-[74%] drop-shadow-[0_20px_40px_rgba(0,0,0,0.35)]"
                  />
                  <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-maroon-900 via-maroon-900/70 to-transparent p-8 pt-24 pb-20 text-center">
                    <p className="font-display text-xl text-cream-100 italic">{brand.tagline}</p>
                  </div>
                </>
              )}
            </div>
            {hero && (
              <Link
                href={`/menu/${hero.slug}`}
                className="card absolute -bottom-6 -left-4 flex items-center gap-4 p-4 pr-6 transition hover:shadow-lift sm:-left-10"
              >
                <span className="grid h-12 w-12 place-items-center rounded-full bg-brass-100 text-brass-600">
                  <Star className="h-6 w-6 fill-current" />
                </span>
                <span>
                  <span className="block text-xs font-semibold tracking-wide text-brass-600 uppercase">Most loved</span>
                  <span className="block font-display text-lg font-semibold text-maroon-800">{hero.name}</span>
                  <span className="block text-sm text-ink-500">{npr(hero.price)}</span>
                </span>
              </Link>
            )}
          </div>
        </div>
      </section>

      {/* Bestsellers */}
      <section className="container-x py-20" aria-labelledby="bestsellers">
        <div className="flex flex-col items-start justify-between gap-6 sm:flex-row sm:items-end">
          <SectionHeading eyebrow="Pokhara's favourites" title="Our bestsellers" align="left">
            The dishes our customers order again and again, made fresh every day.
          </SectionHeading>
          <Link href="/menu" className="btn-ghost shrink-0">
            Full menu <ArrowRight className="h-4 w-4" />
          </Link>
        </div>
        <h2 id="bestsellers" className="sr-only">
          Bestsellers
        </h2>
        <div className="mt-10 grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
          {showcase.map((d, i) => (
            <DishCard key={d.id} dish={d} priority={i < 2} />
          ))}
        </div>
      </section>

      {/* How it works */}
      <section className="bg-maroon-700 text-cream-100">
        <div className="container-x relative overflow-hidden py-20">
          <Ankhijhyal className="absolute -top-8 -right-8 h-48 w-48 text-cream-50/5" />
          <p className="eyebrow text-center text-brass-300">How it works</p>
          <h2 className="mt-3 text-center font-display text-4xl font-semibold text-cream-50 sm:text-5xl">{brand.tagline}</h2>
          <ol className="mt-14 grid gap-8 md:grid-cols-3">
            {[
              { icon: UtensilsCrossed, title: "You choose", text: "Pick from our daily menu, Newari specials or event menus. Order for now or schedule ahead." },
              { icon: ChefHat, title: "We cook", text: "Everything is made fresh to your order in small batches, with traditional Newari recipes." },
              { icon: Bike, title: "We deliver", text: "Warm and on time to your door anywhere in Pokhara, or pick up from our kitchen." },
            ].map((s, i) => (
              <li key={s.title} className="rounded-3xl border border-cream-50/10 bg-maroon-800/40 p-8">
                <span className="flex items-center gap-3">
                  <span className="grid h-12 w-12 place-items-center rounded-full bg-brass-500 text-maroon-900">
                    <s.icon className="h-6 w-6" />
                  </span>
                  <span className="font-display text-5xl text-cream-50/15">0{i + 1}</span>
                </span>
                <h3 className="mt-6 font-display text-2xl font-semibold text-cream-50">{s.title}</h3>
                <p className="mt-2 leading-relaxed text-cream-200/80">{s.text}</p>
              </li>
            ))}
          </ol>
        </div>
      </section>

      {/* Festival */}
      {festival.length > 0 && (
        <section className="container-x py-20" aria-labelledby="festival">
          <div className="overflow-hidden rounded-[2rem] bg-gradient-to-br from-brass-100 via-cream-50 to-maroon-50 p-8 ring-1 ring-brass-300/40 sm:p-12">
            <div className="grid gap-10 lg:grid-cols-[0.8fr_1.2fr] lg:items-center">
              <div>
                <p className="eyebrow">Newari specials</p>
                <h2 id="festival" className="h-display mt-3 text-3xl sm:text-4xl">
                  Newari feasts, made to order
                </h2>
                <p className="mt-4 leading-relaxed text-ink-500">
                  {festival
                    .slice(0, 4)
                    .map((d) => d.name)
                    .join(", ")}{" "}
                  and more for puja, family functions, guests and festivals. We take pre-orders, so book early for big days.
                </p>
                <Link href="/menu#newari-specials" className="btn-primary mt-6">
                  <CalendarCheck className="h-5 w-5" /> Pre-order now
                </Link>
              </div>
              <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3">
                {festival.map((d) => (
                  <li key={d.id}>
                    <Link href={`/menu/${d.slug}`} className="card block p-4 transition hover:-translate-y-0.5 hover:shadow-lift">
                      <span className="block font-display text-lg font-semibold text-maroon-800">{d.name}</span>
                      {d.nameNe && <span className="block font-nepali text-sm text-ink-500">{d.nameNe}</span>}
                      <span className="mt-2 block text-sm font-semibold text-brass-600">
                        {npr(d.price)} / {d.unit}
                      </span>
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </section>
      )}

      {/* Categories */}
      <section className="container-x pb-20" aria-labelledby="categories">
        <SectionHeading eyebrow="Explore the menu" title="Something for every craving" />
        <h2 id="categories" className="sr-only">
          Menu categories
        </h2>
        <ul className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
          {menu.categories.map((c) => (
            <li key={c.id}>
              <Link
                href={`/menu#${c.slug}`}
                className="group flex h-full flex-col rounded-3xl border border-maroon-900/10 bg-cream-50 p-6 transition hover:border-brass-400 hover:shadow-soft"
              >
                <span className="font-display text-xl font-semibold text-maroon-800">{c.name}</span>
                {c.nameNe && <span className="font-nepali text-sm text-ink-500">{c.nameNe}</span>}
                <span className="mt-3 line-clamp-3 text-sm text-ink-500">{c.description}</span>
                <span className="mt-auto inline-flex items-center gap-1 pt-4 text-sm font-semibold text-maroon-600">
                  View <ArrowRight className="h-4 w-4 transition group-hover:translate-x-1" />
                </span>
              </Link>
            </li>
          ))}
        </ul>
      </section>

      {/* Catering teaser */}
      <section className="relative overflow-hidden bg-cream-200/60">
        <div className="container-x grid items-center gap-12 py-20 lg:grid-cols-2">
          <div>
            <p className="eyebrow">Catering &amp; events</p>
            <h2 className="h-display mt-3 text-3xl sm:text-5xl">Feeding your family function, office party or puja</h2>
            <p className="mt-5 text-lg leading-relaxed text-ink-500">
              From 10 kg of chicken curry to a full Newari bhoj for 200 guests, we plan the menu with you, cook it fresh and deliver it on time.
            </p>
            <ul className="mt-6 space-y-3 text-ink-700">
              {["Weddings, Bratabandha and pasni", "Office lunches and parties", "Dashain, Tihar and family gatherings", "Custom menus and per-head pricing"].map((t) => (
                <li key={t} className="flex items-center gap-3">
                  <span className="h-2 w-2 rounded-full bg-brass-500" /> {t}
                </li>
              ))}
            </ul>
            <div className="mt-8 flex flex-wrap gap-3">
              <Link href="/catering" className="btn-primary">
                Get a catering quote <ArrowRight className="h-4 w-4" />
              </Link>
              <Link href="/menu#party-bulk" className="btn-ghost">
                See event menus
              </Link>
            </div>
          </div>
          <div className="relative hidden h-full min-h-80 lg:block">
            <Ankhijhyal className="absolute top-1/2 left-1/2 h-80 w-80 -translate-x-1/2 -translate-y-1/2 text-brass-400/50" />
            <Pagoda className="absolute top-1/2 left-1/2 h-48 w-48 -translate-x-1/2 -translate-y-1/2 text-maroon-600" />
          </div>
        </div>
      </section>

      {/* Testimonials */}
      {testimonials.length > 0 && (
        <section className="container-x py-20" aria-labelledby="love">
          <SectionHeading eyebrow="Customer love" title="Made with love, remembered by taste" />
          <h2 id="love" className="sr-only">
            Customer reviews
          </h2>
          <Divider className="mt-8" />
          <ul className="mt-10 grid gap-6 md:grid-cols-3">
            {testimonials.map((t) => (
              <li key={t.id} className="card relative p-8">
                <Quote className="absolute top-6 right-6 h-8 w-8 text-brass-200" />
                <div className="flex gap-0.5 text-brass-500" aria-label={`${t.rating} out of 5 stars`}>
                  {Array.from({ length: t.rating }).map((_, i) => (
                    <Star key={i} className="h-4 w-4 fill-current" />
                  ))}
                </div>
                <blockquote className="mt-4 leading-relaxed text-ink-700">“{t.text}”</blockquote>
                <p className="mt-5 text-sm font-semibold text-maroon-700">{t.name}</p>
                {t.source && <p className="text-xs text-ink-500">via {t.source}</p>}
              </li>
            ))}
          </ul>
        </section>
      )}

      {/* Delivery & hours */}
      <section className="container-x" aria-labelledby="delivery">
        <div className="grid gap-6 rounded-[2rem] bg-cream-50 p-8 shadow-soft ring-1 ring-maroon-900/5 sm:p-12 lg:grid-cols-3">
          <div>
            <p className="eyebrow">Delivery</p>
            <h2 id="delivery" className="h-display mt-3 text-3xl">
              Across Pokhara
            </h2>
            <p className="mt-3 text-ink-500">Choose a time that suits you. Same-day orders before {settings.ordering.sameDayCutoff}, pre-orders up to {settings.ordering.maxDaysAhead} days ahead.</p>
          </div>
          <ul className="grid grid-cols-1 gap-2 text-sm sm:grid-cols-2 lg:col-span-1">
            {zones.map((z) => (
              <li key={z.id} className="flex items-center justify-between gap-2 rounded-xl bg-cream-100 px-4 py-2.5">
                <span className="flex items-center gap-2 text-ink-700">
                  <MapPin className="h-4 w-4 text-brass-500" /> {z.name}
                </span>
                <span className="font-semibold text-maroon-700">{npr(z.fee)}</span>
              </li>
            ))}
          </ul>
          <div className="space-y-3">
            {hours.map((h) => (
              <p key={h.days} className="flex items-center gap-3 text-ink-700">
                <Clock className="h-5 w-5 text-brass-500" /> {h.days}: {h.open} to {h.close}
              </p>
            ))}
            <Link href="/contact" className="btn-ghost mt-2">
              Delivery details
            </Link>
          </div>
        </div>
      </section>
    </>
  );
}
