# Data model

The rules live in `supabase/migrations/` and are proved by `supabase/tests/`. The site only mirrors them.

| Mark | Meaning |
| --- | --- |
| A | Table, access rules and tests exist now |
| B to E | Added in that phase |

## People
- **profiles** (A): name, company, phone, language. Readable by its owner and admins. Email stays in the login system.
- **admins** (A): no account can write to it, admins included. Only `npm run admin:create`.
- **legal_documents, terms_acceptances** (A): which version was accepted, when, in which language. A new version asks again.
- **account_deletion_requests** (A): one open request per person. Carrying it out means anonymising: messages stay with the other side without a name.
- **blocks, notification_preferences** (D).

## Places and categories (A)
languages, countries, cities, currencies, categories. Names are stored per language, and categories nest and can define extra product fields, so a new market is data, not code.

## Supplier companies
- **suppliers, supplier_texts** (A): public record and its text per language.
- **supplier_members** (A): people in the company, `owner` or `staff`. Owners see legal details. Staff do not. A person can buy and belong to a company.
- **supplier_private** (A): legal name, factory address, contact person, email, phone. Never public.
- **supplier_state** (A): approved, suspended, optional re-check date.
- **supplier_verifications** (A): interview, quality check and last check dates, shown in the badge panel.
- **supplier_subscriptions** (A, screens in E): trial, active, payment failed, cancelled, expired.
- **supplier_change_requests, supplier_documents** (A, screens in B): see "Re-checking".
- **applications**: one row per attempt. `draft`, `applied`, `interview`, `quality_check`, `approved`, `rejected`. Changes only through functions: owners fill in and send, admins decide. Locked once sent, except while an information request is open.
- **supplier_categories**, **supplier_photos**: what they make, and sample or factory photos. Private unless the owner shows one on the profile (`on_profile`).
- **application_events**: history the supplier can read. **application_notes**: admins only, with the check date for interview and quality checks.
- **information_requests**: "we need something from you", one open at a time.
- **interview_slots**, **interview_bookings**: times an admin opened, one booking per slot and per application. The link or address is visible only to the supplier who booked.
- **units**: pcs, sets, kg, m, named in both languages.

### Who is public
`app.supplier_access()` is the only place this is decided. It compares dates on every read, so no job has to run.

| Answer | When | Public pages | Existing conversations | New conversations |
| --- | --- | --- | --- | --- |
| `public` | Approved, both checks passed, plan or free period or grace running | Shown | Open | Open |
| `expired` | Approved, nothing running | Hidden | Open to both sides | Refused |
| `suspended` | Suspended by an admin | Hidden | Read-only | Refused |
| `not_approved` | Anything else | Hidden | None exist | Refused |

### Re-checking
After approval, legal name, factory address, track and documents change only through `save_supplier_details()` and `add_supplier_document()`. They open one change request; the live record stays as it is until `review_supplier_change()` approves it. Approval stores the last check date, an optional re-check date and a log entry. A re-check date that passes does not hide anyone: it reminds the admin (B).

## Products
- **products** (A, screens in C): MOQ, unit, price range, currency, lead time, samples, status. MOQ is required outside draft.
- **product_texts** (A): one row per product and language. `product_text(product, language)` falls back for name and description separately and says which language each came from.
- **products.review** (C): none, waiting, approved, refused. Nothing leaves draft without approval; a constraint enforces it. `hidden_at` with a reason is the admin's switch.
- **product_photos**, **product_customisations**, **customisation_options** (C). Photos are in a private bucket, up to 8 per product.
- **product_views** (C): one number per product and day. Read by the supplier and admins.
- **app.search_words** (C): normalised words of every product and supplier, kept by triggers. Private. Arabic spelling variants, plurals and `ال` are folded; the nearest spelling is used only when a word is unknown.
- **saved_products, saved_suppliers** (C): readable by their owner only. Hidden items are counted, not shown.
- **search_events** (C): words, language, number of results. No user is stored.

## Conversations
- **conversations, messages** (A, screens in D): one per buyer and company. `start_conversation()` is the only way to open one. A retry cannot send twice.
- `conversation_parties()` returns names only. No email or phone is ever returned.
- Admins cannot read conversations. Access after a report, and its log, arrive in D.
- **attachments, read markers, reports** (D).

## Sourcing requests
- **sourcing_requests, sourcing_request_matches** (A, screens in D): readable by the buyer, admins and matched suppliers. A supplier sees its own match only, and never the buyer's contact details.
- **request files** (D).

## Notifications (D)
**notifications** is one row per event and person. **notification_deliveries** is one row per channel, with status and retries. **notification_channels** lists the channels: in-app and email. WhatsApp or SMS is one new row and one new sender.

## Business numbers for the admin
Calculated from real rows: searches with no results (C), messages sent, reply rate and reply time (D), applications by stage (B).

## System
**admin_log, rate_limits** (A). Rate limit keys are hashed.
