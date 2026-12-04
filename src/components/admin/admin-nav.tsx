"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { CalendarHeart, Calculator, ChefHat, ClipboardList, Contact, ExternalLink, FolderTree, Printer, LayoutDashboard, MapPinned, MessageSquareQuote, Settings, TicketPercent, UtensilsCrossed, Users, Wallet } from "lucide-react";

type Role = "owner" | "manager" | "cashier" | "kitchen";
const MANAGERS: Role[] = ["owner", "manager"];

/** Each link lists the roles whose pages would let them in, so nobody sees a link that only says "no access". */
const items: { href: string; label: string; icon: typeof Wallet; roles?: Role[] }[] = [
  { href: "/admin", label: "Dashboard", icon: LayoutDashboard },
  { href: "/admin/pos", label: "Counter (POS)", icon: Calculator, roles: ["owner", "manager", "cashier"] },
  { href: "/admin/orders", label: "Orders", icon: ClipboardList },
  { href: "/admin/kitchen", label: "Kitchen screen", icon: ChefHat },
  { href: "/admin/events", label: "Catering & events", icon: CalendarHeart, roles: MANAGERS },
  { href: "/admin/customers", label: "Customers", icon: Contact, roles: MANAGERS },
  { href: "/admin/coupons", label: "Promo codes", icon: TicketPercent, roles: MANAGERS },
  { href: "/admin/finance", label: "Finance (owner)", icon: Wallet, roles: ["owner"] },
  { href: "/admin/menu", label: "Menu", icon: UtensilsCrossed },
  { href: "/admin/categories", label: "Categories", icon: FolderTree, roles: MANAGERS },
  { href: "/admin/zones", label: "Delivery areas", icon: MapPinned, roles: MANAGERS },
  { href: "/admin/content", label: "Reviews & FAQ", icon: MessageSquareQuote, roles: MANAGERS },
  { href: "/admin/settings", label: "Site settings", icon: Settings, roles: MANAGERS },
  { href: "/admin/printer", label: "Printer", icon: Printer },
  { href: "/admin/team", label: "Team", icon: Users },
];

export function AdminNav({ role }: { role?: Role }) {
  const path = usePathname();
  return (
    <nav aria-label="Admin" className="flex gap-1 overflow-x-auto lg:flex-col">
      {items.filter((it) => !it.roles || (role && it.roles.includes(role))).map((it) => {
        const active = it.href === "/admin" ? path === "/admin" : path.startsWith(it.href);
        return (
          <Link
            key={it.href}
            href={it.href}
            aria-current={active ? "page" : undefined}
            className={`flex shrink-0 items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition ${
              active ? "bg-maroon-600 text-cream-50" : "text-cream-200 hover:bg-maroon-700"
            }`}
          >
            <it.icon className="h-4 w-4" /> {it.label}
          </Link>
        );
      })}
      <Link href="/" target="_blank" className="flex shrink-0 items-center gap-3 rounded-xl px-3 py-2.5 text-sm text-cream-200/70 hover:bg-maroon-700 lg:mt-6">
        <ExternalLink className="h-4 w-4" /> View website
      </Link>
    </nav>
  );
}
