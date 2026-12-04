"use client";

import { useMemo, useState } from "react";
import { Leaf, Search } from "lucide-react";
import type { Category, Dish } from "@/lib/types";
import { DishCard } from "./dish-card";

export function MenuBrowser({ categories, items }: { categories: Category[]; items: Dish[] }) {
  const [q, setQ] = useState("");
  const [vegOnly, setVegOnly] = useState(false);

  const filtered = useMemo(() => {
    const needle = q.trim().toLowerCase();
    return items.filter(
      (d) =>
        (!vegOnly || d.isVeg) &&
        (!needle ||
          d.name.toLowerCase().includes(needle) ||
          d.description.toLowerCase().includes(needle) ||
          (d.nameNe ?? "").includes(needle) ||
          d.tags.some((t) => t.includes(needle))),
    );
  }, [items, q, vegOnly]);

  return (
    <div>
      <div className="sticky top-[72px] z-30 -mx-5 border-b border-maroon-900/5 bg-cream-100/90 px-5 py-3 backdrop-blur-md sm:-mx-8 sm:px-8">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center">
          <nav aria-label="Menu categories" className="-mx-1 flex gap-2 overflow-x-auto px-1 pb-1 lg:flex-1">
            {categories.map((c) => (
              <a
                key={c.id}
                href={`#${c.slug}`}
                className="shrink-0 rounded-full border border-maroon-900/10 bg-cream-50 px-4 py-2 text-sm font-medium text-ink-700 transition hover:border-maroon-600 hover:text-maroon-700"
              >
                {c.name}
              </a>
            ))}
          </nav>
          <div className="flex gap-2">
            <label className="relative flex-1 lg:w-64">
              <span className="sr-only">Search the menu</span>
              <Search className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-ink-500" />
              <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search Choila, Sel Roti…" className="input rounded-full py-2.5 pl-10" />
            </label>
            <button
              type="button"
              aria-pressed={vegOnly}
              onClick={() => setVegOnly((v) => !v)}
              className={`inline-flex shrink-0 items-center gap-1.5 rounded-full border px-4 text-sm font-semibold transition ${
                vegOnly ? "border-leaf-600 bg-leaf-600 text-white" : "border-cream-300 bg-white text-leaf-600"
              }`}
            >
              <Leaf className="h-4 w-4" /> Veg
            </button>
          </div>
        </div>
      </div>

      {categories.map((c) => {
        const dishes = filtered.filter((d) => d.categoryId === c.id);
        if (dishes.length === 0) return null;
        return (
          <section key={c.id} id={c.slug} className="scroll-mt-40 pt-14" aria-labelledby={`h-${c.slug}`}>
            <div className="flex flex-wrap items-baseline gap-x-4 gap-y-1">
              <h2 id={`h-${c.slug}`} className="h-display text-3xl">
                {c.name}
              </h2>
              {c.nameNe && <span className="font-nepali text-lg text-ink-500">{c.nameNe}</span>}
            </div>
            {c.description && <p className="mt-2 max-w-2xl text-ink-500">{c.description}</p>}
            <div className="mt-6 grid gap-6 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
              {dishes.map((d) => (
                <DishCard key={d.id} dish={d} />
              ))}
            </div>
          </section>
        );
      })}
      {filtered.length === 0 && <p className="py-20 text-center text-ink-500">No dishes match your search. Try another word.</p>}
    </div>
  );
}
