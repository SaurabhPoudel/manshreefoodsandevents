import Image from "next/image";
import { Pagoda } from "./motifs";

const palettes = [
  "from-maroon-600 to-maroon-800",
  "from-brass-500 to-brass-600",
  "from-maroon-500 to-brass-600",
  "from-maroon-700 to-maroon-900",
];

/** Dish photo, or an elegant branded placeholder until real photos are uploaded. */
export function DishVisual({
  name,
  imageUrl,
  className = "",
  sizes = "(min-width: 1024px) 25vw, (min-width: 640px) 50vw, 100vw",
  priority = false,
}: {
  name: string;
  imageUrl: string | null;
  className?: string;
  sizes?: string;
  priority?: boolean;
}) {
  if (imageUrl) {
    return (
      <div className={`relative overflow-hidden ${className}`}>
        <Image src={imageUrl} alt={name} fill sizes={sizes} priority={priority} className="object-cover" />
      </div>
    );
  }
  const idx = [...name].reduce((a, c) => a + c.charCodeAt(0), 0) % palettes.length;
  return (
    <div
      className={`relative grid place-items-center overflow-hidden bg-gradient-to-br ${palettes[idx]} ${className}`}
      role="img"
      aria-label={name}
    >
      <div className="pattern-lattice absolute inset-0 opacity-40" />
      <Pagoda className="absolute -right-6 -bottom-6 h-40 w-40 text-cream-50/10" />
      <span className="relative px-6 text-center font-display text-2xl font-semibold text-cream-50 drop-shadow-sm">{name}</span>
    </div>
  );
}
