import type { ReactNode } from "react";

export function SectionHeading({
  eyebrow,
  title,
  children,
  align = "center",
}: {
  eyebrow: string;
  title: string;
  children?: ReactNode;
  align?: "center" | "left";
}) {
  return (
    <div className={align === "center" ? "mx-auto max-w-2xl text-center" : "max-w-2xl"}>
      <p className="eyebrow">{eyebrow}</p>
      <h2 className="h-display mt-3 text-3xl sm:text-4xl lg:text-5xl">{title}</h2>
      {children && <div className="mt-4 text-base leading-relaxed text-ink-500 sm:text-lg">{children}</div>}
    </div>
  );
}
