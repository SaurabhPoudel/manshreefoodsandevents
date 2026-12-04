import type { SiteSettings } from "@/lib/settings-schema";
import type { Category, Dish, Faq, Testimonial } from "@/lib/types";
import { siteUrl } from "@/lib/format";
import { REGION } from "@/lib/region";

type Json = Record<string, unknown>;

export function JsonLd({ data }: { data: Json | Json[] }) {
  return (
    <script
      type="application/ld+json"
      // JSON-LD must be inline; escape "<" so content can never close the script tag.
      dangerouslySetInnerHTML={{ __html: JSON.stringify(data).replace(/</g, "\\u003c") }}
    />
  );
}

const dayMap: Record<string, string[]> = {
  "every day": ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"],
};

export function restaurantJsonLd(s: SiteSettings, opts: { testimonials?: Testimonial[] } = {}): Json {
  const reviews = opts.testimonials ?? [];
  return {
    "@context": "https://schema.org",
    "@type": ["Restaurant", "FoodEstablishment", "LocalBusiness"],
    "@id": siteUrl("/#business"),
    name: s.brand.name,
    alternateName: s.brand.shortName,
    description: s.brand.description,
    slogan: s.brand.tagline,
    url: siteUrl("/"),
    logo: s.brand.logoUrl ? (s.brand.logoUrl.startsWith("http") ? s.brand.logoUrl : siteUrl(s.brand.logoUrl)) : siteUrl("/brand/logo.png"),
    image: s.home.heroImage || siteUrl("/opengraph-image"),
    telephone: s.contact.phones.map((p) => `+${REGION.phoneCountryCode}-${p}`),
    email: s.contact.email || undefined,
    servesCuisine: ["Newari", "Nepali"],
    priceRange: "$$", // budget-to-moderate, currency-neutral
    currenciesAccepted: REGION.currencyCode,
    paymentAccepted: "Cash, Khalti, eSewa",
    hasMenu: siteUrl("/menu"),
    acceptsReservations: false,
    address: {
      "@type": "PostalAddress",
      streetAddress: s.contact.address,
      addressLocality: s.contact.city,
      addressRegion: s.contact.region,
      addressCountry: s.contact.country,
    },
    geo: { "@type": "GeoCoordinates", latitude: s.contact.latitude, longitude: s.contact.longitude },
    areaServed: { "@type": "City", name: s.contact.city },
    openingHoursSpecification: s.hours.map((h) => ({
      "@type": "OpeningHoursSpecification",
      dayOfWeek: dayMap[h.days.toLowerCase()] ?? h.days,
      opens: h.open,
      closes: h.close,
    })),
    sameAs: [s.social.tiktok, s.social.instagram, s.social.facebook].filter(Boolean),
    potentialAction: {
      "@type": "OrderAction",
      target: { "@type": "EntryPoint", urlTemplate: siteUrl("/menu"), actionPlatform: ["https://schema.org/DesktopWebPlatform", "https://schema.org/MobileWebPlatform"] },
      deliveryMethod: ["http://purl.org/goodrelations/v1#DeliveryModeOwnFleet", "http://purl.org/goodrelations/v1#DeliveryModePickUp"],
    },
    ...(reviews.length
      ? {
          aggregateRating: {
            "@type": "AggregateRating",
            ratingValue: (reviews.reduce((a, r) => a + r.rating, 0) / reviews.length).toFixed(1),
            reviewCount: reviews.length,
          },
          review: reviews.map((r) => ({
            "@type": "Review",
            author: { "@type": "Person", name: r.name },
            reviewRating: { "@type": "Rating", ratingValue: r.rating, bestRating: 5 },
            reviewBody: r.text,
          })),
        }
      : {}),
  };
}

function dishOffer(d: Dish) {
  return {
    "@type": "Offer",
    price: d.price,
    priceCurrency: REGION.currencyCode,
    availability: d.isAvailable ? "https://schema.org/InStock" : "https://schema.org/PreOrder",
  };
}

export function menuItemJsonLd(d: Dish): Json {
  return {
    "@type": "MenuItem",
    "@id": siteUrl(`/menu/${d.slug}#item`),
    name: d.name,
    alternateName: d.nameNe ?? undefined,
    description: d.description,
    url: siteUrl(`/menu/${d.slug}`),
    image: d.imageUrl ?? undefined,
    offers: dishOffer(d),
    suitableForDiet: d.isVeg ? "https://schema.org/VegetarianDiet" : undefined,
  };
}

export function menuJsonLd(s: SiteSettings, categories: Category[], items: Dish[]): Json {
  return {
    "@context": "https://schema.org",
    "@type": "Menu",
    "@id": siteUrl("/menu#menu"),
    name: `${s.brand.name} menu`,
    inLanguage: ["en", "ne"],
    provider: { "@id": siteUrl("/#business") },
    hasMenuSection: categories.map((c) => ({
      "@type": "MenuSection",
      name: c.name,
      description: c.description ?? undefined,
      hasMenuItem: items.filter((i) => i.categoryId === c.id).map(menuItemJsonLd),
    })),
  };
}

export function faqJsonLd(faqs: Faq[]): Json {
  return {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: faqs.map((f) => ({
      "@type": "Question",
      name: f.question,
      acceptedAnswer: { "@type": "Answer", text: f.answer },
    })),
  };
}

export function breadcrumbJsonLd(items: { name: string; path: string }[]): Json {
  return {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: items.map((it, i) => ({ "@type": "ListItem", position: i + 1, name: it.name, item: siteUrl(it.path) })),
  };
}
