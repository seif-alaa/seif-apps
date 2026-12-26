# DESIGN.md: build instructions

Follow this file when you write any interface code. If something is not covered, reuse the closest component here. Do not invent a colour, size, shadow, radius, font or animation.

## 1. Set up

1. Load `tokens.css`, then `components/bundle.css`. Load no other design CSS and no component library.
2. Import `brand.json` once and read the name from it everywhere: page titles, emails, metadata, the badge, the footer. Never type the brand name in code or copy.
3. Serve the files in `fonts/`. Do not call Google Fonts from the page.
4. Copy the markup from `components/<Name>/preview.html`. Ignore classes that start with `pv`, `phone` or `desk`: they only lay out the examples.
5. Build in light mode only. There is no dark theme. Do not add one.

To rename the brand: edit `brand.json`, then run `python3 logos/build.py` from the handoff folder (needs `pip install fonttools brotli uharfbuzz`). It rebuilds the full logos in both languages. Icons do not change.

## 2. Colour

| Need | Token | Value |
| --- | --- | --- |
| Page, card | `--surface` | `#ffffff` |
| Band, table head | `--surface-subtle` | `#f5f6fa` |
| Placeholder, pressed | `--surface-sunken` | `#eaecf2` |
| Hero, footer, toast | `--surface-inverse` | `#0b1020` |
| Text | `--text` | `#0b1020` |
| Supporting text | `--text-secondary` | `#3f465a` |
| Labels, placeholders | `--text-muted` | `#585f74` |
| Primary action | `--accent` | `#3156f5` |
| Primary action, hover | `--accent-hover` | `#2446db` |
| Primary action, pressed | `--accent-pressed` | `#1a37b8` |
| Card edge | `--border` | `#d9dce6` |
| Control edge | `--border-strong` | `#767d92` |
| Error | `--error` | `#a61b3c` |
| Warning | `--warning` | `#75510f` |
| Success, always with a tick | `--success` | `#0b1020` |
| Badge text and edge | `--verified` | `#e8c982` |
| Badge fill | `--verified-fill` | `#0b1020` |

- Use `--accent` for one `.btn--primary` per screen. Never for links, icons, text, borders, charts or backgrounds.
- Use gold (`--verified*`) inside `.verified` and `.verified-panel` only.
- Use no green, no orange, no purple, no gradients, no blur or glass effects.
- Show status with an icon and words, never colour alone.
- Write `var(--token)`. Never paste a hex value into a component.

## 3. Type

- Use the classes `.text-display` `.text-h1` `.text-h2` `.text-h3` `.text-body-lg` `.text-body` `.text-body-sm` `.text-label` `.text-caption` `.text-price` `.text-moq`. They change size below 768px and line height in Arabic by themselves.
- One `.text-h1` per page. `.text-display` on the homepage only, in place of h1.
- Format MOQ as `1,200 pcs` in `.text-moq`. Format price as `$4.20–5.10` in `.text-price`, with an en dash and no spaces. Keep the currency the supplier entered.
- Never set text below 12px or input text below 16px.

## 4. Layout

- Wrap content in `.page`. Use `.section` for vertical rhythm and `.grid` for card grids. Set columns with `--cols` and `--cols-mobile`.
- Breakpoints: 480, 768, 1024, 1280. Below 1024px use the mobile header and the tab bar. Below 768px use mobile type sizes.
- Touch targets are at least 44px (`--control-md`).
- Radius: tags and checkboxes `--radius-sm`, controls and cards `--radius-md`, dialogs and toasts `--radius-lg`, badge and avatars `--radius-full`.
- Shadow: `--shadow-menu` for menus and toasts, `--shadow-dialog` for dialogs and sheets, none for cards.

## 5. Components

| Component | Classes |
| --- | --- |
| Button | `.btn` + `--primary` `--secondary` `--quiet` `--danger`, `--sm` `--lg` `--block`, `.icon-btn` |
| Input | `.field` > `label` + `.input` + `.help`; `.check` |
| Dropdown | `.input.select` + `.menu` |
| Tabs | `.tabs` > `.tab` |
| Filters | `.filters`, `.chip` |
| SearchBar | `.search`, `.search--lg` |
| ProductCard | `.card.product-card` + `.specs` |
| SupplierCard | `.card.supplier-card` + `.specs` |
| FactoryLabel | `.factory` |
| VerifiedBadge | `.verified`, `.verified--lg`, `.verified-panel` |
| MessageThread | `.thread`, `.msg--in`, `.msg--out`, `.composer` |
| PlanCard | `.plan`, `.plan--current` |
| ApplicationProgress | `.steps` > `.step.is-done` `.is-current` `.is-upcoming` `.is-problem` `.is-rejected` |
| Header | `.header`, `.on-inverse` |
| MobileNav | `.tabbar`, `.drawer`, `.action-bar` |
| Footer | `.footer` |
| Notifications | `.banner--success` `--warning` `--error` `--info`, `.toast`, `.notice` |
| Dialog | `.scrim` > `.dialog` |

States: `:hover`, `:active`, `:focus-visible`, `:disabled`, `aria-busy="true"` for loading, `aria-invalid="true"` for errors. The `.is-hover`, `.is-pressed` and `.is-focus` classes are for the examples only.

- Loading lists: show `.skeleton` blocks in the shape of the card. Loading buttons: add `.spinner`, keep the label.
- Empty lists: use `.empty` with an icon, what is missing, and one action that fixes it.
- Failed lists: use `.empty` with "Try again". Failed forms: keep the input, show `.banner--error` or `.help--error`.
- Cards contain one link and one save button. Never add a second button.

## 6. Trust rules

- Show `.verified` only when the supplier has passed both the interview and the quality check. Otherwise show nothing.
- Clicking the badge opens `.verified-panel` with the real dates.
- `.factory` states a fact. Give both versions the same style, and never place either inside the badge.
- Show verification, MOQ, lead time and reply time above or beside "Message supplier".
- Never output invented reviews, ratings, counts, urgency or testimonials. If a number is missing, hide its row. If a price is missing, write "Ask supplier".
- Use supplier photos only. With no photo, render `.photo-empty`.

## 7. Arabic

- Set `<html lang="ar" dir="rtl">`. Do not write a second stylesheet.
- Use logical CSS only: `margin-inline-start`, `inset-inline-end`, `text-align: start`. Never `left` or `right`.
- Add `.icon--flip` to icons that point along the reading direction: arrows, chevrons, send. Do not flip ticks, search, clocks or the logo.
- Keep digits 0 to 9. Wrap prices, ranges, dates and phone numbers in `<span class="num" dir="ltr">`.
- Never add letter spacing, italics or capitals to Arabic.
- Use `brand.nameAr` and `brand.badgeAr`.
- Fixed terms: MOQ أقل كمية للطلب, lead time مدة التنفيذ, reply time مدة الرد المعتادة, verified موثّق, has own factory لديه مصنع, supplier without factory مورّد بدون مصنع, message supplier راسل المورّد.

## 8. Logo

- In the interface use `.logo`: the icon SVG plus the live name from `brand.json`. Use `icon-light.svg` on white and `icon-dark.svg` on ink.
- Everywhere else use the full files in `logos/` (`assets/Logos` in the design system).
- Browser tab: `favicon.svg`. Home screen: export `app-icon.svg` at 180, 192 and 512px.
- Keep clear space of three-eighths of the icon height. Minimum 24px high, icon 16px.

## 9. Icons and motion

- Use Lucide only. Class `.icon` (20px), `.icon--sm` (16px), `.icon--lg` (24px), stroke 1.75.
- Hover `--duration-fast`, menus and toasts `--duration-base`, dialogs `--duration-slow`, all with `--ease-out`; closing uses `--ease-in`.
- Animate opacity and an 8px rise only. Keep the `prefers-reduced-motion` block in `components/bundle.css`.

## 10. Before you finish a screen

1. Is there exactly one blue button, and is it the next step?
2. Can a buyer see the proof before the ask?
3. Does it work at 375px, at 768px and in Arabic?
4. Can it be used with the keyboard, with a visible focus ring?
5. Do loading, empty and error states exist?
6. Is every colour, size and name read from a token or `brand.json`?
