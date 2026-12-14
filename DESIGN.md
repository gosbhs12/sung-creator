# Sung: design guide (v4, open for redesign)

How the site is styled and **how to change it**. Nothing here blocks a build: the design is meant to be
restyled by whoever works on it next. The only hard guards are functional (links work under the
GitHub Pages sub-path, pages build, the email gate works) and are covered by tests.

## Where the look lives

| To change                        | Edit                                   | Notes                                                                         |
| -------------------------------- | -------------------------------------- | ----------------------------------------------------------------------------- |
| Colours, radii, shadows, spacing | `src/styles/tokens.css`                | the theme; every component reads these variables                              |
| Typefaces                        | `src/theme.config.ts` (`THEME_FONTS`)  | any Google Font name; roles: body, display, mono, hand                        |
| Browser UI colour                | `src/theme.config.ts` (`THEME_COLOR`)  | match `--color-bg`                                                            |
| Reference accents                | `src/styles/accents.css`               | red bands, stickers, box highlight, handwritten notes, tape, paper button     |
| Shared building blocks           | `src/styles/global.css`                | buttons, eyebrow, badge, prose, prompt cards, toggles                         |
| Home page sections and order     | `src/site.config.ts` (`HOME_SECTIONS`) | `hero`, `stats`, `subscribe`, `latest`; each is `src/components/home/*.astro` |
| Optional layout pieces           | `src/site.config.ts` (`LAYOUT`)        | sticky bar, guide promo band, header social icons                             |
| Copy for buttons                 | `src/site.config.ts` (`CTA`)           | one place per label                                                           |
| Person: name, handle, socials    | `src/site.config.ts` (`PROFILE`)       | empty values stay hidden                                                      |
| A single component               | `src/components/*.astro`               | styles are scoped to the component                                            |

Live specimens of tokens and components: `/styleguide/` (not indexed).

## Current direction (v4)

A bright base matched to gamdo.my, with the reference personal site (lazyowen.com) showing through
in places.

- **Base (gamdo.my):** warm cream page, white cards with a 1px warm border and a soft long shadow,
  Inter, pill badges, a red primary button with a soft glow.
- **Accents (lazyowen.com):** a full-bleed red band with a tilted paper sticker, a paper box
  highlight and a handwritten note; heavy display weight; tan and white alternating cards; red round
  arrow buttons; masking tape on callouts; a dark bottom bar.
- **Where the accents are:** guide list header (red band), guide promo strip (red band), home signup
  (red band), home hero cards (handwritten label, tilt, sticker), lead callout and contact box (tape).
  The home hero and contact header stay bright.

To drop every accent at once, remove `@import './accents.css'` from `global.css` and replace the
classes `band`, `sticker`, `u-box`, `pen-note`, `tape`, `btn--paper` where they are used
(`grep -rn "band\|sticker\|u-box\|pen-note\|tape\|btn--paper" src`).

## Tokens at a glance

| Group     | Tokens                                                                                                                                                                                                                                                |
| --------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Colour    | `--color-bg`, `surface`, `surface-muted`, `surface-strong`, `text`, `text-soft`, `text-muted`, `text-subtle`, `border`, `border-strong`, `accent`, `accent-hover`, `accent-ink`, `accent-contrast`, `accent-tint`, `ink-fixed`, `inverse*`, `success` |
| Elevation | `--shadow-soft`, `--shadow-card`, `--shadow-lift`, `--shadow-cta`, `--shadow-cta-sm`, `--shadow-sticker`, `--glow-top`                                                                                                                                |
| Type      | `--font-body`, `--font-display`, `--font-mono`, `--font-hand`, `--text-*`, `--weight-*`, `--leading-*`, `--tracking-*`                                                                                                                                |
| Shape     | `--radius-control` (pills), `--radius-card`, `--radius-inline`                                                                                                                                                                                        |
| Layout    | `--wrap`, `--gutter`, `--section-y`, `--nav-h`, `--sticky-h`, `--z-*`                                                                                                                                                                                 |
| Motion    | `--dur-fast`, `--dur-base`, `--dur-reveal`, `--ease-out`, `--press-scale`                                                                                                                                                                             |

`--color-accent` is used for fills and `--color-accent-ink` for accent-coloured text, so the two can
diverge (for example in a dark theme). To add a theme, add another `/* @theme name */ … /* @end */`
block in `tokens.css` under a `[data-theme='name']` or media-query selector.

## Advisory checks (never block)

| Command                  | What it tells you                                                                                                                                                      |
| ------------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `pnpm lint:design`       | values hardcoded in components that could come from tokens (colour, radius, z-index, font), em/en dashes, pasted SVG paths. `--strict` makes it fail, if you want that |
| `pnpm contrast`          | WCAG AA contrast for the colour pairs in `scripts/contrast-check.ts`; renamed tokens are skipped. CI runs it but does not fail on it                                   |
| `VISUAL=1 pnpm test:e2e` | screenshot diffs; after an intended redesign run with `--update-snapshots`                                                                                             |

These are suggestions that keep a re-theme cheap and the site readable. Ignore them when a design
calls for it.

## What the tests do guard (functional only)

- Every page builds at the domain root and under `/sung-creator/`; internal links use `withBase()`
  (ESLint).
- No horizontal scroll at 390px; the mobile menu opens, closes with Escape and returns focus.
- The email gate: only Quick Start is visible before unlock; the form validates; the PDF appears after.
- Filters, search and URL sync on the guide list.

If a redesign changes markup that a test selects by class, update the selector in `tests/e2e/`.

## Known gaps

- No portrait or real content imagery yet. A personal site wants a portrait and a few real post or
  reel thumbnails (4:5).
- `PROFILE` is mostly empty: handle, email, socials and audience stats are hidden until filled in.
