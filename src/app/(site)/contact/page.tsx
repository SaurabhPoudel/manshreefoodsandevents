import type { Metadata } from "next";
import { Clock, MapPin, MessageCircle, Phone } from "lucide-react";
import { getSettings, getZones } from "@/lib/data";
import { npr, telHref, waLink } from "@/lib/format";

export async function generateMetadata(): Promise<Metadata> {
  const { brand, contact } = await getSettings();
  return {
    title: "Contact & delivery areas",
    description: `Call, WhatsApp or order online. Delivery areas and fees across ${contact.city}, opening hours and order cut-off times for ${brand.name}.`,
    alternates: { canonical: "/contact" },
  };
}

export default async function ContactPage() {
  const [{ contact, hours, ordering }, zones] = await Promise.all([getSettings(), getZones()]);
  return (
    <div className="container-x py-16">
      <p className="eyebrow text-center">Get in touch</p>
      <h1 className="h-display mt-3 text-center text-4xl sm:text-5xl">Contact &amp; delivery</h1>
      <div className="mt-12 grid gap-8 lg:grid-cols-2">
        <div className="card space-y-5 p-8">
          <h2 className="font-display text-2xl font-semibold text-maroon-800">Talk to us</h2>
          {contact.phones.map((p) => (
            <a key={p} href={telHref(p)} className="flex items-center gap-3 text-lg text-ink-700 hover:text-maroon-600">
              <Phone className="h-5 w-5 text-brass-500" /> {p}
            </a>
          ))}
          <a href={waLink(contact.whatsapp, "Namaste! I have a question.")} className="flex items-center gap-3 text-lg text-ink-700 hover:text-maroon-600">
            <MessageCircle className="h-5 w-5 text-brass-500" /> WhatsApp us
          </a>
          <a href={contact.mapUrl} className="flex items-center gap-3 text-lg text-ink-700 hover:text-maroon-600">
            <MapPin className="h-5 w-5 text-brass-500" /> {contact.address}
          </a>
          {hours.map((h) => (
            <p key={h.days} className="flex items-center gap-3 text-lg text-ink-700">
              <Clock className="h-5 w-5 text-brass-500" /> {h.days}, {h.open} to {h.close}
            </p>
          ))}
          <p className="rounded-2xl bg-cream-100 p-4 text-sm text-ink-500">
            Same-day orders close at {ordering.sameDayCutoff}. Party and festival orders: please order at least a day ahead.
          </p>
        </div>
        <div className="card p-8">
          <h2 className="font-display text-2xl font-semibold text-maroon-800">Delivery areas</h2>
          <table className="mt-5 w-full text-left text-sm">
            <thead className="text-ink-500">
              <tr>
                <th className="py-2 font-medium">Area</th>
                <th className="py-2 font-medium">Delivery fee</th>
                <th className="py-2 font-medium">Minimum order</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-cream-200">
              {zones.map((z) => (
                <tr key={z.id}>
                  <td className="py-3 text-ink-900">{z.name}</td>
                  <td className="py-3 font-semibold text-maroon-700">{npr(z.fee)}</td>
                  <td className="py-3 text-ink-700">{z.minOrder ? npr(z.minOrder) : "None"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
