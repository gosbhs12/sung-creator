---
name: guide-pdf
description: Make or refresh the printable PDF of a guide on this site, in the guide page's own style, and wire it into the download button. Use when a guide is new or edited, when asked to "make the PDF", "regenerate the guide PDF", "PDF 만들어/다시 만들어", or when a guide's PDF looks outdated.
---

# Guide PDF

Each guide offers a printable PDF after the email unlock (Download PDF / Open in new tab, from
`src/components/DownloadButton.astro`). The PDF is the guide page itself, printed: same fonts,
colours, prompt cards, link cards, tables and table of contents, without the site chrome.

How it is made: `pnpm pdf <slug>` (`scripts/guide-pdf.ts`) builds the site into `.pdf-build/` with
every guide visible, opens `/guides/<slug>/` unlocked in Chromium, prints it with the print styles
(`@media print` at the end of `src/styles/global.css` and in `src/pages/guides/[slug].astro`), saves
`public/pdfs/<slug>.pdf`, and writes `pdf.sizeKB` and `pdf.pages` into the guide's frontmatter.

## Steps

1. **Find the slug.** Guides live in `src/content/guides/YYYY-MM-DD-<slug>.mdx`; the slug is the
   part after the date. If you were given a title, `grep -l "title: '<words>" src/content/guides/*.mdx`.
   Drafts (`draft: true`) are skipped.

2. **Check the frontmatter has a `pdf:` block** pointing at the slug. Add it if missing (the
   numbers are rewritten in step 3):

   ```yaml
   pdf:
     file: /pdfs/<slug>.pdf
     sizeKB: 1
     pages: 1
   ```

3. **Render.**

   ```bash
   pnpm pdf <slug>            # one guide (several slugs are fine)
   pnpm pdf --all             # every guide
   ```

   Add `--no-build` only to re-render without content changes (it reuses `.pdf-build/`). After
   editing a guide or any style, run without it. The run prints one line per guide, e.g.
   `✔ public/pdfs/<slug>.pdf  6 pages, 433 KB, all 6 sections`. A `✖` line means stop and fix.

4. **Look at every page.** Try the Read tool on the PDF with `pages: "1-6"`. If it cannot render
   PDFs (no poppler), render the pages to PNG on macOS and read those:

   ```bash
   swift .claude/skills/guide-pdf/render-pages.swift public/pdfs/<slug>.pdf "$CLAUDE_JOB_DIR/tmp/pdf" 1
   ```

   Check:
   - page 1 starts with the `Sung.` line and the guide's public URL, then the title, tags, lead box
   - every `STEP` section is there, and the last section ends with "More free guides from …"
   - prompt and terminal cards show their full text (nothing cut off), tables are complete
   - no site header, promo band, sidebar, email gate, download box or bottom bar
   - side margins look even, footer shows the title and `n / total` on every page
   - no page that is empty or holds only a heading

5. **Validate and commit** the PDF together with the updated `.mdx`:

   ```bash
   pnpm validate --check && pnpm check
   git add public/pdfs/<slug>.pdf src/content/guides/*-<slug>.mdx
   ```

## When something looks wrong

| Symptom                                  | Fix                                                                                                                               |
| ---------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------- |
| `✖ … sections hidden`                    | the unlock key changed: check `UNLOCK_STORAGE_KEY` in `src/site.config.ts` and the gate CSS                                       |
| site chrome or the gate shows in the PDF | add the selector to the `@media print` block in `global.css` (shared) or `[slug].astro` (guide page)                              |
| a card or table is split across pages    | add its class to the `break-inside: avoid` list in the print block of `global.css`                                                |
| wrong URL at the top                     | the site moved: `PUBLIC_SITE_URL=https://… PUBLIC_BASE_PATH=/ pnpm pdf <slug>` (or change the defaults in `scripts/guide-pdf.ts`) |
| fonts look like system fonts             | run without `--no-build`                                                                                                          |
| file over the limit (15 MB default)      | unlikely (about 0.4 MB each); `MAX_PDF_MB` raises the limit in `pnpm validate`                                                    |

Notes:

- A guide scheduled for a future date still gets its PDF; the deploy hides it until the publish date
  (`scripts/postbuild.ts`).
- Visitors see the download only after leaving their email; the file name is `Sung_<title>.pdf`.
- Do not hand-edit `sizeKB` or `pages`; rerun the command instead.
