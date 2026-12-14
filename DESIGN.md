# Sung: design system (v3, bright)

Source of truth for how the site looks and the rules every change must follow.
Tokens: `src/styles/tokens.css`. Live specimens: `/styleguide/`.
Enforced automatically by `pnpm check` (see "Rules the build enforces").

## Design read

Sung's personal brand site, in English: a creator who makes social media content with AI and
publishes what works as free daily guides. First person, practical, bright. It keeps the
information architecture of the reference personal site (home, guides, contact) and dresses it in
the visual language of gamdo.my: paper and cream sections, white cards with a soft lift, Inter,
crimson used sparingly, pill badges. Nothing on the site mentions Gamdo.

| Dial               | Value | Why                                                                           |
| ------------------ | ----- | ----------------------------------------------------------------------------- |
| `DESIGN_VARIANCE`  | 5     | Calm product-site layout: left hero with cards on the right, stacked sections |
| `MOTION_INTENSITY` | 4     | Reveal on scroll, hover lift, press feedback, one marquee (home hero cards)   |
| `VISUAL_DENSITY`   | 3     | Airy: 112px section rhythm, 20px lead text, generous card padding             |

## What v3 changed (2026-12-14)

The brief was "bright theme, matched to gamdo.my". Same pages, URLs, copy and colours.

| Area           | v2                                             | v3                                                                 |
| -------------- | ---------------------------------------------- | ------------------------------------------------------------------ |
| Theme          | automatic light and dark                       | **light only, locked** (no dark mode, enforced)                    |
| Type           | Bricolage Grotesque 800 + Geist + Caveat       | **Inter 400 to 700** (as on gamdo.my) + JetBrains Mono for prompts |
| Big colour     | full-bleed red bands (contact, list, promo)    | **no red bands**; paper with a faint crimson glow, cream sections  |
| Cards          | cream cards, rotated, hard shadow              | **white cards**, 1px warm border, soft long shadow, lift on hover  |
| Labels         | uppercase tracked eyebrows, rotated stickers   | sentence-case eyebrows, **pill badges** on cream                   |
| Primary button | flat red                                       | red with bevel, soft accent ring and glow (`--shadow-cta`)         |
| Decoration     | handwritten notes, masking tape, box highlight | **removed** (accent-coloured words only)                           |

Inter is normally avoided as a default; here it is the brand reference's actual typeface, which is
the documented override.

## Colour

Two layers. Components only ever use Layer 2.

- **Layer 1 `--p-*`**: values measured on gamdo.my. Reference only.
- **Layer 2 `--color-*`**: semantic roles, one light theme.

| Role                    | Value                 | Use                                                         |
| ----------------------- | --------------------- | ----------------------------------------------------------- |
| `bg`                    | `#fffdf8` paper       | default sections                                            |
| `surface`               | `#ffffff`             | cards, inputs, panels                                       |
| `surface-muted`         | `#faf5ea` cream       | alternate sections (signup), pill badges, tool tags         |
| `surface-strong`        | `#f2ebdc` sand        | hover fills, inline code                                    |
| `text` / `text-soft`    | `#2e1c10` / `#463b31` | headings and body / lead paragraphs                         |
| `text-muted` / `subtle` | `#6e6357` / `#74695c` | secondary / meta                                            |
| `border`                | `#e7ddc8`             | hairlines, card and pill borders                            |
| `border-strong`         | `#7a6f61`             | input and checkbox boundaries (3:1)                         |
| `accent`                | `#b40023`             | **fills**: primary buttons, active chips                    |
| `accent-ink`            | `#b40023`             | **accent as text**: highlighted words, eyebrows, topic tags |
| `accent-tint`           | `#fbedef`             | topic tags, promo strip, the hero glow                      |
| `inverse`               | `#2e1c10`             | footer only                                                 |

Rules:

- One accent (crimson). Red is for the primary action and a few highlighted words. Never a full band.
- Section rhythm alternates **paper** and **cream**; heroes get `--glow-top` (faint crimson from the top right).
- Every pair in use is listed in `scripts/contrast-check.ts` (`pnpm contrast`, report in
  `docs/contrast-report.md`). Add the pair when you add a combination.

## Elevation

| Token             | Use                                                |
| ----------------- | -------------------------------------------------- |
| `--shadow-soft`   | secondary buttons, copy button                     |
| `--shadow-card`   | resting cards (guide cards, callout, inquiry rows) |
| `--shadow-lift`   | hovered cards, signup card, contact box            |
| `--shadow-cta`    | primary button (large)                             |
| `--shadow-cta-sm` | primary button (small: nav, sticky bar)            |

Shadows are tinted with `--color-shadow` (espresso), never black.

## Typography

| Token          | Desktop | <840px | Use                                        |
| -------------- | ------- | ------ | ------------------------------------------ |
| `--text-hero`  | 56      | 38     | Inter 700, tracking -0.035em               |
| `--text-h2`    | 44      | 30     | Inter 700, tracking -0.025em               |
| `--text-h3`    | 32      | 26     | Inter 700                                  |
| `--text-h4`    | 26      | 22     | guide section headings                     |
| `--text-lead`  | 20      | 18     | hero and section lead, `text-soft`         |
| `--text-prose` | 17      | 17     | guide body, line height 1.75               |
| `--text-xs`    | 13      | 13     | eyebrows (600, sentence case), pill badges |

- Emphasis inside a headline: the same font in `accent-ink` (`.u`). No serif words, no marker boxes.
- Fonts are fetched at build (Astro fonts, Google provider) and self-hosted; Inter is preloaded.

## Shape

| Token              | Value | Applies to                                                 |
| ------------------ | ----- | ---------------------------------------------------------- |
| `--radius-control` | 999px | buttons, chips, tags, inputs, badges, toggles              |
| `--radius-card`    | 16px  | cards, callout, gate, prompt card, link cards, consent box |
| `--radius-inline`  | 6px   | inline code, swatches, small icon tiles                    |

`0` and `50%` (true circles) are the only other values allowed. Nothing is rotated.

## Layers, motion, icons

- z-index only from `--z-raised 1`, `--z-sticky 30` (mobile filter bar), `--z-bar 40` (sticky bar),
  `--z-nav 50`, `--z-skip 100`.
- Motion: `--dur-fast .15s` (colour, border), `--dur-base .25s` (lift), `--dur-reveal .6s`, all
  `--ease-out`. Animate `transform` and `opacity` only. Everything collapses under
  `prefers-reduced-motion`. One marquee per page (home hero cards).
- Icons: Phosphor regular through `src/lib/icons.ts` and `<Icon name="…">`. Never paste SVG path data.

## Copy and layout rules

- **No em or en dashes** anywhere (`—`, `–`). Use a period, comma, colon or parentheses.
- **One CTA label per intent** (`CTA` in `src/site.config.ts`):
  - subscribe: `Subscribe free` (nav, hero secondary, sticky bar, signup form, guide promo strip)
  - browse: `Browse guides` (hero primary, home and guide footers, contact inquiry link)
  - unlock (gate only): `Unlock all`
- **Eyebrows**: at most one per three sections on a page. Pill badges count as eyebrows.
- **Hero**: at most four text elements (badge, headline, subtext of 20 words or fewer, CTAs).
- **Section headers stack** (headline, then text at max 65ch).
- No invented metrics. Numbers on the page are computed (guide count) or come from `PROFILE.stats`.
- Middle dot `·` at most once per line.

## Components

| Component            | File                                       | Notes                                                                  |
| -------------------- | ------------------------------------------ | ---------------------------------------------------------------------- |
| Header, mobile sheet | `components/Header.astro`                  | wordmark, Guides, Contact, social icons, subscribe CTA (<480px hidden) |
| Wordmark             | `Logo.astro`                               | name + accent full stop; favicon is the same `S.` mark                 |
| Social links         | `SocialLinks.astro`                        | icons / pills / text; renders nothing until `PROFILE` is filled        |
| Hero cards           | `HeroCards.astro`                          | latest real guides as white lifted cards, topic tag in `accent-tint`   |
| Footer, sticky bar   | `Footer.astro`, `StickyBar.astro`          | footer is `inverse`; sticky bar is translucent paper                   |
| Guide card           | `GuideRow.astro`                           | alternates `surface` / `surface-muted`                                 |
| Guide TOC            | `GuideToc.astro`                           | sidebar (desktop) and inside the summary box (mobile)                  |
| Email form           | `EmailForm.astro`                          | gate: one row + notice; signup: required and optional checkboxes       |
| Prompt card          | `Composer.astro` and ` ```chatgpt ` fences | copy button, `<placeholder>` highlight                                 |
| Contact              | `pages/contact.astro`                      | inquiry cards + contact box; mailto once `PROFILE.email` is set        |

States every interactive component must have: default, hover, focus-visible (3px `focus-ring`),
active (press), disabled or busy (`aria-disabled`), and for lists an empty state.

## Rules the build enforces

`pnpm check` runs `scripts/check-design.ts` (rules in `scripts/lib/design-rules.ts`, unit-tested):

| Rule                 | Fails when                                                                                  |
| -------------------- | ------------------------------------------------------------------------------------------- |
| `raw-color`          | a hex, `rgb()`, `hsl()`, `oklch()`, `white` or `black` appears outside `tokens.css`         |
| `dash`               | an em or en dash appears in `src/` (code, copy or guide content)                            |
| `radius`             | `border-radius` is not a `--radius-*` token, `0` or `50%`                                   |
| `z-index`            | `z-index` is not a `--z-*` token                                                            |
| `font-family`        | `font-family` is not a `--font-*` token                                                     |
| `hand-drawn-icon`    | SVG path data appears outside the icon module                                               |
| `light-only`         | `prefers-color-scheme` or `data-theme` in source, or `tokens.css` defines a non-light theme |
| `retired-decoration` | handwritten note, box highlight, cream button, sticker shadow or a small tilt returns       |

Also in CI: `pnpm contrast`, ESLint (`href="/…"` must use `withBase()`), Playwright (layout,
mobile overflow, gate, light theme even when the OS is dark), and visual snapshots locally
(`VISUAL=1 pnpm test:e2e`).

## Review checklist (not automated)

- [ ] Eyebrow and badge budget per page respected
- [ ] Hero has four text elements or fewer; subtext 20 words or fewer
- [ ] No new CTA label for an existing intent
- [ ] Red used only for the primary action and highlighted words
- [ ] Looked at 390px: no horizontal scroll, no wrapped CTA
- [ ] New colour combination added to `contrast-check.ts`

## Known debt

- No portrait or real content imagery yet. A personal site needs at least a portrait and a few real
  post or reel thumbnails (4:5). The hero cards currently link real guides using type only.
- `PROFILE` is mostly empty: handle, email, socials and audience stats are hidden until filled in.
