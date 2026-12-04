"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Calculator, ChefHat, ClipboardList, Contact, ExternalLink, FolderTree, LayoutDashboard, MapPinned, MessageSquareQuote, Settings, UtensilsCrossed, Users } from "lucide-react";

const items = [
  { href: "/admin", label: "Dashboard", icon: LayoutDashboard },
  { href: "/admin/pos", label: "Counter (POS)", icon: Calculator },
  { href: "/admin/orders", label: "Orders", icon: ClipboardList },
  { href: "/admin/kitchen", label: "Kitchen screen", icon: ChefHat },
  { href: "/admin/customers", label: "Customers", icon: Contact },
  { href: "/admin/menu", label: "Menu", icon: UtensilsCrossed },
  { href: "/admin/categories", label: "Categories", icon: FolderTree },
  { href: "/admin/zones", label: "Delivery areas", icon: MapPinned },
  { href: "/admin/content", label: "Reviews & FAQ", icon: MessageSquareQuote },
  { href: "/admin/settings", label: "Site settings", icon: Settings },
  { href: "/admin/team", label: "Team", icon: Users },
];

export function AdminNav() {
  const path = usePathname();
  return (
    <nav aria-label="Admin" className="flex gap-1 overflow-x-auto lg:flex-col">
      {items.map((it) => {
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
