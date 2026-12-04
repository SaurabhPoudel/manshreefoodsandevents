"use server";

import { randomUUID } from "node:crypto";
import { and, eq } from "drizzle-orm";
import { redirect } from "next/navigation";
import { refresh } from "next/cache";
import { db, schema as s } from "@/db";
import { requireAdmin } from "@/lib/auth";
import { getSettings } from "@/lib/data";
import { dayFromInput, EXPENSE_METHODS, isPdf, monthKey, type ExpenseMethod } from "@/lib/finance";
import { sniffImage } from "@/lib/security/image";

export type ExpenseState = { ok?: boolean; error?: string; message?: string; nonce?: string } | undefined;

const MAX_FILE = 8 * 1024 * 1024;
const MAX_FILES = 6;
const str = (f: FormData, k: string, max = 200) => String(f.get(k) ?? "").trim().slice(0, max);
const money = (f: FormData, k: string) => {
  const v = Number(String(f.get(k) ?? "").replace(/,/g, ""));
  return Number.isFinite(v) ? Math.round(v) : NaN;
};

/** Finance is owner-only: purchase bills and profit are not for staff. */
const owner = () => requireAdmin(["owner"]);

/** Reads uploaded bill photos/PDFs, trusting only the file contents (never the browser's claimed type). */
async function readFiles(form: FormData) {
  const files = form.getAll("files").filter((f): f is File => f instanceof File && f.size > 0);
  if (files.length > MAX_FILES) throw new Error(`Attach up to ${MAX_FILES} files at a time.`);
  const out: { name: string; mime: string; bytes: Buffer }[] = [];
  for (const f of files) {
    if (f.size > MAX_FILE) throw new Error(`${f.name} is over 8 MB. Take the photo at a lower size and try again.`);
    const bytes = Buffer.from(await f.arrayBuffer());
    const mime = sniffImage(bytes) ?? (isPdf(bytes) ? "application/pdf" : null);
    if (!mime) throw new Error(`${f.name} is not a photo or PDF.`);
    out.push({ name: f.name.replace(/[^\w.\- ()]/g, "_").slice(0, 150) || "bill", mime, bytes });
  }
  return out;
}

export async function saveExpense(_: ExpenseState, form: FormData): Promise<ExpenseState> {
  const user = await owner();
  const { finance } = await getSettings();
  const id = str(form, "id", 36);
  const spentOn = dayFromInput(str(form, "spentOn", 10));
  const amount = money(form, "amount");
  const vatAmount = money(form, "vatAmount") || 0;
  const category = str(form, "category", 64);
  const method = str(form, "paymentMethod", 16) as ExpenseMethod;
  if (!spentOn) return { error: "Pick the date of the bill." };
  if (spentOn.getTime() > Date.now() + 2 * 86_400_000) return { error: "The date is in the future." };
  if (!Number.isFinite(amount) || amount <= 0 || amount > 100_000_000) return { error: "Enter the amount paid." };
  if (vatAmount < 0 || vatAmount > amount) return { error: "VAT can't be more than the amount." };
  if (!category || (!finance.expenseCategories.includes(category) && category !== "Other")) return { error: "Choose a category." };
  if (!(method in EXPENSE_METHODS)) return { error: "Choose how it was paid." };

  let files: Awaited<ReturnType<typeof readFiles>>;
  try {
    files = await readFiles(form);
  } catch (e) {
    return { error: (e as Error).message };
  }

  const values = {
    spentOn,
    amount,
    vatAmount,
    category,
    supplier: str(form, "supplier", 120) || null,
    reference: str(form, "reference", 64) || null,
    paymentMethod: method,
    paid: method === "credit" ? form.get("paid") === "on" : true,
    note: str(form, "note", 1000) || null,
  };
  const expenseId = id || randomUUID();
  await db().transaction(async (tx) => {
    if (id) {
      const [result] = await tx
        .update(s.expenses)
        .set({ ...values, updatedAt: new Date() })
        .where(and(eq(s.expenses.id, id), eq(s.expenses.tenantId, user.tenantId)));
      if (result.affectedRows === 0) throw new Error("not found");
    } else {
      await tx.insert(s.expenses).values({ id: expenseId, tenantId: user.tenantId, createdBy: user.name, ...values });
    }
    for (const f of files) {
      await tx.insert(s.expenseFiles).values({ tenantId: user.tenantId, expenseId, name: f.name, mime: f.mime, size: f.bytes.length, bytes: f.bytes });
    }
  });
  if (id) redirect(`/admin/finance/expenses?m=${monthKey(spentOn.getTime())}&saved=1`);
  refresh();
  return { ok: true, nonce: randomUUID(), message: `Saved${files.length ? ` with ${files.length} file${files.length > 1 ? "s" : ""}` : ""}.` };
}

export async function deleteExpense(id: string) {
  const user = await owner();
  await db().delete(s.expenses).where(and(eq(s.expenses.id, id), eq(s.expenses.tenantId, user.tenantId)));
  refresh();
}

export async function deleteExpenseFile(id: string) {
  const user = await owner();
  await db().delete(s.expenseFiles).where(and(eq(s.expenseFiles.id, id), eq(s.expenseFiles.tenantId, user.tenantId)));
  refresh();
}

export async function markExpensePaid(id: string) {
  const user = await owner();
  await db()
    .update(s.expenses)
    .set({ paid: true, updatedAt: new Date() })
    .where(and(eq(s.expenses.id, id), eq(s.expenses.tenantId, user.tenantId)));
  refresh();
}
