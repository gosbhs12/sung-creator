# Sung: design system (v2)

Source of truth for how the site looks and the rules every change must follow.
Tokens: `src/styles/tokens.css`. Live specimens: `/styleguide/` (light and dark side by side).
Enforced automatically by `pnpm check` (see "Rules the build enforces").

## Design read

Sung's personal brand site, in English: a creator who makes social media content with AI and
publishes what works as free daily guides. Warm, editorial, first person. It follows the
information architecture and layout of the reference personal site (home, guides, contact) and
keeps the crimson-and-paper palette (originally extracted from gamdo.my; nothing on the site
mentions Gamdo).

| Dial               | Value | Why                                                                                            |
| ------------------ | ----- | ---------------------------------------------------------------------------------------------- |
| `DESIGN_VARIANCE`  | 6     | Keep the reference layout; asymmetry only in the home hero and sticker details                 |
| `MOTION_INTENSITY` | 5     | Reveal on scroll, hover lift, press feedback, one marquee. Nothing loops except the hero cards |
| `VISUAL_DENSITY`   | 4     | Reading site: generous line height, 92px section rhythm                                        |

## What v2 changed (and what it kept)

v2 is a deliberate, small evolution ("redesign, preserve"). Same pages, URLs, layout, copy voice and
brand colours.

| Area             | v1                                   | v2                                                        |
| ---------------- | ------------------------------------ | --------------------------------------------------------- |
| Display type     | Paperlogy 900 (a Korean face)        | **Bricolage Grotesque 800**, tighter tracking             |
| Text type        | Pretendard                           | **Geist** (+ Geist Mono for code)                         |
| Handwritten note | Caveat                               | Caveat (kept)                                             |
| Page background  | cream `#faf5ea`                      | **brand paper `#fffdf8`**; cream moved to cards           |
| Corners          | 3px buttons, 14 to 22px cards, mixed | **two radii only**: controls are pills, surfaces are 16px |
| Icons            | hand-drawn 24px strokes              | **Phosphor regular** (one family)                         |
| Dark mode        | none                                 | **automatic** (`prefers-color-scheme`), all pairs WCAG AA |
| Accent as text   | same red everywhere                  | **`--color-accent-ink`** (red in light, rose in dark)     |
| Press feedback   | none                                 | buttons scale to 0.98 on `:active`                        |
| CTA labels       | several labels per intent            | **one label per intent** (below)                          |

## Colour

Two layers. Components only ever use Layer 2.

- **Layer 1 `--gamdo-*`**: raw values copied from gamdo.my. Reference only.
- **Layer 2 `--color-*`**: semantic roles, defined once for light and once for dark.

| Role                          | Light             | Dark           | Use                                                           |
| ----------------------------- | ----------------- | -------------- | ------------------------------------------------------------- |
| `bg`                          | `#fffdf8`         | `#17110c`      | page                                                          |
| `surface`                     | `#faf5ea`         | `#201812`      | cards, inputs                                                 |
| `surface-muted`               | `#f2ebdc`         | `#2b2119`      | bands, alt cards, summary box                                 |
| `text` / `-muted` / `-subtle` | espresso to taupe | paper to stone | body / secondary / meta                                       |
| `accent`                      | `#b40023`         | `#bc2340`      | **fills**: buttons, red bands, active chips                   |
| `accent-ink`                  | `#b40023`         | `#d98896`      | **accent as text**: eyebrows, highlights, tags, hover borders |
| `accent-contrast`             | `#fffdf8`         | `#fffdf8`      | text on fills; the fixed paper sticker                        |
| `ink-fixed`                   | `#2e1c10`         | `#2e1c10`      | text on always-light paper (u-box)                            |
| `inverse`                     | espresso          | near-black     | footer, sticky bar                                            |

Rules:

- One accent (Gamdo crimson). No second hue anywhere, including status colours other than `success`.
- `accent` is for fills, `accent-ink` is for text. Never put `accent` text on a dark surface.
- "Fixed paper" elements (kicker sticker, cream button, u-box) look the same in both themes and use
  `accent-contrast` + `accent` / `ink-fixed`.
- Every pair in use is listed in `scripts/contrast-check.ts` and checked in both themes
  (`pnpm contrast`, report in `docs/contrast-report.md`). Add the pair when you add a combination.
- No pure black or white.

## Typography

| Token          | Desktop | <840px | Font                             |
| -------------- | ------- | ------ | -------------------------------- |
| `--text-hero`  | 60      | 38     | Bricolage 800, tracking -0.035em |
| `--text-h2`    | 44      | 30     | Bricolage 800                    |
| `--text-h3`    | 34      | 26     | Bricolage 800                    |
| `--text-h4`    | 28      | 23     | Bricolage 800                    |
| `--text-h5`    | 22      | 18     | Bricolage 800                    |
| `--text-prose` | 17      | 17     | Geist 400, line height 1.8       |
| `--text-body`  | 16      | 16     | Geist 400, line height 1.65      |

- Emphasis inside a headline uses the **same family**: the `.u` marker highlight or bold. No serif words.
- Caveat appears at most once per section (`.pen-note`).
- Fonts are fetched at build (Astro fonts, Google provider) and self-hosted; Bricolage and Geist are preloaded.

## Shape

| Token              | Value | Applies to                                                     |
| ------------------ | ----- | -------------------------------------------------------------- |
| `--radius-control` | 999px | buttons, chips, tags, inputs, kicker, badges, toggles          |
| `--radius-card`    | 16px  | cards, summary box, gate, prompt card, link cards, consent box |
| `--radius-inline`  | 6px   | inline code, swatches, small icon tiles                        |

`0` and `50%` (true circles) are the only other values allowed.

## Layers, motion, icons

- z-index only from `--z-raised 1`, `--z-sticky 30` (mobile filter bar), `--z-bar 40` (sticky bar),
  `--z-nav 50`, `--z-skip 100`.
- Motion: `--dur-fast .15s` (colour, border), `--dur-base .2s`, `--dur-reveal .6s` with `--ease-out`.
  Animate `transform` and `opacity` only. Everything collapses under `prefers-reduced-motion`.
  Every animation needs a reason: reveal (hierarchy), hover lift and press (feedback), gate nudge
  (state). One marquee per page (home hero cards).
- Icons: Phosphor regular through `src/lib/icons.ts` and `<Icon name="…">`. To add one, map a name to a
  Phosphor file in `ICONS`. Never paste SVG path data.

## Copy and layout rules

- **No em or en dashes** anywhere (`—`, `–`). Use a period, comma, colon or parentheses.
- **One CTA label per intent** (`CTA` in `src/site.config.ts`):
  - subscribe: `Subscribe free` (nav, hero secondary, sticky bar, signup form, guide promo band)
  - browse: `Browse guides` (hero primary, home and guide footers, contact inquiry link)
  - unlock (gate only): `Unlock all`
- **Eyebrows**: at most one per three sections on a page (hero counts). Today: home has the hero eyebrow
  and the signup kicker, the list has its hero kicker, a guide has the promo kicker.
- **Hero**: at most four text elements (eyebrow, headline, subtext of 20 words or fewer, CTAs). No
  taglines or link pills under the CTAs.
- **Section headers stack** (headline, then text at max 65ch). No headline-left, paragraph-right split.
- No invented metrics. Numbers on the page are computed (guide count) or plain facts.
- Middle dot `·` at most once per line.

## Components

| Component            | File                                       | Notes                                                             |
| -------------------- | ------------------------------------------ | ----------------------------------------------------------------- |
| Header, mobile sheet | `components/Header.astro`                  | one line at desktop, CTA hidden under 480px                       |
| Footer, sticky bar   | `Footer.astro`, `StickyBar.astro`          | `inverse` surfaces                                                |
| Guide card           | `GuideRow.astro`                           | alternates `surface` / `surface-muted`                            |
| Guide TOC            | `GuideToc.astro`                           | rendered as sidebar (desktop) and inside the summary box (mobile) |
| Email form           | `EmailForm.astro`                          | gate: one row + notice; signup: required and optional checkboxes  |
| Prompt card          | `Composer.astro` and ` ```chatgpt ` fences | copy button, `<placeholder>` highlight                            |
| Download             | `DownloadButton.astro`                     | hidden until unlocked                                             |
| Icon                 | `Icon.astro`                               | Phosphor only                                                     |

States every interactive component must have: default, hover, focus-visible (3px `focus-ring`),
active (press), disabled or busy (`aria-disabled`), and for lists an empty state.

## Rules the build enforces

`pnpm check` runs `scripts/check-design.ts` (rules in `scripts/lib/design-rules.ts`, unit-tested):

| Rule              | Fails when                                                                          |
| ----------------- | ----------------------------------------------------------------------------------- |
| `raw-color`       | a hex, `rgb()`, `hsl()`, `oklch()`, `white` or `black` appears outside `tokens.css` |
| `dash`            | an em or en dash appears in `src/` (code, copy or guide content)                    |
| `radius`          | `border-radius` is not a `--radius-*` token, `0` or `50%`                           |
| `z-index`         | `z-index` is not a `--z-*` token                                                    |
| `font-family`     | `font-family` is not a `--font-*` token                                             |
| `hand-drawn-icon` | SVG path data appears outside the icon module                                       |
| `dark-parity`     | the two dark-theme blocks in `tokens.css` differ                                    |

Also in CI: `pnpm contrast` (every pair, both themes), ESLint (`href="/…"` must use `withBase()`),
Playwright (layout, mobile overflow, gate), and visual snapshots locally (`VISUAL=1 pnpm test:e2e`).

## Review checklist (not automated)

- [ ] Eyebrow budget per page respected
- [ ] Hero has four text elements or fewer; subtext 20 words or fewer
- [ ] No new CTA label for an existing intent
- [ ] Looked at the change in light and dark (`/styleguide/` or OS setting)
- [ ] Looked at 390px: no horizontal scroll, no wrapped CTA
- [ ] New colour combination added to `contrast-check.ts`

## Known debt

- No portrait or real content imagery yet. A personal site needs at least a portrait and a few real
  post or reel thumbnails (4:5). The hero cards currently link real guides using type only.
- `PROFILE` is mostly empty: handle, email, socials and audience stats are hidden until filled in.
- Lead callout tape and hero sticker are decorative CSS, kept from the reference look.
