import type { Metadata } from "next";
import { Suspense } from "react";
import Link from "next/link";
import { connection } from "next/server";
import { CalendarDays, Users } from "lucide-react";
import { MANAGERS, requireAdmin } from "@/lib/auth";
import { listEvents } from "@/lib/events";
import { EVENT_STATUS_LABELS } from "@/lib/event-math";
import { npr } from "@/lib/format";
import { REGION } from "@/lib/region";
import { Loading, PageTitle } from "@/components/admin/ui";

export const metadata: Metadata = { title: "Catering & events" };

const VIEWS = { upcoming: "Upcoming", requests: "Needs a quote", past: "Past", all: "All" } as const;
const dateOf = (d: Date) => d.toLocaleDateString("en-GB", { timeZone: REGION.timeZone, weekday: "short", day: "numeric", month: "short", year: "numeric" });
const tone: Record<string, string> = {
  new: "bg-red-50 text-red-700",
  quoted: "bg-brass-100 text-ink-700",
  accepted: "bg-amber-100 text-amber-900",
  confirmed: "bg-green-50 text-leaf-600",
  completed: "bg-cream-200 text-ink-700",
  cancelled: "bg-cream-200 text-ink-500",
  lost: "bg-cream-200 text-ink-500",
};

async function Events({ searchParams }: PageProps<"/admin/events">) {
  await connection();
  const user = await requireAdmin(MANAGERS);
  const sp = await searchParams;
  const view = (typeof sp.view === "string" && sp.view in VIEWS ? sp.view : "upcoming") as keyof typeof VIEWS;
  const rows = await listEvents(user.tenantId, view);
  return (
    <>
      <nav className="mb-5 flex flex-wrap gap-2" aria-label="Filter events">
        {Object.entries(VIEWS).map(([k, label]) => (
          <Link
            key={k}
            href={`/admin/events?view=${k}`}
            aria-current={k === view ? "page" : undefined}
            className={`rounded-full px-4 py-2 text-sm font-semibold ${k === view ? "bg-maroon-600 text-cream-50" : "bg-white text-ink-700 ring-1 ring-cream-300 hover:bg-cream-100"}`}
          >
            {label}
          </Link>
        ))}
      </nav>
      {rows.length === 0 ? (
        <p className="rounded-2xl border border-dashed border-cream-300 p-8 text-center text-ink-500">
          No events here yet. Requests from the catering page appear here.
        </p>
      ) : (
        <ul className="space-y-3">
          {rows.map((e) => (
            <li key={e.id}>
              <Link href={`/admin/events/${e.id}`} className="card flex flex-wrap items-center gap-4 p-4 hover:ring-2 hover:ring-maroon-200 sm:p-5">
                <div className="min-w-0 flex-1">
                  <p className="flex flex-wrap items-center gap-2">
                    <span className="font-display text-lg font-semibold text-maroon-800">{e.customerName}</span>
                    <span className="text-sm text-ink-500">{e.number}</span>
                    <span className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${tone[e.status]}`}>{EVENT_STATUS_LABELS[e.status]}</span>
                  </p>
                  <p className="mt-1 flex flex-wrap gap-x-4 gap-y-1 text-sm text-ink-700">
                    <span className="flex items-center gap-1.5">
                      <CalendarDays className="h-4 w-4 text-brass-500" /> {dateOf(e.eventDate)}
                      {e.eventTime ? `, ${e.eventTime}` : ""}
                    </span>
                    <span className="flex items-center gap-1.5">
                      <Users className="h-4 w-4 text-brass-500" /> {e.guests} · {e.eventType}
                    </span>
                    {e.venue && <span className="text-ink-500">{e.venue}</span>}
                  </p>
                </div>
                {e.total > 0 && (
                  <div className="text-right text-sm">
                    <p className="font-semibold text-ink-900">{npr(e.total)}</p>
                    <p className={e.paid >= e.total ? "text-leaf-600" : "text-ink-500"}>{e.paid > 0 ? `${npr(e.paid)} paid` : "Nothing paid yet"}</p>
                  </div>
                )}
              </Link>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}

export default function EventsPage(props: PageProps<"/admin/events">) {
  return (
    <>
      <PageTitle title="Catering & events">Requests from the website, quotes, advances and upcoming events.</PageTitle>
      <Suspense fallback={<Loading />}>
        <Events {...props} />
      </Suspense>
    </>
  );
}
