# Manshree Foods & Events

Website, online ordering and admin for **Manshree Foods & Events**, a Newari food and catering business in Pokhara. Built as a reusable, multi-tenant food-business platform: everything a client changes (menu, prices, delivery areas, hours, home page text, logo, reviews, FAQ, payments) lives in the database and is edited from `/admin`.

- `main` is production and deploys to https://manshreefoodsandevents.com
- All work happens on `feature/*` branches and lands through pull requests. CI (lint, types, tests, build) runs on every PR.

## What's inside

| Area | Highlights |
| --- | --- |
| Public site | Home, menu with filters, dish pages, catering, about, FAQ, contact, WhatsApp button |
| Ordering | Cart, delivery or pickup, delivery areas and fees, Nepal-time delivery slots, pre-orders up to N days ahead, order tracking page that refreshes itself |
| Payments | Khalti ePayment v2, eSewa ePay v2 (signed and verified server-side), cash on delivery |
| Admin `/admin` | Live orders board with sound alert, order status flow, today's prep sheet, menu and photo upload, sold-out toggles, categories, delivery areas, reviews, FAQ, site settings, team with roles (owner, manager, kitchen) |
| Alerts | New and paid orders to a Telegram group and/or any webhook (Zapier, n8n, Make) |
| SEO and AI search | Restaurant, Menu, FAQ and Breadcrumb structured data, sitemap, robots (AI crawlers welcome), `/llms.txt`, share image, web app manifest |

Stack: Next.js 16 (App Router, Cache Components), React 19, Tailwind CSS 4, MySQL / MariaDB with Drizzle ORM, zod, jose. Node 20.9 or newer (22 recommended).

## Run locally

```bash
cp .env.example .env.local   # then fill in DATABASE_URL and AUTH_SECRET
npm install
npm run db:setup             # create tables and sample data, plus the first admin
npm run dev                  # http://localhost:3000, admin at /admin
```

Without `DATABASE_URL` the public site still renders from built-in sample data, but ordering and admin are off.

## Deploy on Hostinger (from GitHub)

Hostinger runs Next.js on its **Node.js Web App** hosting, available on Business, Cloud Startup / Professional / Enterprise plans (and VPS with manual setup). The old static-only plans cannot run this app.

### 1. Create the database (one time)

Use the MySQL database that comes with the Hostinger plan:

1. hPanel > **Databases** > **Management** > create a database and user (note the database name, username and password).
2. Your connection string is `mysql://USERNAME:PASSWORD@localhost:3306/DATABASE`. Use the host hPanel shows if it is not `localhost`.
3. If the password has symbols, URL-encode them (`@` becomes `%40`, `#` becomes `%23`, `/` becomes `%2F`).

### 2. Create the web app

1. hPanel > **Websites** > **Create site** > **Web App**.
2. Connect `manshreefoodsandevents.com`.
3. **Import your Git repository** > **Connect with GitHub** > choose `SaurabhPoudel/manshreefoodsandevents`.
4. Build and output settings:
   - Framework preset: **Next.js**
   - Node version: **22.x**
   - Branch: **main**
   - Package manager: **npm**
   - Build command: `npm run build` (default)
5. **Environment Variables**: add the ones below, then **Deploy**.

| Variable | Value |
| --- | --- |
| `DATABASE_URL` | `mysql://USERNAME:PASSWORD@localhost:3306/DATABASE` from step 1 |
| `AUTH_SECRET` | a long random string (`openssl rand -base64 32`) |
| `NEXT_PUBLIC_SITE_URL` | `https://manshreefoodsandevents.com` |
| `TENANT_SLUG` | `manshree` |
| `SEED_ADMIN_EMAIL` / `SEED_ADMIN_PASSWORD` | the owner's admin login, created on the first deploy |
| `KHALTI_ENV` / `KHALTI_SECRET_KEY` | `live` and the live secret key from the Khalti merchant dashboard |
| `ESEWA_ENV` / `ESEWA_PRODUCT_CODE` / `ESEWA_SECRET_KEY` | `live` and the merchant code and secret from eSewa |
| `TELEGRAM_BOT_TOKEN` / `TELEGRAM_CHAT_ID` | optional order alerts |
| `ORDER_WEBHOOK_URL` | optional |

`npm run build` applies database migrations and fills a fresh database with the starter menu before building, so there is nothing to run by hand (Hostinger does not allow npm over SSH). Re-running it never overwrites what the owner edits in admin.

Leave Khalti or eSewa keys empty to hide that payment option; cash on delivery always works.

### 3. After the first deploy

1. Open `/admin`, sign in with the seed admin, and **change the password** (Team page).
2. Site settings: check phone numbers, hours, address, map pin and the ordering cut-off.
3. Menu: set the real prices and upload photos (starter prices are estimates).
4. Delivery areas: set the real areas, fees and minimum orders.
5. Submit `https://manshreefoodsandevents.com/sitemap.xml` in Google Search Console and create/claim the Google Business Profile.

### Kitchen alerts

- **Kitchen screen:** open `/admin/kitchen` on a phone or tablet in the kitchen and tap Start. It refreshes every 10 seconds, rings loudly until a new order is accepted, keeps the screen awake and warns when the internet drops. Give kitchen staff a **Kitchen** login (Team page); they land straight on this screen.
- **Telegram:** create a bot with @BotFather, add it to the kitchen's Telegram group, send one message in the group, then open `https://api.telegram.org/bot<TOKEN>/getUpdates` and copy the group's `chat.id` (starts with `-100`). Set `TELEGRAM_BOT_TOKEN` and `TELEGRAM_CHAT_ID` in Hostinger, restart, and press **Send a test alert** in Site settings.

### Updating

Every merge into `main` redeploys automatically (hPanel > Auto-deployment). Changes to `NEXT_PUBLIC_*` variables need a redeploy; other variables need an app restart.

## Scripts

| Command | What it does |
| --- | --- |
| `npm run dev` | local dev server |
| `npm run build` | migrate + seed (when `DATABASE_URL` is set), then production build |
| `npm run start` | serve the production build |
| `npm run lint` / `typecheck` / `test` | checks run in CI |
| `npm run db:generate` | create a migration after editing `src/db/schema.ts` |
| `npm run db:setup` | migrate and seed by hand |

## Customers and marketing

- Every order creates or updates a customer (by phone) with order count, spend and last order. Admin → **Customers** has segments (subscribed, regulars, lapsed 30+ days, ordered once), search, staff notes and full order history.
- Checkout has an optional, unticked **offers** box. Consent is stored with its time; staff can withdraw it but never grant it.
- **Export for marketing** gives a CSV of subscribed customers only, each with a personal unsubscribe link to put in every message. Unsubscribing takes one tap and is recorded.
- Customers can **Order this again** from their order page (today's prices; dishes no longer on the menu are skipped).
- Cancelling an order always needs a reason (presets editable in Site settings). The customer sees it, the kitchen gets a Telegram alert, and the dashboard shows cancellations, lost value and top reasons for the last 30 days.

## Counter (POS) and receipts

- **Counter screen.** Staff open `/admin/pos` (Admin → Counter (POS)) on a tablet, phone or laptop for walk-in and phone orders. It supports takeaway, or dine-in with a table.
- **Taking payment.** Cash shows the change to give. QR shows the business's eSewa, Khalti, Fonepay or bank QR, and staff confirm once the money arrives.
- **Pay later.** "Send to kitchen, pay later" opens a table bill. Take payment from **Open bills** when the table is ready to pay.
- **Kitchen screen.** Counter orders appear on it straight away, marked Dine-in · T2 or Takeaway.
- **Bill numbers.** Every paid order, online or counter, gets a sequential bill number (for example INV-1001). Numbers are never reused.
- **Receipts.** `/receipt/<tracking token>` is formatted for 80 mm thermal printers (Chrome's print dialog) and also works as a shareable link. The counter can send it on WhatsApp when the customer gives a phone number.
- **Settings.** Site settings → Counter and receipts covers tables, the registered business name, PAN/VAT number, the VAT rate, the bill prefix, the receipt footer and up to three payment QR codes.
- **VAT.** When "VAT registered" is on, bills print as "Tax invoice", with the taxable amount and VAT split out of VAT-inclusive prices. Check with your accountant whether your turnover requires IRD-approved billing software.
- **Cashier role.** A **Cashier** team role can use the counter, orders and kitchen screen, but not menu, settings or team.

## Owner finance (profit, expenses, bills)

Only the **owner** role sees **Finance (owner)** in the admin. Managers, cashiers and kitchen staff cannot open it, its files or its exports.

- **Add purchase bill:** date, amount, category, supplier, payment method (cash, bank, wallet or on credit) and photos or PDFs of the bill. On a phone the picker opens the camera. Up to 6 files of 8 MB each are stored in the database, so they are included in database backups.
- **Profit and loss** for each month:
  - Sales count an order once it is paid. A cash-on-delivery order counts once it is delivered.
  - The page shows where sales came from, where money went, money not yet collected, and what you owe suppliers.
  - It also shows a VAT estimate when VAT registration is on in Site settings.
- **For your accountant:** monthly sales and expense spreadsheets (CSV, opens in Excel).
- **Expense categories** are edited in Site settings.

## Printers (receipts, kitchen tickets, cash drawer)

Open **Admin → Printer** on each tablet or computer that has a printer. Settings are saved per device.

- **How it prints:**
  - **Print dialog:** any printer the device can already use.
  - **USB cable:** WebUSB. Works in Chrome on Android tablets, Mac, Linux and ChromeOS. On Windows it needs the WinUSB driver, so on Windows use the print dialog or a COM port instead.
  - **Bluetooth:** Web Bluetooth, for Bluetooth LE thermal printers.
  - **Serial / COM port:** Web Serial, which also covers Bluetooth printers paired in Windows.
  - USB, Bluetooth and serial send ESC/POS commands straight to the printer, which works with most 58 mm and 80 mm thermal printers.
- **What prints automatically:**
  - Kitchen tickets for new orders on the kitchen screen.
  - A kitchen ticket when the counter places an order.
  - The receipt as soon as a bill is paid.
  - The cash drawer opens on cash payments. It plugs into the printer's RJ11 port.
- **Manual print buttons** are on the kitchen tickets, the counter's done screen and each order page.
- **Silent printing with the print dialog:** start Chrome with `--kiosk-printing` so it prints without asking.
- **Nepali text:** direct printing uses English letters only. Use the print dialog for Nepali text.

## Promo codes

**Admin → Promo codes** (owner and manager) creates codes for:
- a percentage off (with an optional cap),
- a fixed amount off,
- or free delivery.

Each code can have:
- a minimum order,
- start and end dates,
- a total use limit,
- a limit per customer (by phone number),
- first-order-only,
- and where it works: website, counter, or both.

Codes marked **Show on the checkout page** appear as tappable offers at checkout. At the counter, type the code under the cart.

Cancelling an order gives its use back. A code that was used can be switched off but not deleted, so old orders still show where their discount came from.

## Loyalty points

Switch on in **Site settings → Loyalty points** and set:
- points per 100 spent,
- what a point is worth,
- the minimum balance needed to spend,
- and the most of a bill that points can pay.

**Earning:**
- Customers earn on food spend, by mobile number.
- Points are added when an order is paid. Cash-on-delivery orders earn when placed.
- Points are taken back if the order is cancelled.
- The order page tells the customer how many points they earned.

**Spending:**
- Customers spend points **at the counter**: type their mobile number, and the counter shows their balance and a "Use points" box.
- Online spending is left out on purpose until customers can log in with an OTP. Without one, anyone who knows a phone number could spend someone else's points.

**Admin:** each customer's page shows their balance and history, and managers can add or remove points with a reason.

## Catering and events

- **Requests:** customers fill in the form on `/catering` (event type, date, guests, venue, dishes they like). Each request gets a number like EV-1001 and a private page at `/quote/<link>`. A Telegram alert is sent when Telegram is set up.
- **Quotes:** in **Admin → Catering & events**, build the quote:
  - Add menu items (per-person menus use the guest count) or custom lines.
  - Add a discount, the advance to confirm (default from Site settings), and how long the quote stays valid.
  - **Save and send** puts the quote on the customer's page. Share it with the WhatsApp button or the copy link.
- **Accepting and paying:**
  - The customer taps **Accept** on their page.
  - The page then shows the advance due, the counter payment QR codes and the payment note from Site settings.
  - Staff record each advance, payment or refund. Once the advance is covered, the event is confirmed.
- **Finance:** catering payments count as income in Profit and loss.

## Ratings and refunds

- **Ratings:**
  - Once an order is delivered, the customer's order page asks "How was your food?" with stars, quick tags and a comment. Each order can be rated once.
  - Ratings of 3 stars or less send a Telegram alert, so the owner can follow up.
  - **Admin → Reviews & FAQ** shows the 30-day average and recent ratings. Good ratings with a comment can be shown on the website as reviews, using first name and initial only.
- **Refunds:**
  - On a paid order, managers can record a full or partial refund with the method and reason. Money paid by Khalti or eSewa is returned from the merchant dashboard first, then recorded here.
  - Refunds show on the order page, the receipt and the customer's order page.
  - Profit and loss takes refunds off in the month they were given.
  - A full refund also removes the order from the customer's totals and loyalty points.

## Reusing for another client

Each business is a row in `tenants`, and every table is scoped by `tenant_id`. Deploy the same code with a different `TENANT_SLUG` (and its own database or the same one), set the region variables in `.env.example` (time zone, currency, phone format), then brand it entirely from `/admin`.
