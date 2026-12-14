# Sung: working rules

Sung's personal brand site (static Astro, English): home, daily guides with an email gate, contact.
Everything about the person lives in `PROFILE` in `src/site.config.ts`; empty values stay hidden.
Never invent handles, emails or audience numbers. Docs: `README.md`, `docs/`.

## Design system (read DESIGN.md before any UI change)

- Use tokens from `src/styles/tokens.css` only: `--color-*`, `--font-*`, `--radius-control|card|inline`,
  `--z-*`. No raw colours, fonts, radii or z-index values in components.
- `--color-accent` is for fills; `--color-accent-ink` is for accent-coloured text.
- Icons: `<Icon name="…">` (Phosphor via `src/lib/icons.ts`). Never paste SVG paths.
- No em or en dashes anywhere, including guide content.
- One CTA label per intent, from `CTA` in `src/site.config.ts`: `Subscribe free`, `Browse guides`, `Unlock all`.
- No Gamdo branding anywhere on the site.
- Light theme only (no dark mode). Every change must work at 390px.

## Before you finish

```bash
pnpm check        # types, lint, format, design rules
pnpm contrast     # WCAG AA (light)
pnpm test:unit
pnpm test:e2e     # root and /sung-creator/ builds
```

Internal links go through `withBase()` (GitHub Pages sub-path). Guide authoring: `docs/publishing.md`.
