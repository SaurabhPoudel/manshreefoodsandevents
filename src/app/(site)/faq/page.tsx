import type { Metadata } from "next";
import { getFaqs, getSettings } from "@/lib/data";
import { JsonLd, faqJsonLd } from "@/lib/seo";

export async function generateMetadata(): Promise<Metadata> {
  const { brand, contact } = await getSettings();
  return {
    title: "Frequently asked questions",
    description: `Delivery areas, ordering times, payments, bulk and party orders: answers to common questions about ${brand.name} in ${contact.city}.`,
    alternates: { canonical: "/faq" },
  };
}

export default async function FaqPage() {
  const faqs = await getFaqs();
  return (
    <div className="container-x max-w-3xl py-16">
      <JsonLd data={faqJsonLd(faqs)} />
      <p className="eyebrow text-center">Help</p>
      <h1 className="h-display mt-3 text-center text-4xl sm:text-5xl">Frequently asked questions</h1>
      <div className="mt-12 space-y-4">
        {faqs.map((f) => (
          <details key={f.id} className="card group p-6 open:shadow-lift">
            <summary className="flex cursor-pointer list-none items-center justify-between gap-4 font-display text-lg font-semibold text-maroon-800">
              {f.question}
              <span className="text-2xl text-brass-500 transition group-open:rotate-45">+</span>
            </summary>
            <p className="mt-3 leading-relaxed text-ink-700">{f.answer}</p>
          </details>
        ))}
      </div>
    </div>
  );
}
