# Marketplace

Bilingual (English, Arabic) B2B sourcing marketplace. The name is in `brand/brand.json` and nowhere else. This folder is independent of `../ledger`.

## Commands
```
npm install
npm run setup        # needs Docker. Starts the database, login, storage and test inbox, writes .env.local
npm run demo:add     # optional labelled demo accounts, suppliers and products, local only
npm run dev          # http://localhost:3000, emails at http://127.0.0.1:54324
```
| Command | Does |
| --- | --- |
| `npm run lint`, `npm run typecheck`, `npm test` | Code, types, unit tests |
| `npm run test:db` | Permission and rule tests in the database |
| `npm run build` then `npm run test:e2e` | Browser tests on the production build. First time: `npx playwright install chromium` |
| `npm run admin:create -- email`, `admin:remove` | Makes a confirmed account an admin, or takes it back. The only way |
| `npm run backup`, `npm run restore -- backups/<name>` | Database and files. Restore only into an empty database. Details in `docs/deployment.md` |
| `npm run demo:remove` | Removes everything demo:add made |
| `npm run db:types` | After a migration. `npm run setup` applies new migrations and keeps the data |
| `npm run brand:build` | After editing `brand.json` or the `emails` texts. Then restart the database: `npm run db:stop`, `npm run setup` |
| `npm run db:reset` | Empties the local database and runs every migration |

If the image registry refuses downloads, set `SUPABASE_INTERNAL_IMAGE_REGISTRY=docker.io`.

## Rules
- Design: `brand/DESIGN.md` wins over everything else in `brand/`. Use its classes and tokens. `src/app/app.css` is layout glue only.
- Texts: `messages/en.json` and `messages/ar.json`. Write `[brand]` for the name. Lint rejects words in components.
- Permissions live in the database. A new table needs: RLS on, revoke all, explicit grants, policies, tests. Helpers are in the private `app` schema.
- The view `app.access` is the only definition of public, expired, suspended. `app.supplier_access()` reads it for one supplier. For a list, join the view: calling the function per row is slow.
- `serviceDb()` bypasses every rule. Use it only where there is no user.
- Never return an email or phone to another person. A pgTAP test lists the only tables that may hold them.
- Every screen: loading, empty and error states, 375, 768 and 1280px, both languages, keyboard, one blue button.
- `loading.tsx` belongs under `(private)` only. Above a public page it turns 404 into 200. Public pages use `<Suspense>` around the slow part.
- Actions on suppliers and applications are database functions that check the person and the stage. Server actions only validate and translate errors (`src/lib/action-result.ts`).
- Uploads go through `/api/supplier-files`, `/api/messages` and `/api/request-files` only: checked by content, images redrawn as WebP. Private files are read through `/api/files`.
- A client component's group of texts must be in the list in `src/app/[locale]/layout.tsx`. A unit test checks.
- What buyers see comes from the functions `search_products`, `search_suppliers`, `product_page`, `supplier_page`. They return names, never contact details. New search words: change `app.words()` and the two `index_` functions together, then test spelling in both languages.
- Photos are never public files or `next/image`: `/api/files` asks the database each time, so a hidden supplier's photos stop too.
- A form must not move while it is being pressed: `afterPress` in `form.tsx` holds back error lines, or the click is lost.
- Messages are written only by `send_message()` in the database. The key of a message makes a second try harmless, so always send the same key again.
- Live updates: the database announces ids only, on a private channel per person. `/api/live` listens with that person's session and passes them on. `useNews` in `src/components/live.tsx` is the only listener in the page.
- A new notification: a row in `notification_kinds`, a call to `app.notify()`, texts in `notices`, a path in `src/lib/notices.ts`. Emails never contain the text of a message.
- A new channel such as WhatsApp: a row in `notification_channels` and a sender in `src/lib/channels.ts` with the same name.
- `app.plan_status()` is the only definition of a plan's state. Dates decide on each read. `run_plan_jobs()` (every minute, `src/lib/jobs.ts`) only reminds, notifies and lists what a provider must stop.
- Online payment: `src/lib/payments.ts` holds the provider interface. A new provider: one object there, `PAYMENT_PROVIDER`, its messages to `/api/payments/<name>`. Only `apply_payment_event()` changes a plan, after the signature check, and only the server may call it.
- Card details never reach us: people type them on the provider's page. The database refuses anything that looks like a card number.
- An UPDATE in a function called through the API needs a WHERE, even for a one-row table. pgTAP does not notice this, page tests do.
- Script policy: `src/proxy.ts` gives each page a one-time code (`src/lib/content-policy.ts`). A script, font or picture from another address needs a change there. Page tests fail when the browser blocks something.
- `09_hardening.test.sql` lists every function and table visitors may use. A new public one must be added there on purpose.
- Deleting rows that have files: call `app.remove_files()` in the same function. The server deletes the files within a minute.
- Deleting a login, from anywhere, runs `app.forget_person()`. A new table with personal details must be cleaned there.
- No invented numbers. Hide what has no data.
- No model names in commits or code.

## Decisions
- Every account can buy. Selling comes from `supplier_members`, admin from `admins`.
- One supplier company per person at launch. The tables allow more, and staff.
- After approval, legal name, factory address, track and documents go to review. The live record waits.
- First 3 products of a supplier need admin approval, then publishing is instant. Edits to a live product are instant too. An admin can hide any product.
- One monthly plan. Price, currency, free days, grace days and payment details are in Admin, Subscriptions, Plan settings. No price: nobody can pay.
- No real payment provider yet. `PAYMENT_PROVIDER=test` is a practice page that works on localhost only. Without a provider suppliers pay outside the site, press "I have paid", and an admin confirms or refuses.
- Paid months are added after the free or paid time that is left. A new price does not change an online subscription that is running.
- Online plans get one extra day for the renewal message. Cancelled: public until the paid date. Cancelled while a payment is failing: hidden at once.
- Account deletion: only after the person asked, and an admin carries it out. Messages stay without a name. If the person was the only owner, the company closes for good. It keeps its name, products and payments when it has conversations or payments, else it is deleted.
- A reminder goes out once, five days before a plan ends that will not renew. Only the owner sees and pays the subscription.
- Filters live in the address (`src/lib/filters.ts`). Category pages and "all" are for search engines, other filter combinations are not. Demo entries never are.
- Views and searches are counted by the server after the page is sent (`src/lib/stats.ts`), once per visitor in a while. No person is stored. Searches that look like an email or phone are skipped.
- "Message supplier" is the blue button on product and supplier pages, "Message again" once there is a conversation. Below 1024px it sits in the bar at the bottom.
- A visitor's message or request is kept in `visitor_drafts` for 7 days and sent right after sign-in (`src/lib/drafts.ts`). The cookie holds random ids only. Files are added after sign-in.
- One email per conversation until it is read, or one a day: 2 minutes after a message, 30 minutes after news from a saved supplier. The server itself sends them every 10 seconds (`src/lib/jobs.ts`), several servers can run at once.
- Limits: 30 messages in 5 minutes, 20 new conversations and 10 requests a day, 5 files of 10 MB per message.
- An admin reads a conversation only while its report is open, with a button. Each press is a log entry.
- Suppliers matched to a request see it without the buyer's name. The name appears when they answer.
- Free period: days from approval, set by the admin, can be extended on the supplier page, once per company. Failed payment: 7 days of grace, more failures do not make it longer. Reapply after 30 days by default.
- Approval needs both checks recorded with a date and a private note. Payment is not looked at. An approved supplier without a plan is not public.
- After a rejection the answers carry over to the next attempt, the checks do not.
- Interview times are entered and shown in Cairo time (`src/lib/time.ts`).
- Prices are in EGP or USD as entered. No conversion. The price filter asks for a currency.
- Usual reply time is the middle value of the last 90 days and shows after 5 answered conversations. Admin numbers leave out demo suppliers.
- Breakpoint for the mobile header and tab bar is 1024px. "Reorder" is "Message again". No unverified cards, no "Verified only" filter.
- Email links open a page with a button, because mail scanners open links.
- Sessions are in httpOnly cookies, so sign-in runs on the server. Rate limits are ours (`src/lib/rate-limit.ts`), because the login server sees one address for everybody.

## Phases
A foundation, B applications, C products and search, D messaging, notifications and requests, E subscriptions, F hardening, speed and deployment guide. All done. Nothing is deployed: `docs/deployment.md` says how.
