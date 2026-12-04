import type { Metadata } from "next";
import Link from "next/link";
import { Building2, Flower2, Heart, Users } from "lucide-react";
import { getMenu, getSettings } from "@/lib/data";
import { DishCard } from "@/components/site/dish-card";
import { telHref, waLink } from "@/lib/format";
import { CateringRequestForm } from "./request-form";

export const metadata: Metadata = {
  title: "Catering & events in Pokhara",
  description:
    "Newari and Nepali catering in Pokhara for weddings, Bratabandha, pasni, office parties, puja and festivals. Party orders by the kg and custom menus.",
  alternates: { canonical: "/catering" },
};

export default async function CateringPage() {
  const [{ contact, catering }, menu] = await Promise.all([getSettings(), getMenu()]);
  const party = menu.items.filter((d) => menu.categories.find((c) => c.id === d.categoryId)?.slug === "party-bulk");
  const quoteText = "Namaste! I'd like a catering quote. Event date: , guests: , venue: ";
  return (
    <div>
      <section className="bg-maroon-700 text-cream-100">
        <div className="container-x py-20 text-center">
          <p className="eyebrow text-brass-300">Catering &amp; events</p>
          <h1 className="mt-3 font-display text-4xl font-semibold text-cream-50 sm:text-6xl">Your celebration, our kitchen</h1>
          <p className="mx-auto mt-5 max-w-2xl text-lg text-cream-200/80">
            Tell us the date, the guests and the mood. We plan the menu with you, cook everything fresh and deliver it hot and on time.
          </p>
          <div className="mt-8 flex flex-wrap justify-center gap-3">
            <a href="#request" className="btn-brass px-8 py-4 text-base">
              Request a quote
            </a>
            <a href={waLink(contact.whatsapp, quoteText)} className="btn border border-cream-50/30 px-8 py-4 text-base text-cream-50 hover:bg-cream-50/10">
              WhatsApp us
            </a>
            <a href={telHref(contact.phones[0])} className="btn border border-cream-50/30 px-8 py-4 text-base text-cream-50 hover:bg-cream-50/10">
              Call {contact.phones[0]}
            </a>
          </div>
        </div>
      </section>
      <section className="container-x py-20">
        <ul className="grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
          {[
            { icon: Heart, t: "Weddings & rites", d: "Bratabandha, pasni, bihe and family functions." },
            { icon: Building2, t: "Office & corporate", d: "Lunch boxes, team parties and festival celebrations." },
            { icon: Flower2, t: "Puja & festivals", d: "Dashain, Tihar, Yomari Punhi and household puja." },
            { icon: Users, t: "Private parties", d: "Birthdays, reunions and get-togethers, big or small." },
          ].map((e) => (
            <li key={e.t} className="card p-6">
              <e.icon className="h-8 w-8 text-brass-500" />
              <h2 className="mt-4 font-display text-xl font-semibold text-maroon-800">{e.t}</h2>
              <p className="mt-2 text-sm text-ink-500">{e.d}</p>
            </li>
          ))}
        </ul>
      </section>
      <section id="request" className="container-x scroll-mt-28 pb-16">
        <h2 className="h-display text-3xl">Request a quote</h2>
        <p className="mt-2 max-w-2xl text-ink-500">Tell us about your event. We&apos;ll send a written quote with the menu and price, and a link to accept it.</p>
        <div className="mt-6">
          <CateringRequestForm
            eventTypes={catering.eventTypes}
            minGuests={catering.minGuests}
            dishes={[...party, ...menu.items.filter((d) => d.isBestseller || d.isFestival)].map((d) => d.name).filter((n, i, a) => a.indexOf(n) === i).slice(0, 18)}
          />
        </div>
      </section>
      {party.length > 0 && (
        <section className="container-x pb-10">
          <h2 className="h-display text-3xl">Event menus</h2>
          <p className="mt-2 text-ink-500">Per-person menus for parties and events. Order online with the number of guests as the quantity, or request a quote for a custom menu.</p>
          <div className="mt-6 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {party.map((d) => (
              <DishCard key={d.id} dish={d} />
            ))}
          </div>
          <Link href="/menu" className="btn-ghost mt-8">
            See the full menu
          </Link>
        </section>
      )}
    </div>
  );
}
