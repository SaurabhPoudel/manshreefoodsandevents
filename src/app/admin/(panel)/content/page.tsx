import { Suspense } from "react";
import { asc, eq } from "drizzle-orm";
import { connection } from "next/server";
import { db, schema as s } from "@/db";
import { requireAdmin, MANAGERS } from "@/lib/auth";
import { Loading, PageTitle, Panel } from "@/components/admin/ui";
import { DeleteButton } from "@/components/admin/delete-button";
import { deleteFaq, deleteTestimonial, saveFaq, saveTestimonial } from "@/app/admin/actions";

type T = typeof s.testimonials.$inferSelect;
type F = typeof s.faqs.$inferSelect;

function ReviewForm({ t }: { t?: T }) {
  return (
    <form action={saveTestimonial} className="grid gap-3 md:grid-cols-[1fr_1fr_90px_80px]">
      <input type="hidden" name="id" value={t?.id ?? ""} />
      <label>
        <span className="label">Customer name</span>
        <input name="name" defaultValue={t?.name} required className="input" />
      </label>
      <label>
        <span className="label">Source</span>
        <input name="source" defaultValue={t?.source ?? ""} placeholder="Google, TikTok…" className="input" />
      </label>
      <label>
        <span className="label">Stars</span>
        <input name="rating" type="number" min={1} max={5} defaultValue={t?.rating ?? 5} className="input" />
      </label>
      <label>
        <span className="label">Order</span>
        <input name="sort" type="number" defaultValue={t?.sort ?? 0} className="input" />
      </label>
      <label className="md:col-span-4">
        <span className="label">Review</span>
        <textarea name="text" rows={2} defaultValue={t?.text} required className="input" />
      </label>
      <div className="flex items-center justify-between md:col-span-4">
        <label className="flex items-center gap-2 text-sm">
          <input type="checkbox" name="active" defaultChecked={t?.active ?? true} className="h-5 w-5 accent-maroon-600" /> Show on website
        </label>
        <div className="flex gap-1">
          {t && <DeleteButton label="this review" onDelete={deleteTestimonial.bind(null, t.id)} />}
          <button className="btn-primary px-4 py-2">{t ? "Save" : "Add review"}</button>
        </div>
      </div>
    </form>
  );
}

function FaqForm({ f }: { f?: F }) {
  return (
    <form action={saveFaq} className="grid gap-3 md:grid-cols-[1fr_80px]">
      <input type="hidden" name="id" value={f?.id ?? ""} />
      <label>
        <span className="label">Question</span>
        <input name="question" defaultValue={f?.question} required className="input" />
      </label>
      <label>
        <span className="label">Order</span>
        <input name="sort" type="number" defaultValue={f?.sort ?? 0} className="input" />
      </label>
      <label className="md:col-span-2">
        <span className="label">Answer</span>
        <textarea name="answer" rows={2} defaultValue={f?.answer} required className="input" />
      </label>
      <div className="flex items-center justify-between md:col-span-2">
        <label className="flex items-center gap-2 text-sm">
          <input type="checkbox" name="active" defaultChecked={f?.active ?? true} className="h-5 w-5 accent-maroon-600" /> Show on website
        </label>
        <div className="flex gap-1">
          {f && <DeleteButton label="this question" onDelete={deleteFaq.bind(null, f.id)} />}
          <button className="btn-primary px-4 py-2">{f ? "Save" : "Add question"}</button>
        </div>
      </div>
    </form>
  );
}

async function Content() {
  await connection();
  const user = await requireAdmin(MANAGERS);
  const [reviews, faqs] = await Promise.all([
    db().select().from(s.testimonials).where(eq(s.testimonials.tenantId, user.tenantId)).orderBy(asc(s.testimonials.sort)),
    db().select().from(s.faqs).where(eq(s.faqs.tenantId, user.tenantId)).orderBy(asc(s.faqs.sort)),
  ]);
  return (
    <>
      <PageTitle title="Reviews & FAQ">Customer reviews show on the home page. Questions show on the FAQ page and help Google and AI assistants answer about you.</PageTitle>
      <div className="grid gap-8 2xl:grid-cols-2">
        <div className="space-y-4">
          <h2 className="font-display text-2xl font-semibold text-maroon-800">Reviews</h2>
          {reviews.map((t) => (
            <Panel key={t.id}>
              <ReviewForm t={t} />
            </Panel>
          ))}
          <Panel title="Add a review">
            <ReviewForm />
          </Panel>
        </div>
        <div className="space-y-4">
          <h2 className="font-display text-2xl font-semibold text-maroon-800">Questions</h2>
          {faqs.map((f) => (
            <Panel key={f.id}>
              <FaqForm f={f} />
            </Panel>
          ))}
          <Panel title="Add a question">
            <FaqForm />
          </Panel>
        </div>
      </div>
    </>
  );
}

export default function Page() {
  return (
    <Suspense fallback={<Loading />}>
      <Content />
    </Suspense>
  );
}
