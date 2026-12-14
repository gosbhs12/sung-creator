# Sung: working notes

Sung's personal brand site (static Astro, English): home, daily guides with an email gate, contact.
Everything about the person lives in `PROFILE` in `src/site.config.ts`; empty values stay hidden.
Never invent handles, emails or audience numbers. Docs: `README.md`, `DESIGN.md`, `docs/`.

## Design is open

The design is meant to be reworked by whoever comes next. `DESIGN.md` maps where each part of the
look lives (theme tokens, fonts, accent layer, home sections, layout flags) and describes the current
direction; it is guidance, not a gate. Design checks are advisory and never block a build.

Conventions that keep a redesign cheap (follow them unless the design calls for something else):

- Prefer tokens from `src/styles/tokens.css` over hardcoded values, so one edit restyles the site.
- Icons go through `<Icon name="…">` (Phosphor via `src/lib/icons.ts`).
- Button labels come from `CTA` in `src/site.config.ts`.
- Check new layouts at 390px.
- No Gamdo branding in visible copy (a content decision, not a style one).

## Before you finish

```bash
pnpm check         # types, lint, format
pnpm test:unit
pnpm test:e2e      # root and /sung-creator/ builds
pnpm lint:design   # optional hints
pnpm contrast      # optional contrast report
```

Internal links go through `withBase()` (GitHub Pages sub-path). Guide authoring: `docs/publishing.md`.
