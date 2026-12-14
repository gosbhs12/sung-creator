# Gamdo Guides: working rules

Static Astro site (English). Daily guides with an email gate. Docs: `README.md`, `docs/`.

## Design system (read DESIGN.md before any UI change)

- Use tokens from `src/styles/tokens.css` only: `--color-*`, `--font-*`, `--radius-control|card|inline`,
  `--z-*`. No raw colours, fonts, radii or z-index values in components.
- `--color-accent` is for fills; `--color-accent-ink` is for accent-coloured text.
- Icons: `<Icon name="…">` (Phosphor via `src/lib/icons.ts`). Never paste SVG paths.
- No em or en dashes anywhere, including guide content.
- One CTA label per intent: `Subscribe free`, `Try Gamdo AI`, `Browse guides`, `Unlock all`.
- Every change must work in light and dark mode and at 390px.

## Before you finish

```bash
pnpm check        # types, lint, format, design rules
pnpm contrast     # WCAG AA, both themes
pnpm test:unit
pnpm test:e2e     # root and /sung-creator/ builds
```

Internal links go through `withBase()` (GitHub Pages sub-path). Guide authoring: `docs/publishing.md`.
