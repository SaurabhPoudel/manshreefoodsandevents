import type { Metadata } from "next";
import { LoginForm } from "./login-form";
import { Logo } from "@/components/site/motifs";
import { getSettings } from "@/lib/data";

export const metadata: Metadata = { title: "Admin sign in", robots: { index: false } };

export default async function LoginPage() {
  const { brand } = await getSettings();
  return (
    <main className="grid min-h-dvh place-items-center bg-maroon-800 p-6">
      <div className="w-full max-w-sm rounded-3xl bg-cream-50 p-8 shadow-lift">
        <Logo name={brand.shortName} logoUrl={brand.logoUrl} className="mx-auto h-24 w-24" />
        <h1 className="mt-4 text-center font-display text-2xl font-semibold text-maroon-800">{brand.shortName} Admin</h1>
        <p className="mt-1 text-center text-sm text-ink-500">Sign in to manage orders and the website.</p>
        <LoginForm />
      </div>
    </main>
  );
}
