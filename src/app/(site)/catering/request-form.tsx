"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { Loader2, Send } from "lucide-react";
import { requestCatering } from "./actions";

export function CateringRequestForm({ eventTypes, minGuests, dishes }: { eventTypes: string[]; minGuests: number; dishes: string[] }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [fe, setFe] = useState<Record<string, string>>({});
  const [interests, setInterests] = useState<string[]>([]);

  function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    const get = (k: string) => String(f.get(k) ?? "");
    setError(null);
    setFe({});
    start(async () => {
      const res = await requestCatering({
        name: get("name"),
        phone: get("phone"),
        email: get("email"),
        eventType: get("eventType"),
        date: get("date"),
        time: get("time"),
        guests: get("guests") as unknown as number,
        venue: get("venue"),
        budget: get("budget") as unknown as number,
        interests,
        message: get("message"),
        website: get("website"),
      });
      if (!res.ok) {
        setError(res.error);
        setFe(res.fieldErrors ?? {});
        return;
      }
      router.push(`/quote/${res.token}?sent=1`);
    });
  }

  const err = (k: string) => fe[k] && <p className="mt-1 text-sm text-maroon-700">{fe[k]}</p>;
  return (
    <form onSubmit={onSubmit} className="card grid gap-5 p-6 sm:grid-cols-2 sm:p-8" noValidate>
      <div>
        <label htmlFor="ev-name" className="label">
          Your name
        </label>
        <input id="ev-name" name="name" required maxLength={80} autoComplete="name" className="input" />
        {err("name")}
      </div>
      <div>
        <label htmlFor="ev-phone" className="label">
          Mobile number
        </label>
        <input id="ev-phone" name="phone" required inputMode="tel" autoComplete="tel" maxLength={16} className="input" />
        {err("phone")}
      </div>
      <div>
        <label htmlFor="ev-type" className="label">
          Type of event
        </label>
        <select id="ev-type" name="eventType" required defaultValue="" className="input">
          <option value="" disabled>
            Choose…
          </option>
          {eventTypes.map((t) => (
            <option key={t}>{t}</option>
          ))}
        </select>
        {err("eventType")}
      </div>
      <div>
        <label htmlFor="ev-guests" className="label">
          Number of guests
        </label>
        <input id="ev-guests" name="guests" type="number" inputMode="numeric" min={minGuests} required placeholder={`${minGuests} or more`} className="input" />
        {err("guests")}
      </div>
      <div>
        <label htmlFor="ev-date" className="label">
          Date
        </label>
        <input id="ev-date" name="date" type="date" required className="input" />
        {err("date")}
      </div>
      <div>
        <label htmlFor="ev-time" className="label">
          Time <span className="font-normal text-ink-500">(optional)</span>
        </label>
        <input id="ev-time" name="time" maxLength={40} placeholder="e.g. 12:30 pm, or evening" className="input" />
      </div>
      <div className="sm:col-span-2">
        <label htmlFor="ev-venue" className="label">
          Venue or area <span className="font-normal text-ink-500">(optional)</span>
        </label>
        <input id="ev-venue" name="venue" maxLength={300} placeholder="e.g. party palace in Lakeside, or our home in Bagar" className="input" />
      </div>
      {dishes.length > 0 && (
        <fieldset className="sm:col-span-2">
          <legend className="label">Dishes you&apos;d like (optional)</legend>
          <div className="flex flex-wrap gap-2">
            {dishes.map((d) => {
              const on = interests.includes(d);
              return (
                <button
                  key={d}
                  type="button"
                  aria-pressed={on}
                  onClick={() => setInterests((xs) => (on ? xs.filter((x) => x !== d) : [...xs, d]))}
                  className={`rounded-full px-3 py-1.5 text-sm ring-1 transition ${on ? "bg-maroon-600 text-cream-50 ring-maroon-600" : "bg-white text-ink-700 ring-cream-300 hover:bg-cream-100"}`}
                >
                  {d}
                </button>
              );
            })}
          </div>
        </fieldset>
      )}
      <div>
        <label htmlFor="ev-budget" className="label">
          Budget per person <span className="font-normal text-ink-500">(optional)</span>
        </label>
        <input id="ev-budget" name="budget" type="number" inputMode="numeric" min={0} className="input" />
      </div>
      <div>
        <label htmlFor="ev-email" className="label">
          Email <span className="font-normal text-ink-500">(optional)</span>
        </label>
        <input id="ev-email" name="email" type="email" autoComplete="email" className="input" />
        {err("email")}
      </div>
      <div className="sm:col-span-2">
        <label htmlFor="ev-message" className="label">
          Anything else? <span className="font-normal text-ink-500">(optional)</span>
        </label>
        <textarea id="ev-message" name="message" rows={3} maxLength={2000} placeholder="Veg guests, serving staff, plates and tables, spice level…" className="input" />
      </div>
      <input type="text" name="website" tabIndex={-1} autoComplete="off" aria-hidden="true" className="hidden" />
      <div className="sm:col-span-2">
        {error && (
          <p role="alert" className="mb-3 rounded-xl bg-maroon-50 p-3 text-sm text-maroon-700">
            {error}
          </p>
        )}
        <button disabled={pending} className="btn-primary w-full py-4 text-base sm:w-auto sm:px-10">
          {pending ? <Loader2 className="h-5 w-5 animate-spin" /> : <Send className="h-4 w-4" />} Request a quote
        </button>
        <p className="mt-2 text-xs text-ink-500">We reply with a written quote, usually the same day. Nothing is booked until you accept and pay the advance.</p>
      </div>
    </form>
  );
}
