import Link from "next/link";
import { Clock, MapPin, Phone } from "lucide-react";
import { getSettings } from "@/lib/data";
import { Logo, Pagoda } from "./motifs";
import { telHref, waLink } from "@/lib/format";

export async function Footer() {
  const { brand, contact, hours, social } = await getSettings();
  const socials = [
    { href: social.tiktok, label: "TikTok" },
    { href: social.instagram, label: "Instagram" },
    { href: social.facebook, label: "Facebook" },
  ].filter((s) => s.href);
  return (
    <footer className="relative mt-24 overflow-hidden bg-maroon-800 text-cream-200">
      <Pagoda className="pointer-events-none absolute -right-10 -bottom-10 h-80 w-80 text-cream-50/5" />
      <div className="container-x relative grid gap-12 py-16 md:grid-cols-4">
        <div className="md:col-span-2">
          <div className="flex items-center gap-3">
            <Logo name={brand.name} logoUrl={brand.logoUrl} />
            <span className="font-display text-2xl font-semibold text-cream-50">{brand.name}</span>
          </div>
          <p className="mt-4 max-w-md text-sm leading-relaxed text-cream-200/80">{brand.description}</p>
          <p className="mt-4 font-nepali text-lg text-brass-300">{brand.taglineNe}</p>
          <p className="mt-1 font-display text-lg text-cream-50 italic">{brand.tagline}</p>
        </div>
        <div className="space-y-3 text-sm">
          <h2 className="eyebrow text-brass-300">Visit &amp; order</h2>
          <p className="flex gap-2">
            <MapPin className="h-4 w-4 shrink-0 text-brass-300" />
            <a href={contact.mapUrl} className="hover:text-cream-50">
              {contact.address}
            </a>
          </p>
          {contact.phones.map((p) => (
            <p key={p} className="flex gap-2">
              <Phone className="h-4 w-4 shrink-0 text-brass-300" />
              <a href={telHref(p)} className="hover:text-cream-50">
                {p}
              </a>
            </p>
          ))}
          {hours.map((h) => (
            <p key={h.days} className="flex gap-2">
              <Clock className="h-4 w-4 shrink-0 text-brass-300" />
              {h.days}, {h.open} to {h.close}
            </p>
          ))}
          <a href={waLink(contact.whatsapp)} className="inline-block font-semibold text-brass-300 hover:text-brass-200">
            Chat on WhatsApp
          </a>
        </div>
        <div className="space-y-3 text-sm">
          <h2 className="eyebrow text-brass-300">Explore</h2>
          <ul className="space-y-2">
            {[
              ["/menu", "Full menu"],
              ["/catering", "Catering & events"],
              ["/about", "Our story"],
              ["/faq", "FAQ"],
              ["/contact", "Delivery areas & contact"],
            ].map(([href, label]) => (
              <li key={href}>
                <Link href={href} className="hover:text-cream-50">
                  {label}
                </Link>
              </li>
            ))}
          </ul>
          {socials.length > 0 && (
            <div className="flex gap-4 pt-2">
              {socials.map((s) => (
                <a key={s.label} href={s.href} target="_blank" rel="noopener noreferrer" className="font-semibold text-brass-300 hover:text-brass-200">
                  {s.label}
                </a>
              ))}
            </div>
          )}
        </div>
      </div>
      <div className="border-t border-cream-50/10">
        <div className="container-x flex flex-col gap-2 py-6 text-xs text-cream-200/60 sm:flex-row sm:justify-between">
          <p>
            © {brand.name}, {contact.city}
          </p>
          <p>Pay with Khalti, eSewa or cash on delivery</p>
        </div>
      </div>
    </footer>
  );
}
