import { Suspense } from "react";
import { notFound, redirect } from "next/navigation";
import { connection } from "next/server";
import { getOrderByToken } from "@/lib/orders";
import { esewaFormFields, esewaFormUrl } from "@/lib/payments/esewa";
import { siteUrl } from "@/lib/format";
import { AutoSubmit } from "./auto-submit";

export const metadata = { title: "Redirecting to eSewa", robots: { index: false } };

async function EsewaRedirect({ params }: PageProps<"/pay/esewa/[token]">) {
  await connection();
  const { token } = await params;
  const found = await getOrderByToken(token);
  if (!found) notFound();
  const { order } = found;
  if (order.paymentStatus === "paid" || order.paymentMethod !== "esewa" || !order.paymentRef) redirect(`/order/${token}`);
  const fields = esewaFormFields({
    totalRupees: order.total,
    transactionUuid: order.paymentRef,
    successUrl: siteUrl("/api/payments/esewa/success"),
    failureUrl: siteUrl(`/api/payments/esewa/failure?t=${token}`),
  });
  return (
    <form id="esewa" method="POST" action={esewaFormUrl()} className="space-y-4 text-center">
      {Object.entries(fields).map(([k, v]) => (
        <input key={k} type="hidden" name={k} value={v} />
      ))}
      <p className="text-lg text-ink-700">Taking you to eSewa to pay for order {order.number}…</p>
      <button type="submit" className="btn-primary">
        Continue to eSewa
      </button>
      <AutoSubmit formId="esewa" />
    </form>
  );
}

export default function Page(props: PageProps<"/pay/esewa/[token]">) {
  return (
    <main className="grid min-h-dvh place-items-center bg-cream-100 p-6">
      <Suspense fallback={<p className="text-ink-500">Preparing payment…</p>}>
        <EsewaRedirect {...props} />
      </Suspense>
    </main>
  );
}
