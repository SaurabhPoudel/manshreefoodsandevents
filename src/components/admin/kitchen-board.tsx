"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, useSyncExternalStore, useTransition } from "react";
import { ArrowLeft, Bell, BellOff, Bike, Loader2, Maximize, Printer, Store, Utensils, WifiOff } from "lucide-react";
import { setOrderStatus } from "@/app/admin/actions";
import type { OrderStatus } from "@/lib/orders";
import { REGION } from "@/lib/region";
import { npr } from "@/lib/format";
import { fulfilmentLabel, nextKitchenStep } from "@/lib/order-labels";
import { CancelOrderButton } from "./cancel-order";
import { printKitchenTicket } from "@/lib/printing/jobs";
import { claimAutoPrint, loadPrefs } from "@/lib/printing/printer";
import { usePrinterPrefs } from "@/lib/printing/use-prefs";

function subscribeOnline(cb: () => void) {
  window.addEventListener("online", cb);
  window.addEventListener("offline", cb);
  return () => {
    window.removeEventListener("online", cb);
    window.removeEventListener("offline", cb);
  };
}

export type KitchenOrder = {
  id: string;
  number: string;
  status: OrderStatus;
  fulfilment: "delivery" | "pickup" | "dine_in";
  tableLabel: string | null;
  source: "online" | "pos";
  customerName: string;
  phone: string;
  address: string | null;
  zoneName: string | null;
  notes: string | null;
  total: number;
  paymentMethod: string;
  paymentStatus: string;
  createdAt: string;
  scheduledFor: string | null;
  items: { name: string; variant: string | null; quantity: number }[];
};

const REFRESH_SECONDS = 10;
const ALARM_EVERY_MS = 5000;
const TZ = REGION.timeZone;

const dayKey = (d: Date) => d.toLocaleDateString("en-CA", { timeZone: TZ });
function whenLabel(iso: string | null) {
  if (!iso) return "As soon as possible";
  const d = new Date(iso);
  const time = d.toLocaleTimeString("en-US", { timeZone: TZ, hour: "numeric", minute: "2-digit" });
  const today = dayKey(new Date());
  const tomorrow = dayKey(new Date(Date.now() + 86_400_000));
  const day = dayKey(d);
  if (day === today) return `Today ${time}`;
  if (day === tomorrow) return `Tomorrow ${time}`;
  return `${d.toLocaleDateString("en-US", { timeZone: TZ, weekday: "short", day: "numeric", month: "short" })} ${time}`;
}

function nextStep(o: KitchenOrder): { to: OrderStatus; label: string } | null {
  return nextKitchenStep(o.status, o.fulfilment);
}

/** Loud, repeating two-tone alarm, built with Web Audio so it needs no sound file. */
function ring(ctx: AudioContext) {
  const t = ctx.currentTime;
  [0, 0.35, 0.7].forEach((offset, i) => {
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    o.type = "square";
    o.frequency.value = i % 2 ? 1320 : 990;
    g.gain.setValueAtTime(0.0001, t + offset);
    g.gain.exponentialRampToValueAtTime(0.5, t + offset + 0.02);
    g.gain.exponentialRampToValueAtTime(0.0001, t + offset + 0.3);
    o.connect(g).connect(ctx.destination);
    o.start(t + offset);
    o.stop(t + offset + 0.32);
  });
}

export function KitchenBoard({ orders, canLeave, reasons }: { orders: KitchenOrder[]; canLeave: boolean; reasons: string[] }) {
  const router = useRouter();
  const [started, setStarted] = useState(false);
  const [muted, setMuted] = useState(false);
  const [now, setNow] = useState(() => Date.now());
  const [age, setAge] = useState(0); // seconds since the last server refresh arrived
  const updatedAt = useRef(0);
  const online = useSyncExternalStore(subscribeOnline, () => navigator.onLine, () => true);
  const audio = useRef<AudioContext | null>(null);
  const wakeLock = useRef<{ release(): Promise<void> } | null>(null);
  const seen = useRef<Set<string>>(new Set(orders.map((o) => o.id)));
  const [printError, setPrintError] = useState<string | null>(null);
  const printer = usePrinterPrefs();

  const fresh = orders.filter((o) => o.status === "new");

  // Every server refresh hands us a new orders array: that is our "last updated" signal.
  useEffect(() => {
    updatedAt.current = Date.now();
    const arrived = orders.filter((o) => !seen.current.has(o.id));
    arrived.forEach((o) => seen.current.add(o.id));
    if (arrived.length && started && "Notification" in window && Notification.permission === "granted") {
      new Notification(`New order ${arrived.map((o) => o.number).join(", ")}`, { tag: "kitchen-order" });
    }
    // Auto-print tickets for orders that arrived while this screen was open (each order only once per device).
    if (arrived.length && started && loadPrefs().autoKitchen) {
      for (const o of arrived) {
        if (!claimAutoPrint(o.id)) continue;
        printKitchenTicket(o).then(
          () => setPrintError(null),
          (e: Error) => setPrintError(`Ticket ${o.number} didn't print: ${e.message}`),
        );
      }
    }
  }, [orders, started]);

  useEffect(() => {
    const poll = setInterval(() => router.refresh(), REFRESH_SECONDS * 1000);
    const clock = setInterval(() => {
      const t = Date.now();
      setNow(t);
      setAge(updatedAt.current ? Math.round((t - updatedAt.current) / 1000) : 0);
    }, 1000);
    return () => {
      clearInterval(poll);
      clearInterval(clock);
    };
  }, [router]);

  // Keep ringing while any order is waiting to be accepted.
  useEffect(() => {
    if (!started || muted || fresh.length === 0) return;
    const beep = () => {
      if (audio.current) {
        if (audio.current.state === "suspended") audio.current.resume();
        ring(audio.current);
      }
      navigator.vibrate?.([300, 150, 300]);
    };
    beep();
    const id = setInterval(beep, ALARM_EVERY_MS);
    return () => clearInterval(id);
  }, [started, muted, fresh.length]);

  // Keep the screen awake; browsers drop the lock when the tab is hidden, so take it again on return.
  useEffect(() => {
    if (!started) return;
    const take = async () => {
      try {
        const nav = navigator as Navigator & { wakeLock?: { request(type: "screen"): Promise<{ release(): Promise<void> }> } };
        wakeLock.current = (await nav.wakeLock?.request("screen")) ?? null;
      } catch {
        /* not supported or refused; the screen may dim */
      }
    };
    take();
    const onVisible = () => document.visibilityState === "visible" && take();
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      document.removeEventListener("visibilitychange", onVisible);
      wakeLock.current?.release().catch(() => {});
    };
  }, [started]);

  function start() {
    try {
      audio.current ??= new AudioContext();
      audio.current.resume();
    } catch {
      /* no audio */
    }
    if ("Notification" in window && Notification.permission === "default") Notification.requestPermission();
    setStarted(true);
  }

  const stale = age > 45;
  const cooking = orders.filter((o) => o.status === "confirmed" || o.status === "preparing");
  const outgoing = orders.filter((o) => o.status === "ready" || o.status === "out_for_delivery");
  const clock = new Date(now).toLocaleTimeString("en-US", { timeZone: TZ, hour: "numeric", minute: "2-digit" });

  return (
    <div className="min-h-dvh bg-ink-900 text-cream-50">
      {!started && (
        <div className="fixed inset-0 z-50 grid place-items-center bg-ink-900/95 p-6 text-center">
          <div className="max-w-md">
            <h1 className="font-display text-4xl font-semibold">Kitchen screen</h1>
            <p className="mt-3 text-cream-200">
              Tap start so this device can ring for new orders and stay awake. Keep the volume up and leave this page open.
            </p>
            <button type="button" onClick={start} className="btn-brass mt-8 w-full py-5 text-xl">
              <Bell className="h-6 w-6" /> Start
            </button>
            {canLeave && (
              <Link href="/admin" className="mt-4 inline-block text-sm text-cream-200 underline">
                Back to admin
              </Link>
            )}
          </div>
        </div>
      )}

      <header className="sticky top-0 z-40 flex flex-wrap items-center gap-3 border-b border-white/10 bg-ink-900/95 px-4 py-3 backdrop-blur sm:px-6">
        {canLeave && (
          <Link href="/admin" aria-label="Back to admin" className="rounded-lg p-2 text-cream-200 hover:bg-white/10">
            <ArrowLeft className="h-5 w-5" />
          </Link>
        )}
        <h1 className="font-display text-xl font-semibold sm:text-2xl">Kitchen</h1>
        <span className="text-lg text-cream-200 tabular-nums">{clock}</span>
        <div className="ml-auto flex items-center gap-2">
          <Link
            href="/admin/printer"
            title="Printer setup"
            className={`flex items-center gap-2 rounded-full px-3 py-2 text-sm font-semibold ${printer.autoKitchen ? "bg-emerald-600/80 text-white" : "bg-white/10 text-cream-50"}`}
          >
            <Printer className="h-4 w-4" />
            <span className="hidden sm:inline">{printer.autoKitchen ? "Auto-print on" : "Printer"}</span>
          </Link>
          <span className={`hidden text-xs sm:inline ${stale ? "text-red-300" : "text-cream-200/70"}`}>
            Updated {age}s ago
          </span>
          <button
            type="button"
            onClick={() => setMuted((m) => !m)}
            className={`flex items-center gap-2 rounded-full px-4 py-2 text-sm font-semibold ${muted ? "bg-red-600 text-white" : "bg-white/10 text-cream-50"}`}
          >
            {muted ? <BellOff className="h-4 w-4" /> : <Bell className="h-4 w-4" />}
            {muted ? "Sound off" : "Sound on"}
          </button>
          <button
            type="button"
            aria-label="Full screen"
            onClick={() => document.documentElement.requestFullscreen?.().catch(() => {})}
            className="hidden rounded-full bg-white/10 p-2.5 sm:block"
          >
            <Maximize className="h-4 w-4" />
          </button>
        </div>
      </header>

      {(!online || stale) && (
        <div role="alert" className="flex items-center justify-center gap-2 bg-red-600 px-4 py-3 font-semibold text-white">
          <WifiOff className="h-5 w-5" /> No connection. New orders will not show until the internet is back.
        </div>
      )}

      {printError && (
        <div role="alert" className="flex flex-wrap items-center justify-center gap-3 bg-amber-500 px-4 py-3 font-semibold text-ink-900">
          <Printer className="h-5 w-5" /> {printError}
          <Link href="/admin/printer" className="underline">
            Printer setup
          </Link>
          <button type="button" onClick={() => setPrintError(null)} className="rounded-lg bg-ink-900/10 px-3 py-1">
            Dismiss
          </button>
        </div>
      )}

      <main className="grid gap-5 p-4 sm:p-6 lg:grid-cols-3">
        <Column title="New orders" count={fresh.length} tone="new" empty="No new orders. This screen rings when one arrives.">
          {fresh.map((o) => (
            <Ticket key={o.id} order={o} reasons={reasons} />
          ))}
        </Column>
        <Column title="Cooking" count={cooking.length} tone="cooking" empty="Nothing cooking right now.">
          {cooking.map((o) => (
            <Ticket key={o.id} order={o} reasons={reasons} />
          ))}
        </Column>
        <Column title="Ready / on the way" count={outgoing.length} tone="out" empty="Nothing waiting to go out.">
          {outgoing.map((o) => (
            <Ticket key={o.id} order={o} reasons={reasons} />
          ))}
        </Column>
      </main>
    </div>
  );
}

function Column({
  title,
  count,
  tone,
  empty,
  children,
}: {
  title: string;
  count: number;
  tone: "new" | "cooking" | "out";
  empty: string;
  children: React.ReactNode;
}) {
  const dot = { new: "bg-red-500", cooking: "bg-amber-400", out: "bg-emerald-400" }[tone];
  return (
    <section aria-label={title} className="min-w-0">
      <h2 className="mb-3 flex items-center gap-2 text-sm font-semibold tracking-wide text-cream-200 uppercase">
        <span className={`h-2.5 w-2.5 rounded-full ${dot}`} /> {title}
        <span className="rounded-full bg-white/10 px-2 py-0.5 text-xs">{count}</span>
      </h2>
      <div className="space-y-4">{count === 0 ? <p className="rounded-2xl border border-dashed border-white/15 p-6 text-center text-cream-200/60">{empty}</p> : children}</div>
    </section>
  );
}

function Ticket({ order: o, reasons }: { order: KitchenOrder; reasons: string[] }) {
  const [pending, start] = useTransition();
  const step = nextStep(o);
  const isNew = o.status === "new";
  return (
    <article
      className={`rounded-2xl p-5 text-ink-900 shadow-lg ${isNew ? "animate-pulse-ring bg-white ring-4 ring-red-500" : "bg-cream-50"}`}
    >
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="font-display text-2xl font-semibold">{o.number}</p>
          <p className="mt-0.5 text-base font-semibold text-maroon-700">{whenLabel(o.scheduledFor)}</p>
        </div>
        <span className="flex items-center gap-1.5 rounded-full bg-ink-900 px-3 py-1.5 text-sm font-semibold text-cream-50">
          {o.fulfilment === "pickup" ? <Store className="h-4 w-4" /> : o.fulfilment === "dine_in" ? <Utensils className="h-4 w-4" /> : <Bike className="h-4 w-4" />}
          {fulfilmentLabel(o.fulfilment, o.tableLabel)}
        </span>
      </div>

      <ul className="mt-4 space-y-1.5 border-y border-cream-200 py-3">
        {o.items.map((i, idx) => (
          <li key={idx} className="flex gap-3 text-lg leading-snug">
            <span className="min-w-8 font-bold tabular-nums">{i.quantity}×</span>
            <span>
              {i.name}
              {i.variant && <span className="text-ink-500"> ({i.variant})</span>}
            </span>
          </li>
        ))}
      </ul>

      {o.notes && <p className="mt-3 rounded-xl bg-amber-100 px-3 py-2 text-base font-semibold text-amber-900">Note: {o.notes}</p>}

      <p className="mt-3 text-sm text-ink-700">
        {o.customerName}
        {o.phone && (
          <>
            {" · "}
            <a href={`tel:${o.phone}`} className="font-semibold text-maroon-700">
              {o.phone}
            </a>
          </>
        )}
      </p>
      {o.fulfilment === "delivery" && o.address && (
        <p className="text-sm text-ink-500">
          {o.address}
          {o.zoneName ? ` (${o.zoneName})` : ""}
        </p>
      )}
      <p className="mt-1 text-sm text-ink-500">
        {npr(o.total)} ·{" "}
        {o.paymentStatus === "paid"
          ? o.source === "pos"
            ? "Paid at counter"
            : "Paid online"
          : o.paymentMethod === "cod"
            ? "Collect cash"
            : "Pay at counter"}
      </p>

      {step && (
        <button
          type="button"
          disabled={pending}
          onClick={() => start(() => setOrderStatus(o.id, step.to))}
          className={`mt-4 flex w-full items-center justify-center gap-2 rounded-xl py-4 text-lg font-bold text-white transition active:scale-[0.99] disabled:opacity-60 ${
            isNew ? "bg-red-600 hover:bg-red-700" : "bg-maroon-600 hover:bg-maroon-700"
          }`}
        >
          {pending && <Loader2 className="h-5 w-5 animate-spin" />} {step.label}
        </button>
      )}
      <div className="mt-2 flex items-center justify-center gap-2">
        <PrintTicketButton order={o} />
        <CancelOrderButton
          id={o.id}
          number={o.number}
          reasons={reasons}
          className="rounded-lg px-4 py-2 text-sm font-semibold text-ink-500 underline-offset-2 hover:underline"
        />
      </div>
    </article>
  );
}

function PrintTicketButton({ order }: { order: KitchenOrder }) {
  const [state, setState] = useState<"idle" | "busy" | "error">("idle");
  return (
    <button
      type="button"
      disabled={state === "busy"}
      title={state === "error" ? "Didn't print. Check Printer setup." : "Print kitchen ticket"}
      onClick={() => {
        setState("busy");
        printKitchenTicket(order).then(
          () => setState("idle"),
          () => setState("error"),
        );
      }}
      className={`flex items-center gap-1.5 rounded-lg px-4 py-2 text-sm font-semibold ${state === "error" ? "text-red-700" : "text-ink-500"} hover:underline`}
    >
      {state === "busy" ? <Loader2 className="h-4 w-4 animate-spin" /> : <Printer className="h-4 w-4" />}
      {state === "error" ? "Retry print" : "Print"}
    </button>
  );
}
