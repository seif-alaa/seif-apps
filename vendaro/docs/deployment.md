# Putting the site online

Nothing here has been done yet. Steps marked **you** need a decision, an account or a payment from the owner. Try everything on a second, separate project first (staging), with demo data only.

## 1. Decide first (**you**)
- [ ] A domain name, for example `example.com`.
- [ ] A Supabase project for the database, login and files, in a region near Egypt. Do not use a plan that pauses when it is quiet. Check that the plan includes daily backups.
- [ ] A host that runs Node 22 or newer **all the time**. The site sends emails, reminders and live messages from its own process, so hosts that sleep or run only per request do not fit.
- [ ] An email sender with SMTP, with your domain verified there (SPF, DKIM, DMARC). Without it emails do not arrive.
- [ ] Final terms and privacy texts from a lawyer, in both languages. The present ones are drafts. How long company documents and payment records must be kept belongs in there too.
- [ ] Price, free days, and how suppliers pay you outside the site.
- [ ] Later: an online payment provider. Not needed to open.

## 2. The database
Install the project (`npm install`, `npm run setup`) on your own computer, then connect it to the new project:

```bash
npx supabase login
```
```bash
npx supabase link --project-ref YOUR-PROJECT-REF
```
```bash
npx supabase db push --remote --dry-run
```
```bash
npx supabase db push --remote
```
The first `push` only lists what would happen. Never run `demo:add` or `db reset` on a real project, and do not run `config push`: the file in `supabase/` holds the addresses of your own computer.

In the Supabase dashboard:
- [ ] **Authentication, URL configuration**: Site URL is `https://example.com`. No other redirect addresses.
- [ ] **Sign-in with email**: on, with "Confirm email" on. Shortest password 10. Links expire after one hour. Every other way to sign in stays off.
- [ ] **SMTP**: your email sender.
- [ ] **Email templates**: "Confirm signup" and "Reset password". Copy the text from `supabase/templates/confirmation.html` and `recovery.html`, and the subjects from `supabase/config.jsonc`.
- [ ] **Rate limits**: all sign-ins reach Supabase from the one address of your server, so its limit per address would lock everybody out on a busy day. Raise sign-ins and sign-ups, token refreshes, token checks and emails to at least 300 per five minutes (emails: what your sender allows). The site has its own limit per visitor and per email address.
- [ ] **Data API**: only the `public` schema.
- [ ] **Realtime, settings**: turn off public access to channels.
- [ ] Turn on two-step sign-in for everyone who can open the dashboard, and force SSL for the database.

## 3. The site
Settings on the host. Secrets go there and nowhere else, never in the code:

| Name | Value |
| --- | --- |
| `SITE_URL` | `https://example.com`, no slash at the end. The site does not start with a wrong one |
| `NEXT_PUBLIC_SUPABASE_URL` | Project address. Needed when building too |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | Publishable key. Needed when building too |
| `SUPABASE_SECRET_KEY` | Secret key. It opens everything |
| `SMTP_URL` | `smtps://user:password@host:465` |
| `EMAIL_FROM` | `hello@example.com` |
| `PAYMENT_PROVIDER` | Leave empty. `test` works on your own computer only |

- Build: `npm ci && npm run build`. Start: `npm start`. Health check: `/api/health`.
- [ ] HTTPS for the domain, and `www` sent to the main address or the other way round.
- [ ] The host **replaces** the header `X-Forwarded-For` with the visitor's real address. If it only adds to what the visitor sent, anyone can get around the limits. Ask the host's support if its pages do not say.
- [ ] The host does not hold back answers from `/api/live`, and allows uploads of 51 MB (five files of 10 MB in one message).
- [ ] No cache in front of pages or `/api`. Files under `/_next/static` may be cached.
- More than one copy of the site at the same time is fine.

## 4. The first admin
Sign up on the live site with your own email and confirm it. Put the live `NEXT_PUBLIC_SUPABASE_URL`, `SUPABASE_SECRET_KEY` and `DATABASE_URL` in a file `.env.backup` on your computer (it is never committed), then:

```bash
node --env-file=.env.backup scripts/admin-create.mjs you@example.com
```
To take it back, add `--remove` before the email. Then sign in at `/en/admin/sign-in` and set the plan, price and categories.

## 5. Backups
Supabase's backups are for its database. Do not count on them for the stored files, such as company documents and photos. This copies both:

```bash
npm run backup -- --env .env.backup
```
`DATABASE_URL` is the **Session pooler** address from the dashboard's Connect panel, port 5432. The copy lands in `backups/`. It holds private data: move it to encrypted storage away from the server.

- [ ] Every day, and before every update. Keep 7 daily and 4 weekly copies, then delete them: deleted accounts live on in old copies.
- [ ] Practise once a month. Start with an empty local database, which **deletes your local data**:

```bash
npm run db:reset
```
```bash
npm run restore -- backups/NAME-OF-THE-COPY
```
It checks every table and file, and refuses a database that has accounts. The local site then holds real people's data, and your local settings catch its emails in the test inbox. Run `npm run db:reset` again when you are done.

In a real disaster: a new Supabase project, step 2, then `npm run restore -- backups/NAME --env .env.new`, then change the settings on the host. People sign in with their old passwords.

## 6. Before you open
- [ ] On staging: sign up as a buyer and as a supplier with real mailboxes (Gmail and Outlook), in both languages. Emails arrive, and not in spam.
- [ ] Apply, upload a document, hold an interview, approve, publish a product, send a message, and claim and confirm a payment.
- [ ] Open the site on a real iPhone and a real Android phone. The automated tests use Chromium only.
- [ ] A backup was made and restored.
- [ ] An uptime monitor checks `/api/health` every few minutes, and somebody gets the alarm. Watch the logs for `payment message failed`, `deliver` and `plans`.
- [ ] The final legal texts are in `messages/*.json` (group `legal`), and a migration adds the new version so that everybody is asked: `insert into public.legal_documents (kind, version) values ('terms', '1'), ('privacy', '1');`. Then allow search engines on both pages.
- [ ] No demo accounts: `demo:add` was never run there.

## 7. Updates
1. All tests pass locally. 2. Backup. 3. `npx supabase db push --remote`. 4. Deploy the site. Database changes go first and must also work with the site that is still running.
If the site breaks, put the earlier version back on the host. The database is not rolled back: write a new migration that repairs it.

## If something goes wrong
- **A secret key leaked**: make a new one in Supabase, put it on the host, restart, delete the old one.
- **A bad supplier**: suspend them in Admin. Profile and products disappear at once, the messages stay.
- **Emails stop**: the notifications wait in the database and are tried again. Check `SMTP_URL` and your sender's page.

## Connecting a payment provider later
Write one object in `src/lib/payments.ts`, set `PAYMENT_PROVIDER` and the provider's keys on the host, and send the provider's messages to `https://example.com/api/payments/<name>`. The provider must show its own page for the card. Test a payment, a failed renewal, a cancellation and a repeated message in its test mode first.

## Sources
[Connecting to Postgres](https://supabase.com/docs/guides/database/connecting-to-postgres), [Auth rate limits](https://supabase.com/docs/guides/auth/rate-limits), [Production checklist](https://supabase.com/docs/guides/deployment/going-into-prod)
