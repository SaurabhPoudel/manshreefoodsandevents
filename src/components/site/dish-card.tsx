import Link from "next/link";
import { Flame, Leaf, Star } from "lucide-react";
import { DishVisual } from "./dish-visual";
import { AddToCart } from "@/components/cart/add-to-cart";
import { npr } from "@/lib/format";
import type { Dish } from "@/lib/types";

export function DishBadges({ dish }: { dish: Dish }) {
  return (
    <div className="flex flex-wrap gap-1.5">
      {dish.isBestseller && (
        <span className="chip bg-brass-100 text-brass-600">
          <Star className="h-3 w-3 fill-current" /> Bestseller
        </span>
      )}
      {dish.isVeg ? (
        <span className="chip bg-green-50 text-leaf-600">
          <Leaf className="h-3 w-3" /> Veg
        </span>
      ) : (
        <span className="chip bg-maroon-50 text-maroon-600">Non-veg</span>
      )}
      {dish.spiceLevel > 0 && (
        <span className="chip bg-orange-50 text-orange-700" aria-label={`Spice level ${dish.spiceLevel} of 3`}>
          {Array.from({ length: dish.spiceLevel }).map((_, i) => (
            <Flame key={i} className="h-3 w-3" />
          ))}
        </span>
      )}
    </div>
  );
}

export function DishCard({ dish, priority = false }: { dish: Dish; priority?: boolean }) {
  const fromPrice = dish.variants.length ? Math.min(...dish.variants.map((v) => v.price)) : dish.price;
  return (
    <article className="card group flex flex-col overflow-hidden transition duration-300 hover:-translate-y-1 hover:shadow-lift">
      <Link href={`/menu/${dish.slug}`} className="block" aria-label={dish.name}>
        <DishVisual name={dish.name} imageUrl={dish.imageUrl} priority={priority} className="aspect-[4/3] transition duration-500 group-hover:scale-[1.03]" />
      </Link>
      <div className="flex flex-1 flex-col gap-3 p-5">
        <DishBadges dish={dish} />
        <div>
          <h3 className="font-display text-xl font-semibold text-maroon-800">
            <Link href={`/menu/${dish.slug}`} className="hover:text-maroon-600">
              {dish.name}
            </Link>
          </h3>
          {dish.nameNe && <p className="font-nepali text-sm text-ink-500">{dish.nameNe}</p>}
        </div>
        <p className="line-clamp-2 text-sm leading-relaxed text-ink-500">{dish.description}</p>
        <div className="mt-auto flex flex-wrap items-end justify-between gap-x-3 gap-y-3 pt-2">
          <p className="text-ink-900">
            {new Set(dish.variants.map((v) => v.price)).size > 1 && <span className="text-xs text-ink-500">from </span>}
            <span className="font-display text-xl font-semibold whitespace-nowrap">{npr(fromPrice)}</span>
            {!dish.variants.length && <span className="text-xs text-ink-500"> / {dish.unit}</span>}
          </p>
          <AddToCart dish={dish} />
        </div>
      </div>
    </article>
  );
}
