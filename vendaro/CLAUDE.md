# Marketplace

Bilingual (English, Arabic) B2B sourcing marketplace. The name is in `brand/brand.json` and nowhere else. This folder is independent of `../ledger`.

## Commands
```
npm install
npm run setup        # needs Docker. Starts the database, login, storage and test inbox, writes .env.local
npm run demo:add     # optional labelled demo accounts, local only
npm run dev          # http://localhost:3000, emails at http://127.0.0.1:54324
```
| Command | Does |
| --- | --- |
| `npm run lint`, `npm run typecheck`, `npm test` | Code, types, unit tests |
| `npm run test:db` | Permission and rule tests in the database |
| `npm run build` then `npm run test:e2e` | Browser tests on the production build. First time: `npx playwright install chromium` |
| `npm run admin:create -- email` | Makes a confirmed account an admin. The only way |
| `npm run demo:remove` | Removes demo accounts |
| `npm run db:types` | After a migration. `npm run setup` applies new migrations and keeps the data |
| `npm run brand:build` | After editing `brand.json` or the `emails` texts. Then restart the database: `npm run db:stop`, `npm run setup` |
| `npm run db:reset` | Empties the local database and runs every migration |

If the image registry refuses downloads, set `SUPABASE_INTERNAL_IMAGE_REGISTRY=docker.io`.

## Rules
- Design: `brand/DESIGN.md` wins over everything else in `brand/`. Use its classes and tokens. `src/app/app.css` is layout glue only.
- Texts: `messages/en.json` and `messages/ar.json`. Write `[brand]` for the name. Lint rejects words in components.
- Permissions live in the database. A new table needs: RLS on, revoke all, explicit grants, policies, tests. Helpers are in the private `app` schema.
- `app.supplier_access()` is the only definition of public, expired, suspended. Never copy it.
- `serviceDb()` bypasses every rule. Use it only where there is no user.
- Never return an email or phone to another person. A pgTAP test lists the only tables that may hold them.
- Every screen: loading, empty and error states, 375, 768 and 1280px, both languages, keyboard, one blue button.
- `loading.tsx` belongs under `(private)` only. Above a public page it turns 404 into 200. Public pages use `<Suspense>` around the slow part.
- Actions on suppliers and applications are database functions that check the person and the stage. Server actions only validate and translate errors (`src/lib/action-result.ts`).
- Uploads go through `/api/supplier-files` only: checked by content, images redrawn as WebP. Private files are read through `/api/files`.
- A client component's group of texts must be in the list in `src/app/[locale]/layout.tsx`. A unit test checks.
- No invented numbers. Hide what has no data.
- No model names in commits or code.

## Decisions
- Every account can buy. Selling comes from `supplier_members`, admin from `admins`.
- One supplier company per person at launch. The tables allow more, and staff.
- After approval, legal name, factory address, track and documents go to review. The live record waits.
- First 3 products of a supplier need admin approval, then publishing is instant (Phase C).
- Free period: days from approval, set by the admin, can be extended. Failed payment: 7 days of grace. Reapply after 30 days by default.
- Approval needs both checks recorded with a date and a private note. Payment is not looked at. An approved supplier without a plan is not public.
- After a rejection the answers carry over to the next attempt, the checks do not.
- Interview times are entered and shown in Cairo time (`src/lib/time.ts`).
- Prices are in EGP or USD as entered. No conversion. The price filter asks for a currency.
- Usual reply time shows after 5 answered conversations.
- Breakpoint for the mobile header and tab bar is 1024px. "Reorder" is "Message again". No unverified cards, no "Verified only" filter.
- Email links open a page with a button, because mail scanners open links.
- Sessions are in httpOnly cookies, so sign-in runs on the server. Rate limits are ours (`src/lib/rate-limit.ts`), because the login server sees one address for everybody.

## Phases
A foundation (done), B applications (done), C products and search, D messaging, notifications and requests, E subscriptions, F hardening and deployment guide. Stop after each one and report.

For the deployment guide (F): database and file backups with a restore test; the host must overwrite `X-Forwarded-For`, because rate limits trust it; login server limits per address must be raised for the site's server; real email sender; final legal texts.
