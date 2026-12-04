import Link from "next/link";
import { getSettings } from "@/lib/data";
import { Logo } from "./motifs";
import { CartButton } from "@/components/cart/cart-drawer";
import { MobileNav } from "./mobile-nav";

export const navLinks = [
  { href: "/menu", label: "Menu" },
  { href: "/menu#festival-rotis", label: "Festival specials" },
  { href: "/catering", label: "Catering & events" },
  { href: "/about", label: "Our story" },
  { href: "/contact", label: "Contact" },
];

export async function Header() {
  const settings = await getSettings();
  const { brand } = settings;
  return (
    <header className="sticky top-0 z-40 border-b border-maroon-900/5 bg-cream-100/85 backdrop-blur-md">
      <div className="container-x flex h-18 items-center justify-between gap-4 py-3">
        <Link href="/" className="flex items-center gap-3" aria-label={`${brand.name} home`}>
          <Logo name={brand.name} logoUrl={brand.logoUrl} />
          <span className="leading-tight">
            <span className="block font-display text-xl font-semibold text-maroon-700">{brand.shortName}</span>
            <span className="block text-[10px] font-semibold tracking-[0.25em] text-brass-600 uppercase">Foods &amp; Events</span>
          </span>
        </Link>
        <nav aria-label="Main" className="hidden items-center gap-7 lg:flex">
          {navLinks.map((l) => (
            <Link key={l.href} href={l.href} className="text-sm font-medium text-ink-700 transition hover:text-maroon-600">
              {l.label}
            </Link>
          ))}
        </nav>
        <div className="flex items-center gap-2">
          <CartButton />
          <MobileNav links={navLinks} />
        </div>
      </div>
    </header>
  );
}
