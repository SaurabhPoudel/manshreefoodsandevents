import type { Metadata } from "next";
import { Suspense } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { ExternalLink, MessageCircle, Phone } from "lucide-react";
import { MANAGERS, requireAdmin } from "@/lib/auth";
import { getEvent, paidTotal, quoteExpired } from "@/lib/events";
import { getMenu, getSettings } from "@/lib/data";
import { dayToInput } from "@/lib/finance";
import { EVENT_PAYMENT_METHODS, EVENT_STATUS_LABELS, eventBalance } from "@/lib/event-math";
import { formatDateTime, npr, siteUrl, telHref, waLink } from "@/lib/format";
import { REGION } from "@/lib/region";
import { Loading, PageTitle, Panel } from "@/components/admin/ui";
import { QuoteBuilder } from "@/components/admin/quote-builder";
import { CopyLink, EventPaymentForm, EventStatusButtons } from "@/components/admin/event-tools";
import { DeleteButton } from "@/components/admin/delete-button";
import { deleteEventPayment } from "@/app/admin/events/actions";

export const metadata: Metadata = { title: "Event" };

async function EventView({ params }: PageProps<"/admin/events/[id]">) {
  await connection();
  const user = await requireAdmin(MANAGERS);
  const { id } = await params;
  const [found, menu, settings] = await Promise.all([getEvent(user.tenantId, id), getMenu(), getSettings()]);
  if (!found) notFound();
  const { event: e, payments } = found;
  const money = eventBalance(e, paidTotal(payments));
  const link = siteUrl(`/quote/${e.token}`);
  const expired = quoteExpired(e);
  const menuOptions = menu.items.flatMap((d) =>
    d.variants.length > 1 ? d.variants.map((v) => ({ label: `${d.name} (${v.name})`, unit: d.unit, price: v.price })) : [{ label: d.name, unit: d.unit, price: d.variants[0]?.price ?? d.price }],
  );
  const firstName = e.customerName.split(" ")[0];
  const waText =
    e.status === "new"
      ? `Namaste ${firstName}! This is ${settings.brand.shortName} about your ${e.eventType.toLowerCase()} on ${formatDateTime(e.eventDate).split(",")[0]}.`
      : `Namaste ${firstName}! Here is your quote ${e.number} from ${settings.brand.shortName} for ${e.guests} guests: ${link}\nYou can accept it on that page. An advance of ${npr(e.depositDue)} confirms the date.`;
  const statusOptions = [
    ...(e.status === "accepted" || e.status === "quoted" ? [{ status: "confirmed", label: "Mark confirmed" }] : []),
    ...(e.status === "confirmed" ? [{ status: "completed", label: "Mark completed" }] : []),
    ...(e.status === "new" || e.status === "quoted" ? [{ status: "lost", label: "Not booked", danger: true }] : []),
    ...(e.status !== "cancelled" && e.status !== "completed" && e.status !== "lost" ? [{ status: "cancelled", label: "Cancel event", danger: true }] : []),
    ...(e.status === "cancelled" || e.status === "lost" ? [{ status: "new", label: "Reopen" }] : []),
  ];

  return (
    <>
      <PageTitle title={`${e.customerName} · ${e.number}`}>
        <Link href="/admin/events" className="text-maroon-600">
          Back to events
        </Link>
      </PageTitle>
      <div className="grid gap-6 xl:grid-cols-[1fr_360px] [&>*]:min-w-0">
        <div className="space-y-6">
          <Panel title="Quote">
            <QuoteBuilder
              eventId={e.id}
              menu={menuOptions}
              depositPercent={settings.catering.depositPercent}
              validDays={settings.catering.quoteValidDays}
              sent={e.status !== "new"}
              initial={{
                lines: e.quoteLines ?? [],
                discount: e.discount,
                depositDue: e.quoteLines?.length ? e.depositDue : null,
                quoteNotes: e.quoteNotes ?? "",
                internalNotes: e.internalNotes ?? "",
                eventDate: dayToInput(e.eventDate),
                eventTime: e.eventTime ?? "",
                guests: e.guests,
                venue: e.venue ?? "",
              }}
            />
          </Panel>
          <Panel title="Payments">
            {payments.length > 0 && (
              <ul className="mb-5 divide-y divide-cream-200 text-sm">
                {payments.map((p) => (
                  <li key={p.id} className="flex items-center gap-3 py-2">
                    <span className="min-w-0 flex-1">
                      {formatDateTime(p.paidAt)} · {p.kind === "deposit" ? "Advance" : p.kind === "balance" ? "Payment" : "Refund"} · {EVENT_PAYMENT_METHODS[p.method]}
                      {p.reference ? ` · ${p.reference}` : ""}
                      {p.createdBy ? <span className="text-ink-500"> · by {p.createdBy}</span> : null}
                    </span>
                    <span className={`font-semibold tabular-nums ${p.amount < 0 ? "text-maroon-700" : ""}`}>{npr(p.amount)}</span>
                    <DeleteButton label={`payment of ${npr(p.amount)}`} onDelete={deleteEventPayment.bind(null, e.id, p.id)} />
                  </li>
                ))}
              </ul>
            )}
            <EventPaymentForm
              eventId={e.id}
              today={dayToInput(new Date())}
              suggested={money.paid < e.depositDue ? { kind: "deposit", amount: e.depositDue - money.paid } : { kind: "balance", amount: money.balance }}
            />
          </Panel>
        </div>

        <div className="space-y-6">
          <Panel title="Status">
            <p className="font-semibold text-ink-900">{expired ? "Quote expired" : EVENT_STATUS_LABELS[e.status]}</p>
            {e.quotedAt && <p className="text-sm text-ink-500">Quote sent {formatDateTime(e.quotedAt)}</p>}
            {e.acceptedAt && <p className="text-sm text-ink-500">Accepted {formatDateTime(e.acceptedAt)}</p>}
            <dl className="mt-4 space-y-1 text-sm">
              <div className="flex justify-between">
                <dt className="text-ink-500">Quote total</dt>
                <dd className="font-semibold">{npr(e.total)}</dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-ink-500">Advance due</dt>
                <dd>{npr(e.depositDue)}</dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-ink-500">Paid</dt>
                <dd className="text-leaf-600">{npr(money.paid)}</dd>
              </div>
              <div className="flex justify-between border-t border-cream-200 pt-1 font-semibold">
                <dt>Balance</dt>
                <dd>{npr(money.balance)}</dd>
              </div>
            </dl>
            {statusOptions.length > 0 && (
              <div className="mt-4">
                <EventStatusButtons eventId={e.id} options={statusOptions} />
              </div>
            )}
          </Panel>
          <Panel title="Customer">
            <p className="font-semibold">{e.customerName}</p>
            <p className="text-sm text-ink-700">{e.phone}</p>
            {e.email && <p className="text-sm text-ink-700">{e.email}</p>}
            <div className="mt-3 flex flex-wrap gap-2">
              <a href={telHref(e.phone)} className="btn-ghost py-2">
                <Phone className="h-4 w-4" /> Call
              </a>
              <a href={waLink(`${REGION.phoneCountryCode}${e.phone}`, waText)} target="_blank" rel="noopener" className="btn-ghost py-2">
                <MessageCircle className="h-4 w-4" /> {e.status === "new" ? "WhatsApp" : "Send quote on WhatsApp"}
              </a>
              {e.status !== "new" && <CopyLink url={link} />}
              <a href={`/quote/${e.token}`} target="_blank" rel="noopener" className="btn-ghost py-2">
                <ExternalLink className="h-4 w-4" /> Customer view
              </a>
            </div>
          </Panel>
          <Panel title="Their request">
            <dl className="space-y-1 text-sm">
              <div>
                <dt className="inline text-ink-500">Event: </dt>
                <dd className="inline">{e.eventType}</dd>
              </div>
              {e.budget != null && (
                <div>
                  <dt className="inline text-ink-500">Budget: </dt>
                  <dd className="inline">{npr(e.budget)} per person</dd>
                </div>
              )}
              {e.interests && e.interests.length > 0 && (
                <div>
                  <dt className="inline text-ink-500">Interested in: </dt>
                  <dd className="inline">{e.interests.join(", ")}</dd>
                </div>
              )}
              <div>
                <dt className="inline text-ink-500">Received: </dt>
                <dd className="inline">{formatDateTime(e.createdAt)}</dd>
              </div>
            </dl>
            {e.message && <p className="mt-3 rounded-xl bg-cream-100 p-3 text-sm whitespace-pre-line">{e.message}</p>}
          </Panel>
        </div>
      </div>
    </>
  );
}

export default function EventPage(props: PageProps<"/admin/events/[id]">) {
  return (
    <Suspense fallback={<Loading />}>
      <EventView {...props} />
    </Suspense>
  );
}
