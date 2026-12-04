import type { ReactNode } from "react";

export function PageTitle({ title, children, actions }: { title: string; children?: ReactNode; actions?: ReactNode }) {
  return (
    <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
      <div>
        <h1 className="font-display text-3xl font-semibold text-maroon-800">{title}</h1>
        {children && <p className="mt-1 text-sm text-ink-500">{children}</p>}
      </div>
      {actions}
    </div>
  );
}

export function Panel({ title, children, className = "" }: { title?: string; children: ReactNode; className?: string }) {
  return (
    <section className={`rounded-2xl bg-white p-6 shadow-soft ring-1 ring-maroon-900/5 ${className}`}>
      {title && <h2 className="mb-4 font-display text-xl font-semibold text-maroon-800">{title}</h2>}
      {children}
    </section>
  );
}

export function Field({ label, children, hint }: { label: string; children: ReactNode; hint?: string }) {
  return (
    <label className="block">
      <span className="label">{label}</span>
      {children}
      {hint && <span className="mt-1 block text-xs text-ink-500">{hint}</span>}
    </label>
  );
}

export function Toggle({ name, label, defaultChecked }: { name: string; label: string; defaultChecked?: boolean }) {
  return (
    <label className="flex cursor-pointer items-center gap-3 text-sm text-ink-700">
      <input type="checkbox" name={name} defaultChecked={defaultChecked} className="h-5 w-5 rounded accent-maroon-600" />
      {label}
    </label>
  );
}

export function Loading() {
  return (
    <div className="space-y-4">
      <div className="h-10 w-56 animate-pulse rounded-xl bg-cream-200" />
      <div className="h-64 animate-pulse rounded-2xl bg-cream-200/70" />
    </div>
  );
}

const statusStyles: Record<string, string> = {
  new: "bg-brass-100 text-brass-600",
  confirmed: "bg-blue-50 text-blue-700",
  preparing: "bg-orange-50 text-orange-700",
  ready: "bg-teal-50 text-teal-700",
  out_for_delivery: "bg-indigo-50 text-indigo-700",
  delivered: "bg-green-50 text-leaf-600",
  cancelled: "bg-cream-200 text-ink-500",
  paid: "bg-green-50 text-leaf-600",
  pending: "bg-cream-200 text-ink-700",
  failed: "bg-maroon-50 text-maroon-600",
};

export function Badge({ value, label }: { value: string; label?: string }) {
  return <span className={`chip ${statusStyles[value] ?? "bg-cream-200 text-ink-700"}`}>{label ?? value.replace(/_/g, " ")}</span>;
}
