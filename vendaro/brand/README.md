Buyers come here nervous: they are about to pay a factory they have never met. Everything in this system does one job, which is to show the proof first and make the next step obvious. Trust, then beauty, then decoration.

## Logo

Use concept A, the meeting point: two equal arms, buyer and supplier, cross, and the diamond where they overlap is the check in the middle.

- On white use `logo-light.svg`. On `ink` use `logo-dark.svg`. In one colour use `logo-mono-black.svg` or `logo-mono-white.svg`. Arabic pages use the `logo-ar-` files, with the icon on the right.
- Use the icon alone whenever the name is already nearby: `icon-light.svg`, `icon-dark.svg`, `favicon.svg`, `app-icon.svg`.
- Leave clear space of three-eighths of the icon height on every side.
- Never go below 24px high for the full logo or 16px for the icon.
- Never recolour the diamond, stretch or tilt the logo, or put the colour icon on `accent`.

## Colour

Ink and white carry the page. Colour is a signal, so there is very little of it.

- `accent`, royal blue, fills the one primary action on a screen. It is not for links, icons, headings or backgrounds.
- `verified`, champagne gold on `verified-fill`, belongs to the verified badge and nothing else.
- `ink` marks what is selected, current or done. Links are ink and underlined.
- `success` is ink with a tick. There is no green in this system.
- `warning` and `error` always come with an icon and words.
- Every disabled control uses `disabled-surface`, `disabled-border` and `text-disabled`.
- Text pairs meet WCAG AA, 4.5 to 1. Control edges, icons and focus rings meet 3 to 1.

## Type

Archivo sets English and every digit. IBM Plex Sans Arabic sets Arabic. One font stack, `--font-sans`, does both.

- `display`, `h1` and `h2` use Archivo at 118 width. Everything else is normal width.
- MOQ is set in `moq` and is the largest number on any card. Prices use `price`.
- Digits are 0 to 9 in both languages, so numbers can be compared at a glance.
- Nothing is smaller than `caption`, 12px.

## Shape and space

- Corners are crisp: `radius-md` for controls and cards, `radius-lg` for things that float, `radius-full` for the badge, avatars and counts.
- Cards sit flat on a 1px `border`. Only menus, toasts and dialogs have shadows.
- Space comes from the 4px scale. Use `space-16` between sections on desktop and `space-12` on mobile.
- The signature is the spec block: hairlines, MOQ first and largest, then price and lead time.

## Photography and icons

- Photograph real rooms, hands, machines and finished products, in daylight, straight on, with no filters.
- Show the supplier's own photos only. If there is none, show the camera placeholder. Never a stock photo, a handshake or an AI picture.
- Icons are Lucide, 20px, stroke 1.75, in the text colour. No emoji.

## Motion

- `duration-fast` for hover, `duration-base` for menus and toasts, `duration-slow` for dialogs. Nothing is slower than 240ms.
- Things fade and rise 8px. Nothing bounces, slides across the page or plays by itself.
- With reduced motion switched on, every duration is 0ms.

## UX rules

1. One primary action on every screen, always in view.
2. Show verification, MOQ, lead time and reply time before asking a buyer to act.
3. Bring people back only with something useful: a new reply, news from a saved supplier, an easy reorder.
4. No countdowns, "only 2 left", "12 people are viewing", invented reviews or invented statistics.
5. Zeros are placeholders: `000 pcs`, `$0.00`, `00 h`. Replace them with real data or hide the row.
6. Verification is earned, never sold. Say so wherever a plan is sold.
7. Never lose what someone typed.

## Voice

1. Say what was checked, not how good we are.
2. Put the number first: quantity, price, days.
3. Use short words and one idea in each sentence.
4. Start buttons with a verb and name the thing.
5. When something fails, say what happened, what is safe and what to do next.

| | English | Arabic |
| --- | --- | --- |
| Headline | Source from suppliers we have already checked. | تعامل مع مورّدين راجعناهم بأنفسنا. |
| Button | Message supplier | راسل المورّد |
| Empty state | No messages yet. Message a supplier and the reply will show here. | لا توجد رسائل بعد. راسل مورّدًا وسيظهر رده هنا. |
| Error | We could not send your message. It is still here, so try again. | لم نتمكن من إرسال رسالتك. النص ما زال هنا، حاول مرة أخرى. |

Arabic is written fresh, not translated. Speak to one person, use everyday words, and keep "MOQ" out of it: say أقل كمية للطلب.
