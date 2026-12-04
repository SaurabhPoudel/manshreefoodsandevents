import { Suspense } from "react";
import Link from "next/link";
import { connection } from "next/server";
import { ChevronLeft, ChevronRight, FileText, ImageIcon, Pencil } from "lucide-react";
import { requireAdmin } from "@/lib/auth";
import { getSettings } from "@/lib/data";
import { dayToInput, EXPENSE_METHODS, knownSuppliers, listExpenses, monthKey, monthRange } from "@/lib/finance";
import { formatDateTime, npr } from "@/lib/format";
import { Loading, PageTitle, Panel } from "@/components/admin/ui";
import { ExpenseForm } from "@/components/admin/expense-form";
import { DeleteButton } from "@/components/admin/delete-button";
import { deleteExpense, markExpensePaid } from "@/app/admin/finance/actions";

export const metadata = { title: "Expenses" };

const dateOnly = (d: Date) => formatDateTime(d).replace(/,?\s*\d{1,2}:\d{2}.*$/, "");

async function Expenses({ searchParams }: PageProps<"/admin/finance/expenses">) {
  await connection();
  const user = await requireAdmin(["owner"]);
  const sp = await searchParams;
  const now = new Date().getTime();
  const m = typeof sp.m === "string" && /^\d{4}-\d{2}$/.test(sp.m) ? sp.m : monthKey(now);
  const category = typeof sp.c === "string" ? sp.c.slice(0, 64) : "";
  const q = typeof sp.q === "string" ? sp.q.slice(0, 80) : "";
  const range = monthRange(m);
  const [rows, settings, suppliers] = await Promise.all([
    listExpenses(user.tenantId, { start: range.start, end: range.end, category: category || undefined, q }),
    getSettings(),
    knownSuppliers(user.tenantId),
  ]);
  const total = rows.reduce((a, r) => a + r.amount, 0);
  const today = dayToInput(new Date(now));
  const inMonth = m === monthKey(now) ? today : dayToInput(range.start);
  const qs = (extra: Record<string, string>) => new URLSearchParams({ m, ...(category ? { c: category } : {}), ...(q ? { q } : {}), ...extra }).toString();

  return (
    <>
      <PageTitle title="Purchase bills and expenses">
        <Link href={`/admin/finance?m=${m}`} className="text-maroon-600">
          Back to profit and loss
        </Link>
        {sp.saved ? " · Saved." : ""}
      </PageTitle>

      <Panel title="Add a bill" className="mb-6">
        <ExpenseForm
          values={{ spentOn: inMonth }}
          categories={settings.finance.expenseCategories}
          methods={EXPENSE_METHODS}
          suppliers={suppliers}
          showVat={settings.billing.vatRegistered}
        />
      </Panel>

      <div className="mb-4 flex flex-wrap items-center gap-3">
        <div className="flex items-center gap-2">
          <Link href={`/admin/finance/expenses?${qs({ m: range.prev })}`} className="rounded-lg bg-white p-2 ring-1 ring-cream-300" aria-label="Previous month">
            <ChevronLeft className="h-5 w-5" />
          </Link>
          <p className="min-w-40 text-center font-display text-lg font-semibold text-maroon-800">{range.label}</p>
          <Link href={`/admin/finance/expenses?${qs({ m: range.next })}`} className="rounded-lg bg-white p-2 ring-1 ring-cream-300" aria-label="Next month">
            <ChevronRight className="h-5 w-5" />
          </Link>
        </div>
        <form className="flex min-w-0 flex-1 flex-wrap gap-2" action="/admin/finance/expenses">
          <input type="hidden" name="m" value={m} />
          <select name="c" defaultValue={category} className="input w-auto py-2" aria-label="Category">
            <option value="">All categories</option>
            {settings.finance.expenseCategories.map((c) => (
              <option key={c}>{c}</option>
            ))}
          </select>
          <input name="q" defaultValue={q} placeholder="Supplier, bill no or note" className="input min-w-0 flex-1 py-2" aria-label="Search" />
          <button className="btn-ghost px-4 py-2">Filter</button>
        </form>
      </div>

      <p className="mb-3 text-sm text-ink-500">
        {rows.length} bill{rows.length === 1 ? "" : "s"} · <strong className="text-ink-900">{npr(total)}</strong>
      </p>
      <ul className="space-y-3">
        {rows.map((e) => (
          <li key={e.id} className="rounded-2xl bg-white p-4 shadow-soft ring-1 ring-maroon-900/5">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="min-w-0">
                <p className="font-semibold text-maroon-800">
                  {e.category}
                  {e.supplier && <span className="font-normal text-ink-700"> · {e.supplier}</span>}
                </p>
                <p className="text-xs text-ink-500">
                  {dateOnly(e.spentOn)} · {EXPENSE_METHODS[e.paymentMethod]}
                  {e.reference ? ` · Bill ${e.reference}` : ""}
                  {e.vatAmount ? ` · VAT ${npr(e.vatAmount)}` : ""}
                  {e.createdBy ? ` · added by ${e.createdBy}` : ""}
                </p>
                {e.note && <p className="mt-1 text-sm text-ink-700">{e.note}</p>}
              </div>
              <div className="text-right">
                <p className="font-display text-xl font-semibold whitespace-nowrap">{npr(e.amount)}</p>
                {!e.paid && <span className="chip bg-amber-100 text-amber-900">Owed to supplier</span>}
              </div>
            </div>
            <div className="mt-3 flex flex-wrap items-center gap-2">
              {e.files.map((f) => (
                <a
                  key={f.id}
                  href={`/admin/finance/files/${f.id}`}
                  target="_blank"
                  rel="noopener"
                  className="inline-flex max-w-56 items-center gap-1.5 rounded-lg bg-cream-100 px-2.5 py-1.5 text-xs font-semibold text-ink-700 hover:bg-cream-200"
                >
                  {f.mime === "application/pdf" ? <FileText className="h-4 w-4 shrink-0" /> : <ImageIcon className="h-4 w-4 shrink-0" />}
                  <span className="truncate">{f.name}</span>
                </a>
              ))}
              {e.files.length === 0 && <span className="text-xs text-ink-500">No bill photo</span>}
              <span className="ml-auto flex items-center gap-2">
                {!e.paid && (
                  <form action={markExpensePaid.bind(null, e.id)}>
                    <button className="rounded-lg px-2.5 py-1.5 text-xs font-semibold text-leaf-600 hover:bg-green-50">Mark paid</button>
                  </form>
                )}
                <Link href={`/admin/finance/expenses/${e.id}`} className="inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-semibold text-maroon-600 hover:bg-cream-100">
                  <Pencil className="h-3.5 w-3.5" /> Edit
                </Link>
                <DeleteButton label={`${e.category} ${npr(e.amount)}`} onDelete={deleteExpense.bind(null, e.id)} />
              </span>
            </div>
          </li>
        ))}
        {rows.length === 0 && <li className="rounded-2xl bg-white p-8 text-center text-ink-500">No bills for {range.label} yet.</li>}
      </ul>
    </>
  );
}

export default function ExpensesPage(props: PageProps<"/admin/finance/expenses">) {
  return (
    <Suspense fallback={<Loading />}>
      <Expenses {...props} />
    </Suspense>
  );
}
