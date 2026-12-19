---
name: guide-pdf
description: Make or refresh the printable PDF of a guide on this site, in the guide page's own style, and upload it to the private Workers KV store behind the subscriber-only download button. Use when a guide is new or edited, when asked to "make the PDF", "regenerate the guide PDF", "PDF 만들어/다시 만들어", or when a guide's PDF looks outdated.
---

# Guide PDF

Each guide offers a printable PDF to subscribers only (Download PDF / Open in new tab, from
`src/components/DownloadButton.astro`). The PDF is the guide page itself, printed: same fonts,
colours, prompt cards, link cards, tables and table of contents, without the site chrome.

PDFs are **not** in the repo or on the site. They live in a private Cloudflare Workers KV namespace (`PDFS`) and the
Worker (`workers/subscribe`, `GET /pdf/<slug>`) serves them to people holding the signed pass they
got when they left their email. Details: `docs/email-capture.md` ("PDF는 이메일을 남긴 사람만 받는다").

How it is made: `pnpm pdf <slug>` (`scripts/guide-pdf.ts`) builds the site into `.pdf-build/` with
every guide visible, opens `/guides/<slug>/` unlocked in Chromium, prints it with the print styles
(`@media print` at the end of `src/styles/global.css` and in `src/pages/guides/[slug].astro`), saves
`.pdfs/<slug>.pdf` (git-ignored), and writes `pdf.sizeKB` and `pdf.pages` into the guide's
frontmatter. With `--upload` it then uploads the PDF and `index.json` (title + publish date of every
guide, which the Worker uses to keep scheduled guides hidden) to KV.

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
   `✔ .pdfs/<slug>.pdf  6 pages, 433 KB, all 6 sections`. A `✖` line means stop and fix.

4. **Look at every page.** Try the Read tool on the PDF with `pages: "1-6"`. If it cannot render
   PDFs (no poppler), render the pages to PNG on macOS and read those:

   ```bash
   swift .claude/skills/guide-pdf/render-pages.swift .pdfs/<slug>.pdf "$CLAUDE_JOB_DIR/tmp/pdf" 1
   ```

   Check:
   - page 1 starts with the `Sung.` line and the guide's public URL, then the title, tags, lead box
   - every `STEP` section is there, and the last section ends with "More free guides from …"
   - prompt and terminal cards show their full text (nothing cut off), tables are complete
   - no site header, promo band, sidebar, email gate, download box or bottom bar
   - side margins look even, footer shows the title and `n / total` on every page
   - no page that is empty or holds only a heading

5. **Upload** once the pages look right (needs a Cloudflare login: `npx wrangler@4 login`, which
   the user must run themselves, e.g. `! npx wrangler@4 login`):

   ```bash
   pnpm pdf <slug> --upload-only     # uploads .pdfs/<slug>.pdf + index.json, no re-render
   ```

   Each line `↑ kv PDFS/<slug>.pdf` is one upload. If wrangler says "Not logged in",
   stop and ask the user to log in; do not try to work around it.

6. **Validate and commit** the updated `.mdx` (sizeKB / pages). Never commit the PDF itself:

   ```bash
   pnpm validate --check && pnpm check
   git add src/content/guides/*-<slug>.mdx
   ```

## When something looks wrong

| Symptom                                  | Fix                                                                                                                               |
| ---------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------- |
| `✖ … sections hidden`                    | the unlock key changed: check `UNLOCK_STORAGE_KEY` in `src/site.config.ts` and the gate CSS                                       |
| site chrome or the gate shows in the PDF | add the selector to the `@media print` block in `global.css` (shared) or `[slug].astro` (guide page)                              |
| a card or table is split across pages    | add its class to the `break-inside: avoid` list in the print block of `global.css`                                                |
| wrong URL at the top                     | the site moved: `PUBLIC_SITE_URL=https://… PUBLIC_BASE_PATH=/ pnpm pdf <slug>` (or change the defaults in `scripts/guide-pdf.ts`) |
| fonts look like system fonts             | run without `--no-build`                                                                                                          |
| site shows "PDF is coming soon"          | the build has no `PUBLIC_SUBSCRIBE_ENDPOINT` (repo variable); see `docs/email-capture.md` step 5                                  |
| Download PDF goes back to the email form | no or invalid pass: `DOWNLOAD_SECRET` changed, or the guide is missing from `index.json` (re-run with `--upload-only`)            |
| file over the limit (15 MB default)      | unlikely (about 0.4 MB each); `MAX_PDF_MB` raises the limit in `pnpm validate`                                                    |

Notes:

- A guide scheduled for a future date can be uploaded early; the Worker refuses it until the publish
  date (KST) in `index.json`.
- Visitors see the download only after leaving their email; the file name is `Sung_<title>.pdf`.
- Do not hand-edit `sizeKB` or `pages`; rerun the command instead.
