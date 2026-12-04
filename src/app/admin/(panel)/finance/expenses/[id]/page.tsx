import { Suspense } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { FileText, ImageIcon } from "lucide-react";
import { requireAdmin } from "@/lib/auth";
import { getSettings } from "@/lib/data";
import { dayToInput, EXPENSE_METHODS, getExpense, knownSuppliers, monthKey } from "@/lib/finance";
import { Loading, PageTitle, Panel } from "@/components/admin/ui";
import { ExpenseForm } from "@/components/admin/expense-form";
import { DeleteButton } from "@/components/admin/delete-button";
import { deleteExpenseFile } from "@/app/admin/finance/actions";

export const metadata = { title: "Edit expense" };

async function EditExpense({ params }: PageProps<"/admin/finance/expenses/[id]">) {
  await connection();
  const user = await requireAdmin(["owner"]);
  const { id } = await params;
  const [e, settings, suppliers] = await Promise.all([getExpense(user.tenantId, id), getSettings(), knownSuppliers(user.tenantId)]);
  if (!e) notFound();
  const categories = settings.finance.expenseCategories.includes(e.category) ? settings.finance.expenseCategories : [...settings.finance.expenseCategories, e.category];
  return (
    <>
      <PageTitle title="Edit expense">
        <Link href={`/admin/finance/expenses?m=${monthKey(e.spentOn.getTime())}`} className="text-maroon-600">
          Back to expenses
        </Link>
      </PageTitle>
      <Panel className="mb-6">
        <ExpenseForm
          values={{
            id: e.id,
            spentOn: dayToInput(e.spentOn),
            amount: e.amount,
            vatAmount: e.vatAmount,
            category: e.category,
            supplier: e.supplier,
            reference: e.reference,
            paymentMethod: e.paymentMethod,
            paid: e.paid,
            note: e.note,
          }}
          categories={categories}
          methods={EXPENSE_METHODS}
          suppliers={suppliers}
          showVat={settings.billing.vatRegistered || e.vatAmount > 0}
        />
      </Panel>
      {e.files.length > 0 && (
        <Panel title="Attached bills">
          <ul className="space-y-2">
            {e.files.map((f) => (
              <li key={f.id} className="flex items-center gap-3">
                <a href={`/admin/finance/files/${f.id}`} target="_blank" rel="noopener" className="flex min-w-0 flex-1 items-center gap-2 text-sm font-semibold text-maroon-700 hover:underline">
                  {f.mime === "application/pdf" ? <FileText className="h-4 w-4 shrink-0" /> : <ImageIcon className="h-4 w-4 shrink-0" />}
                  <span className="truncate">{f.name}</span>
                </a>
                <span className="text-xs text-ink-500">{Math.ceil(f.size / 1024)} KB</span>
                <DeleteButton label={f.name} onDelete={deleteExpenseFile.bind(null, f.id)} />
              </li>
            ))}
          </ul>
        </Panel>
      )}
    </>
  );
}

export default function EditExpensePage(props: PageProps<"/admin/finance/expenses/[id]">) {
  return (
    <Suspense fallback={<Loading />}>
      <EditExpense {...props} />
    </Suspense>
  );
}
