"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { Bell, BellOff } from "lucide-react";

/** Refreshes the order board and plays a chime when a new order arrives. */
export function LiveOrders({ newCount, seconds = 15 }: { newCount: number; seconds?: number }) {
  const router = useRouter();
  const prev = useRef(newCount);
  const [sound, setSound] = useState(false);

  useEffect(() => {
    const id = setInterval(() => router.refresh(), seconds * 1000);
    return () => clearInterval(id);
  }, [router, seconds]);

  useEffect(() => {
    if (newCount > prev.current && sound) {
      try {
        const ctx = new AudioContext();
        [880, 1175, 1568].forEach((f, i) => {
          const o = ctx.createOscillator();
          const g = ctx.createGain();
          o.frequency.value = f;
          g.gain.setValueAtTime(0.2, ctx.currentTime + i * 0.18);
          g.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + i * 0.18 + 0.5);
          o.connect(g).connect(ctx.destination);
          o.start(ctx.currentTime + i * 0.18);
          o.stop(ctx.currentTime + i * 0.18 + 0.5);
        });
      } catch {
        /* audio not available */
      }
      if ("Notification" in window && Notification.permission === "granted") new Notification("New order received");
    }
    prev.current = newCount;
  }, [newCount, sound]);

  return (
    <button
      type="button"
      onClick={() => {
        setSound((v) => !v);
        if ("Notification" in window && Notification.permission === "default") Notification.requestPermission();
      }}
      className={sound ? "btn-primary" : "btn-ghost"}
    >
      {sound ? <Bell className="h-4 w-4" /> : <BellOff className="h-4 w-4" />}
      {sound ? "Order alerts on" : "Turn on order alerts"}
    </button>
  );
}
