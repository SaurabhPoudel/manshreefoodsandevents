"use client";

import { useActionState } from "react";
import { Loader2 } from "lucide-react";
import { saveSettings } from "@/app/admin/actions";
import type { SiteSettings } from "@/lib/settings-schema";
import { Field, Panel, Toggle } from "./ui";

export function SettingsForm({ s, payments }: { s: SiteSettings; payments: { khalti: boolean; esewa: boolean } }) {
  const [state, action, pending] = useActionState(saveSettings, undefined);
  return (
    <form action={action} className="space-y-6">
      <div className="grid gap-6 xl:grid-cols-2">
        <Panel title="Ordering">
          <div className="space-y-3">
            <Toggle name="ordering.acceptingOrders" label="Accept online orders" defaultChecked={s.ordering.acceptingOrders} />
            <Toggle name="ordering.pickupEnabled" label="Allow pickup" defaultChecked={s.ordering.pickupEnabled} />
            <Toggle name="ordering.codEnabled" label="Cash on delivery" defaultChecked={s.ordering.codEnabled} />
            <Toggle name="ordering.khaltiEnabled" label={`Khalti${payments.khalti ? "" : " (add KHALTI_SECRET_KEY to switch on)"}`} defaultChecked={s.ordering.khaltiEnabled} />
            <Toggle name="ordering.esewaEnabled" label={`eSewa${payments.esewa ? "" : " (add eSewa keys to switch on)"}`} defaultChecked={s.ordering.esewaEnabled} />
          </div>
          <div className="mt-5 grid gap-4 sm:grid-cols-2">
            <Field label="Same-day cut-off" hint="24-hour time, Nepal">
              <input name="ordering.sameDayCutoff" type="time" defaultValue={s.ordering.sameDayCutoff} className="input" />
            </Field>
            <Field label="Lead time (minutes)">
              <input name="ordering.leadTimeMinutes" type="number" min={0} defaultValue={s.ordering.leadTimeMinutes} className="input" />
            </Field>
            <Field label="First delivery slot">
              <input name="ordering.slotStart" type="time" defaultValue={s.ordering.slotStart} className="input" />
            </Field>
            <Field label="Last delivery slot ends">
              <input name="ordering.slotEnd" type="time" defaultValue={s.ordering.slotEnd} className="input" />
            </Field>
            <Field label="Slot length (minutes)">
              <input name="ordering.slotMinutes" type="number" min={15} step={15} defaultValue={s.ordering.slotMinutes} className="input" />
            </Field>
            <Field label="Pre-order up to (days ahead)">
              <input name="ordering.maxDaysAhead" type="number" min={0} max={60} defaultValue={s.ordering.maxDaysAhead} className="input" />
            </Field>
            <Field label="Minimum order (Rs)">
              <input name="ordering.minOrder" type="number" min={0} defaultValue={s.ordering.minOrder} className="input" />
            </Field>
            <Field label="Notice on home page" hint="e.g. Tihar orders close on Friday">
              <input name="ordering.notice" defaultValue={s.ordering.notice} className="input" />
            </Field>
            <div className="sm:col-span-2">
              <Field label="Cancel reasons" hint="One per line. Staff pick one (or type their own) when cancelling; customers see it.">
                <textarea name="ordering.cancelReasons" rows={4} defaultValue={s.ordering.cancelReasons.join("\n")} className="input" />
              </Field>
            </div>
          </div>
        </Panel>

        <Panel title="Counter and receipts">
          <div className="space-y-3">
            <Toggle name="pos.enabled" label="Use the counter (POS) for walk-in and phone orders" defaultChecked={s.pos.enabled} />
            <Toggle name="pos.dineInEnabled" label="Offer dine-in with tables" defaultChecked={s.pos.dineInEnabled} />
            <Toggle name="billing.vatRegistered" label="VAT registered (show VAT on bills; prices include VAT)" defaultChecked={s.billing.vatRegistered} />
          </div>
          <div className="mt-5 grid gap-4 sm:grid-cols-2">
            <Field label="Tables" hint="Comma separated, e.g. T1, T2, Terrace. Leave empty to type a table name.">
              <input name="pos.tables" defaultValue={s.pos.tables.join(", ")} className="input" />
            </Field>
            <Field label="Registered business name" hint="Printed on bills. Leave empty to use the brand name.">
              <input name="billing.legalName" defaultValue={s.billing.legalName} maxLength={120} className="input" />
            </Field>
            <Field label="PAN / VAT number" hint="Leave empty to leave it off bills">
              <input name="billing.pan" defaultValue={s.billing.pan} maxLength={20} className="input" />
            </Field>
            <Field label="VAT rate (%)">
              <input name="billing.vatRate" type="number" min={0} max={50} step="0.01" defaultValue={s.billing.vatRate} className="input" />
            </Field>
            <Field label="Bill number prefix" hint="Bills look like INV-1001. Letters, numbers and dashes.">
              <input name="billing.billPrefix" defaultValue={s.billing.billPrefix} maxLength={12} className="input" />
            </Field>
            <Field label="Receipt footer">
              <input name="billing.receiptFooter" defaultValue={s.billing.receiptFooter} maxLength={200} className="input" />
            </Field>
          </div>
          <div className="mt-5">
            <Field label="Expense categories (owner finance)" hint="One per line. Used when adding purchase bills.">
              <textarea name="finance.expenseCategories" rows={4} defaultValue={s.finance.expenseCategories.join("\n")} className="input" />
            </Field>
          </div>
          <p className="label mt-5">Payment QR codes</p>
          <p className="mb-3 text-xs text-ink-500">
            Upload the QR from your eSewa, Khalti, Fonepay or bank app. The counter shows it to customers; staff confirm once the money arrives.
          </p>
          <div className="grid gap-4 sm:grid-cols-3">
            {[0, 1, 2].map((i) => {
              const qr = s.pos.qrCodes[i];
              return (
                <div key={i} className="space-y-2 rounded-xl bg-cream-50 p-3 ring-1 ring-cream-200">
                  <input name={`pos.qr.${i}.label`} defaultValue={qr?.label ?? ""} placeholder={["eSewa", "Fonepay", "Khalti"][i]} maxLength={40} className="input py-2" aria-label={`QR ${i + 1} name`} />
                  <input type="hidden" name={`pos.qr.${i}.url`} defaultValue={qr?.imageUrl ?? ""} />
                  <input name={`qrFile${i}`} type="file" accept="image/*" className="block w-full text-xs" aria-label={`QR ${i + 1} image`} />
                  {qr?.imageUrl && (
                    <>
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img src={qr.imageUrl} alt={`${qr.label} QR`} className="h-24 w-24 rounded-lg bg-white object-contain" />
                      <label className="flex items-center gap-2 text-xs text-ink-700">
                        <input type="checkbox" name={`pos.qr.${i}.remove`} className="accent-maroon-600" /> Remove
                      </label>
                    </>
                  )}
                </div>
              );
            })}
          </div>
        </Panel>

        <Panel title="Catering and events">
          <div className="grid gap-4 sm:grid-cols-3">
            <Field label="Smallest party">
              <input name="catering.minGuests" type="number" min={1} defaultValue={s.catering.minGuests} className="input" />
            </Field>
            <Field label="Advance to confirm (%)">
              <input name="catering.depositPercent" type="number" min={0} max={100} defaultValue={s.catering.depositPercent} className="input" />
            </Field>
            <Field label="Quote valid for (days)">
              <input name="catering.quoteValidDays" type="number" min={1} max={90} defaultValue={s.catering.quoteValidDays} className="input" />
            </Field>
          </div>
          <div className="mt-4 grid gap-4">
            <Field label="Event types" hint="One per line, shown on the request form">
              <textarea name="catering.eventTypes" rows={4} defaultValue={s.catering.eventTypes.join("\n")} className="input" />
            </Field>
            <Field label="How to pay the advance" hint="Shown on quotes, e.g. bank name and account number. The counter QR codes are shown too.">
              <textarea name="catering.paymentNote" rows={2} maxLength={400} defaultValue={s.catering.paymentNote} className="input" />
            </Field>
          </div>
        </Panel>

        <Panel title="Loyalty points">
          <div className="space-y-3">
            <Toggle name="loyalty.enabled" label="Give customers points on every order (by phone number)" defaultChecked={s.loyalty.enabled} />
          </div>
          <div className="mt-5 grid gap-4 sm:grid-cols-2">
            <Field label="Points per 100 spent" hint="5 means a Rs 1,000 order earns 50 points">
              <input name="loyalty.pointsPer100" type="number" min={0} max={100} step="0.5" defaultValue={s.loyalty.pointsPer100} className="input" />
            </Field>
            <Field label="Value of 1 point" hint="In rupees when spent">
              <input name="loyalty.pointValue" type="number" min={0.01} max={100} step="0.01" defaultValue={s.loyalty.pointValue} className="input" />
            </Field>
            <Field label="Points needed before spending">
              <input name="loyalty.minRedeem" type="number" min={0} defaultValue={s.loyalty.minRedeem} className="input" />
            </Field>
            <Field label="Most of a bill points can pay (%)">
              <input name="loyalty.maxRedeemPercent" type="number" min={1} max={100} defaultValue={s.loyalty.maxRedeemPercent} className="input" />
            </Field>
          </div>
          <p className="mt-3 text-xs text-ink-500">
            Points are earned when an order is paid (cash on delivery: when placed) and taken back if it is cancelled. Customers spend them at the counter, where staff can see who they are.
          </p>
        </Panel>

        <Panel title="Contact & hours">
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Phone numbers" hint="Comma separated">
              <input name="contact.phones" defaultValue={s.contact.phones.join(", ")} className="input" />
            </Field>
            <Field label="WhatsApp number" hint="With country code, e.g. 9779856049945">
              <input name="contact.whatsapp" defaultValue={s.contact.whatsapp} className="input" />
            </Field>
            <Field label="Email">
              <input name="contact.email" type="email" defaultValue={s.contact.email} className="input" />
            </Field>
            <Field label="City">
              <input name="contact.city" defaultValue={s.contact.city} className="input" />
            </Field>
            <div className="sm:col-span-2">
              <Field label="Address">
                <input name="contact.address" defaultValue={s.contact.address} className="input" />
              </Field>
            </div>
            <div className="sm:col-span-2">
              <Field label="Google Maps link">
                <input name="contact.mapUrl" defaultValue={s.contact.mapUrl} className="input" />
              </Field>
            </div>
            <Field label="Latitude">
              <input name="contact.latitude" defaultValue={s.contact.latitude} className="input" />
            </Field>
            <Field label="Longitude">
              <input name="contact.longitude" defaultValue={s.contact.longitude} className="input" />
            </Field>
            <div className="sm:col-span-2">
              <Field label="Opening hours" hint="One line each, like: Every day: 08:00 - 20:00">
                <textarea name="hours" rows={3} defaultValue={s.hours.map((h) => `${h.days}: ${h.open} - ${h.close}`).join("\n")} className="input" />
              </Field>
            </div>
          </div>
        </Panel>

        <Panel title="Brand">
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Business name">
              <input name="brand.name" defaultValue={s.brand.name} className="input" />
            </Field>
            <Field label="Short name">
              <input name="brand.shortName" defaultValue={s.brand.shortName} className="input" />
            </Field>
            <Field label="Tagline">
              <input name="brand.tagline" defaultValue={s.brand.tagline} className="input" />
            </Field>
            <Field label="Nepali tagline">
              <input name="brand.taglineNe" defaultValue={s.brand.taglineNe} className="input font-nepali" />
            </Field>
            <div className="sm:col-span-2">
              <Field label="About the business" hint="Short description used in the footer and by search engines">
                <textarea name="brand.description" rows={3} defaultValue={s.brand.description} className="input" />
              </Field>
            </div>
            <Field label="Logo" hint="Square image works best">
              <input type="hidden" name="brand.logoUrl" defaultValue={s.brand.logoUrl} />
              <input name="logoFile" type="file" accept="image/*" className="block w-full text-sm" />
              {s.brand.logoUrl && (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={s.brand.logoUrl} alt="Current logo" className="mt-2 h-16 w-16 rounded-full object-cover" />
              )}
            </Field>
          </div>
        </Panel>

        <Panel title="Social links">
          <div className="space-y-4">
            <Field label="TikTok">
              <input name="social.tiktok" defaultValue={s.social.tiktok} className="input" />
            </Field>
            <Field label="Instagram">
              <input name="social.instagram" defaultValue={s.social.instagram} className="input" />
            </Field>
            <Field label="Facebook">
              <input name="social.facebook" defaultValue={s.social.facebook} className="input" />
            </Field>
          </div>
        </Panel>

        <Panel title="Home page" className="xl:col-span-2">
          <div className="grid gap-4 md:grid-cols-2">
            <Field label="Small heading">
              <input name="home.heroEyebrow" defaultValue={s.home.heroEyebrow} className="input" />
            </Field>
            <Field label="Hero photo" hint="Wide food photo, at least 1600px">
              <input type="hidden" name="home.heroImage" defaultValue={s.home.heroImage} />
              <input name="heroFile" type="file" accept="image/*" className="block w-full text-sm" />
            </Field>
            <div className="md:col-span-2">
              <Field label="Main headline">
                <input name="home.heroTitle" defaultValue={s.home.heroTitle} className="input" />
              </Field>
            </div>
            <div className="md:col-span-2">
              <Field label="Intro text">
                <textarea name="home.heroSubtitle" rows={2} defaultValue={s.home.heroSubtitle} className="input" />
              </Field>
            </div>
            <Field label="Highlights" hint="One per line: value | label">
              <textarea name="home.stats" rows={3} defaultValue={s.home.stats.map((x) => `${x.value} | ${x.label}`).join("\n")} className="input" />
            </Field>
            <Field label="Our story">
              <textarea name="home.story" rows={5} defaultValue={s.home.story} className="input" />
            </Field>
          </div>
        </Panel>

        <Panel title="Search engines & AI assistants" className="xl:col-span-2">
          <div className="grid gap-4 md:grid-cols-2">
            <Field label="Page title" hint="About 60 characters">
              <input name="seo.title" defaultValue={s.seo.title} className="input" />
            </Field>
            <Field label="Keywords" hint="Comma separated">
              <input name="seo.keywords" defaultValue={s.seo.keywords.join(", ")} className="input" />
            </Field>
            <div className="md:col-span-2">
              <Field label="Description" hint="About 155 characters, shown in Google results">
                <textarea name="seo.description" rows={2} defaultValue={s.seo.description} className="input" />
              </Field>
            </div>
          </div>
        </Panel>
      </div>

      <div className="sticky bottom-4 flex items-center justify-end gap-4 rounded-2xl bg-white/90 p-4 shadow-lift ring-1 ring-maroon-900/5 backdrop-blur">
        {state?.error && <p className="text-sm text-maroon-700">{state.error}</p>}
        {state?.ok && <p className="text-sm text-leaf-600">{state.message}</p>}
        <button disabled={pending} className="btn-primary">
          {pending && <Loader2 className="h-4 w-4 animate-spin" />} Save settings
        </button>
      </div>
    </form>
  );
}
