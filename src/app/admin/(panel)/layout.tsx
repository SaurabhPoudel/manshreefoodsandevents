import type { Metadata } from "next";
import { Suspense } from "react";
import Link from "next/link";
import { LogOut } from "lucide-react";
import { AdminNav } from "@/components/admin/admin-nav";
import { Logo } from "@/components/site/motifs";
import { getSettings } from "@/lib/data";
import { getAdmin } from "@/lib/auth";
import { logout } from "../actions";

export const metadata: Metadata = { title: "Admin", robots: { index: false, follow: false } };

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const { brand } = await getSettings();
  return (
    <div className="min-h-dvh bg-cream-100 lg:grid lg:grid-cols-[250px_1fr]">
      <aside className="bg-maroon-800 p-4 text-cream-100 lg:sticky lg:top-0 lg:h-dvh lg:p-6">
        <div className="mb-4 flex items-center justify-between lg:mb-8">
          <Link href="/admin" className="flex items-center gap-2">
            <Logo name={brand.shortName} logoUrl={brand.logoUrl} className="h-11 w-11" />
            <span className="font-display text-lg font-semibold">{brand.shortName} Admin</span>
          </Link>
          <form action={logout}>
            <button className="rounded-lg p-2 text-cream-200 hover:bg-maroon-700" aria-label="Sign out" title="Sign out">
              <LogOut className="h-4 w-4" />
            </button>
          </form>
        </div>
        <Suspense fallback={<div className="h-10" />}>
          <RoleNav />
        </Suspense>
      </aside>
      <div className="min-w-0 p-5 sm:p-8 lg:p-10">{children}</div>
    </div>
  );
}

async function RoleNav() {
  const user = await getAdmin();
  return <AdminNav role={user?.role} />;
}
