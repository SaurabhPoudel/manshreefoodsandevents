import type { Metadata } from "next";
import { Suspense } from "react";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { CalendarDays, CheckCircle2, MapPin, Users } from "lucide-react";
import { hasDatabase } from "@/db";
import { getEventByToken, paidTotal, quoteExpired } from "@/lib/events";
import { getSettings } from "@/lib/data";
import { formatDateTime, npr, telHref, waLink } from "@/lib/format";
import { EVENT_PAYMENT_METHODS, EVENT_STATUS_LABELS, eventBalance, quoteTotals } from "@/lib/event-math";
import { REGION } from "@/lib/region";
import { AcceptQuote, PrintQuote } from "./quote-client";

export const metadata: Metadata = { title: "Your event quote", robots: { index: false, follow: false } };

const dateOnly = (d: Date) => d.toLocaleDateString("en-GB", { timeZone: REGION.timeZone, weekday: "long", day: "numeric", month: "long", year: "numeric" });

async function Quote({ params, searchParams }: PageProps<"/quote/[token]">) {
  await connection();
  const [{ token }, sp] = await Promise.all([params, searchParams]);
  if (!hasDatabase()) notFound();
  const found = await getEventByToken(token);
  if (!found) notFound();
  const { event: e, payments } = found;
  const { brand, contact, catering, pos, billing } = await getSettings();
  const lines = e.quoteLines ?? [];
  const t = quoteTotals(lines, e.discount);
  const money = eventBalance(e, paidTotal(payments));
  const hasQuote = e.status !== "new" && lines.length > 0;
  const expired = quoteExpired(e);
  const askText = `Namaste! About my event ${e.number}: `;

  return (
    <div className="container-x max-w-3xl py-12 print:py-0">
      {sp.sent === "1" && e.status === "new" && (
        <p className="mb-6 flex items-center gap-2 rounded-2xl bg-green-50 px-5 py-4 text-leaf-600 print:hidden">
          <CheckCircle2 className="h-5 w-5 shrink-0" /> Thank you! We got your request and will send your quote soon. Keep this page: your quote will appear here.
        </p>
      )}
      <p className="eyebrow">{brand.name}</p>
      <h1 className="h-display mt-2 text-4xl">{hasQuote ? `Quote ${e.number}` : `Request ${e.number}`}</h1>
      <p className="mt-2 inline-block rounded-full bg-cream-200 px-3 py-1 text-sm font-semibold text-ink-700">
        {expired ? "Quote expired" : EVENT_STATUS_LABELS[e.status]}
      </p>

      <div className="card mt-6 grid gap-3 p-6 text-ink-700 sm:grid-cols-3">
        <p className="flex items-center gap-2">
          <CalendarDays className="h-5 w-5 shrink-0 text-brass-500" /> {dateOnly(e.eventDate)}
          {e.eventTime ? `, ${e.eventTime}` : ""}
        </p>
        <p className="flex items-center gap-2">
          <Users className="h-5 w-5 shrink-0 text-brass-500" /> {e.guests} guests · {e.eventType}
        </p>
        {e.venue && (
          <p className="flex items-center gap-2">
            <MapPin className="h-5 w-5 shrink-0 text-brass-500" /> {e.venue}
          </p>
        )}
      </div>

      {!hasQuote ? (
        <div className="card mt-6 p-6">
          <h2 className="font-display text-2xl font-semibold text-maroon-800">What happens next</h2>
          <ol className="mt-3 list-decimal space-y-1 pl-5 text-ink-700">
            <li>We plan a menu and price for {e.guests} guests and post the quote on this page.</li>
            <li>You accept the quote here.</li>
            <li>You pay the advance{catering.depositPercent ? ` (${catering.depositPercent}%)` : ""} to confirm the date.</li>
          </ol>
          <p className="mt-4 text-sm text-ink-500">Questions? Call {contact.phones[0]} or WhatsApp us.</p>
        </div>
      ) : (
        <div className="card mt-6 p-6 sm:p-8">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-cream-200 text-left text-ink-500">
                <th className="py-2 font-medium">Item</th>
                <th className="py-2 text-right font-medium">Qty</th>
                <th className="py-2 text-right font-medium">Rate</th>
                <th className="py-2 text-right font-medium">Amount</th>
              </tr>
            </thead>
            <tbody>
              {lines.map((l, i) => (
                <tr key={i} className="border-b border-cream-100 align-top">
                  <td className="py-2 pr-2">{l.name}</td>
                  <td className="py-2 text-right whitespace-nowrap">
                    {l.qty} {l.unit}
                  </td>
                  <td className="py-2 text-right">{npr(l.price)}</td>
                  <td className="py-2 text-right font-semibold">{npr(Math.round(l.qty * l.price))}</td>
                </tr>
              ))}
            </tbody>
          </table>
          <dl className="mt-4 ml-auto max-w-xs space-y-1 text-sm">
            <div className="flex justify-between">
              <dt className="text-ink-500">Subtotal</dt>
              <dd>{npr(t.subtotal)}</dd>
            </div>
            {t.discount > 0 && (
              <div className="flex justify-between text-leaf-600">
                <dt>Discount</dt>
                <dd>-{npr(t.discount)}</dd>
              </div>
            )}
            <div className="flex justify-between border-t border-cream-200 pt-2 text-lg font-semibold">
              <dt>Total</dt>
              <dd className="text-maroon-800">{npr(e.total)}</dd>
            </div>
            {billing.vatRegistered && <p className="text-right text-xs text-ink-500">Prices include VAT.</p>}
            <div className="flex justify-between pt-2">
              <dt className="text-ink-500">Advance to confirm</dt>
              <dd className="font-semibold">{npr(e.depositDue)}</dd>
            </div>
            {money.paid > 0 && (
              <>
                <div className="flex justify-between text-leaf-600">
                  <dt>Paid so far</dt>
                  <dd>{npr(money.paid)}</dd>
                </div>
                <div className="flex justify-between font-semibold">
                  <dt>Balance</dt>
                  <dd>{npr(money.balance)}</dd>
                </div>
              </>
            )}
          </dl>
          {e.quoteNotes && <p className="mt-6 rounded-xl bg-cream-100 p-4 text-sm whitespace-pre-line text-ink-700">{e.quoteNotes}</p>}
          {e.quoteValidUntil && e.status === "quoted" && (
            <p className="mt-3 text-sm text-ink-500">
              {expired ? "This quote expired on" : "Valid until"} {dateOnly(e.quoteValidUntil)}.
            </p>
          )}

          {e.status === "quoted" && !expired && <AcceptQuote token={e.token} deposit={npr(e.depositDue)} />}
          {expired && (
            <a href={waLink(contact.whatsapp, `${askText}please send a fresh quote.`)} className="btn-primary mt-6">
              Ask for a fresh quote
            </a>
          )}

          {(e.status === "accepted" || e.status === "confirmed") && (
            <div className="mt-8 border-t border-cream-200 pt-6">
              {e.status === "accepted" && !money.depositCovered ? (
                <>
                  <h2 className="font-display text-2xl font-semibold text-maroon-800">Pay the advance to confirm</h2>
                  <p className="mt-1 text-ink-700">
                    Please pay <strong>{npr(Math.max(0, e.depositDue - money.paid))}</strong> and send us the payment screenshot. We confirm as soon as it arrives.
                  </p>
                </>
              ) : (
                <h2 className="font-display text-2xl font-semibold text-leaf-600">Your date is confirmed. Thank you!</h2>
              )}
              {catering.paymentNote && <p className="mt-3 text-sm whitespace-pre-line text-ink-700">{catering.paymentNote}</p>}
              {e.status === "accepted" && pos.qrCodes.length > 0 && (
                <div className="mt-4 flex flex-wrap gap-4">
                  {pos.qrCodes.map((q) => (
                    <figure key={q.imageUrl} className="w-40 text-center">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img src={q.imageUrl} alt={`${q.label} QR code`} className="aspect-square w-full rounded-xl bg-white object-contain p-2 ring-1 ring-cream-200" />
                      <figcaption className="mt-1 text-sm font-semibold">{q.label}</figcaption>
                    </figure>
                  ))}
                </div>
              )}
              <a href={waLink(contact.whatsapp, `${askText}I've paid the advance. Screenshot attached.`)} className="btn-ghost mt-5 print:hidden">
                Send payment screenshot on WhatsApp
              </a>
            </div>
          )}

          {payments.length > 0 && (
            <div className="mt-8 border-t border-cream-200 pt-4">
              <h2 className="font-semibold text-ink-900">Payments received</h2>
              <ul className="mt-2 space-y-1 text-sm text-ink-700">
                {payments.map((p) => (
                  <li key={p.id} className="flex justify-between gap-3">
                    <span>
                      {formatDateTime(p.paidAt)} · {p.kind === "deposit" ? "Advance" : p.kind === "balance" ? "Payment" : "Refund"} ·{" "}
                      {EVENT_PAYMENT_METHODS[p.method]}
                    </span>
                    <span className={p.amount < 0 ? "text-maroon-700" : "font-semibold"}>{npr(p.amount)}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
      )}

      <div className="mt-6 flex flex-wrap gap-3 print:hidden">
        {hasQuote && <PrintQuote />}
        <a href={waLink(contact.whatsapp, askText)} className="btn-ghost">
          WhatsApp us
        </a>
        <a href={telHref(contact.phones[0])} className="btn-ghost">
          Call {contact.phones[0]}
        </a>
      </div>
    </div>
  );
}

export default function QuotePage(props: PageProps<"/quote/[token]">) {
  return (
    <Suspense fallback={<div className="container-x py-20 text-center text-ink-500">Loading…</div>}>
      <Quote {...props} />
    </Suspense>
  );
}
