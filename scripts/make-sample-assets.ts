/**
 * Dev helper (not part of the daily workflow):
 *   pnpm tsx scripts/make-sample-assets.ts          → public/pdfs/{slug}.pdf for every guide missing one
 *   pnpm tsx scripts/make-sample-assets.ts --og     → also public/og/default.png
 *   pnpm tsx scripts/make-sample-assets.ts --force  → regenerate existing PDFs
 * Real guides should ship their own designed PDF; this only renders the MDX text for samples.
 */
import { existsSync, mkdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { chromium } from '@playwright/test';
import { readGuideEntries, PDF_DIR } from './lib/frontmatter.ts';
import { guideSlug } from '../src/lib/text.ts';
import { parseThemes } from './lib/contrast.ts';

const force = process.argv.includes('--force');
const withOg = process.argv.includes('--og');
const c = parseThemes(readFileSync('src/styles/tokens.css', 'utf8')).light;

const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const inline = (s: string) =>
  esc(s)
    .replace(/\*\*(.+?)\*\*/g, '<b>$1</b>')
    .replace(/`([^`]+)`/g, '<code>$1</code>');

/** Minimal markdown → HTML for sample PDFs (headings, lists, tables, code, paragraphs). */
function mdToHtml(md: string): string {
  const out: string[] = [];
  const lines = md.split('\n');
  for (let i = 0; i < lines.length; i++) {
    const l = lines[i];
    if (l.startsWith('```')) {
      const code: string[] = [];
      while (++i < lines.length && !lines[i].startsWith('```')) code.push(esc(lines[i]));
      out.push(`<pre>${code.join('\n')}</pre>`);
    } else if (l.startsWith('### ')) out.push(`<h3>${inline(l.slice(4))}</h3>`);
    else if (l.startsWith('## ')) out.push(`<h2>${inline(l.slice(3))}</h2>`);
    else if (/^\|/.test(l)) {
      const rows: string[] = [];
      for (; i < lines.length && lines[i].startsWith('|'); i++) {
        if (/^\|[-\s|]+\|$/.test(lines[i])) continue;
        const cells = lines[i]
          .split('|')
          .slice(1, -1)
          .map((x) => `<td>${inline(x.trim())}</td>`);
        rows.push(`<tr>${cells.join('')}</tr>`);
      }
      i--;
      out.push(`<table>${rows.join('')}</table>`);
    } else if (/^(-|\d+\.) /.test(l)) {
      const ordered = /^\d+\./.test(l);
      const items: string[] = [];
      for (; i < lines.length && /^(-|\d+\.) /.test(lines[i]); i++)
        items.push(`<li>${inline(lines[i].replace(/^(-|\d+\.) /, ''))}</li>`);
      i--;
      out.push(ordered ? `<ol>${items.join('')}</ol>` : `<ul>${items.join('')}</ul>`);
    } else if (l.trim()) out.push(`<p>${inline(l)}</p>`);
  }
  return out.join('\n');
}

const css = `
@page { size: A4; margin: 18mm 16mm; }
body { font-family: 'Helvetica Neue',Arial,sans-serif; color:${c.text}; font-size:11pt; line-height:1.75; word-break:keep-all; }
.brand { color:${c.accent}; font-weight:800; letter-spacing:.12em; font-size:9pt; }
h1 { font-size:24pt; line-height:1.25; margin:6pt 0 10pt; }
.inside { background:${c['surface-muted']}; border-radius:8pt; padding:10pt 12pt; margin:0 0 14pt; }
h2 { font-size:15pt; margin:22pt 0 6pt; padding-top:10pt; border-top:1px solid ${c.border}; }
h3 { font-size:12pt; margin:14pt 0 4pt; }
pre { background:${c.inverse}; color:${c['inverse-text']}; padding:10pt; border-radius:6pt; white-space:pre-wrap; font-size:9.5pt; }
code { background:${c['surface-muted']}; padding:1pt 4pt; border-radius:3pt; }
pre code { background:none; }
table { border-collapse:collapse; width:100%; margin:8pt 0; } td { border:1px solid ${c.border}; padding:5pt 7pt; }
footer { margin-top:24pt; color:${c['text-subtle']}; font-size:9pt; }`;

const browser = await chromium.launch();
const page = await browser.newPage();
mkdirSync(PDF_DIR, { recursive: true });

for (const e of readGuideEntries()) {
  const slug = guideSlug(e.id);
  const out = join(PDF_DIR, `${slug}.pdf`);
  if (existsSync(out) && !force) continue;
  const body = readFileSync(e.file, 'utf8').replace(/^---[\s\S]*?---/, '');
  const d = e.data as { title: string; inside?: string; summary: string };
  await page.setContent(
    `<!doctype html><html lang="ko"><head><meta charset="utf-8"><style>${css}</style></head><body>
     <div class="brand">SUNG · GUIDES</div><h1>${esc(d.title)}</h1>
     <div class="inside"><b>What you’ll be able to do</b><br>${esc(d.inside ?? d.summary)}</div>
     ${mdToHtml(body)}<footer>Sung · free guides</footer></body></html>`,
  );
  await page.pdf({ path: out, format: 'A4', printBackground: true });
  console.log(`✔ ${out}`);
}

if (withOg) {
  mkdirSync('public/og', { recursive: true });
  // Fonts come from the last build (dist/_astro/fonts) when present; system fallback otherwise.
  const display = "'Bricolage Grotesque','Avenir Next','Helvetica Neue',Arial,sans-serif";
  await page.setViewportSize({ width: 1200, height: 630 });
  await page.setContent(`<!doctype html><html><head><meta charset="utf-8">
  <link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Bricolage+Grotesque:wght@800&display=block">
  <style>
    body{margin:0;width:1200px;height:630px;background:${c.bg};font-family:${display};color:${c.text};display:flex;flex-direction:column;justify-content:center;padding:0 96px;box-sizing:border-box;position:relative;overflow:hidden}
    .band{position:absolute;right:-60px;top:0;bottom:0;width:380px;background:${c.accent};transform:skewX(-8deg)}
    .brand{font-size:40px;font-weight:800;letter-spacing:-1px}.brand span{color:${c.accent}}
    h1{font-size:84px;line-height:1.05;letter-spacing:-3px;margin:30px 0 22px;font-weight:800;max-width:760px}
    h1 span{color:${c.accent}}
    p{font-family:'Helvetica Neue',Arial,sans-serif;font-size:28px;color:${c['text-muted']};margin:0}
  </style></head><body><div class="band"></div>
  <div class="brand">Sung<span>.</span></div>
  <h1>I build with <span>AI</span>.</h1>
  <p>Free step-by-step guides for social media content</p></body></html>`);
  await page.waitForTimeout(800);
  await page.screenshot({ path: 'public/og/default.png' });
  console.log('✔ public/og/default.png');

  // Favicon: "S." monogram on the accent, same mark as the wordmark's full stop.
  await page.setViewportSize({ width: 192, height: 192 });
  await page.setContent(`<!doctype html><html><head><meta charset="utf-8">
  <link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Bricolage+Grotesque:wght@800&display=block">
  <style>body{margin:0;width:192px;height:192px;display:grid;place-items:center;background:${c.accent};border-radius:44px;
  font-family:${display};font-weight:800;font-size:132px;letter-spacing:-6px;color:${c['accent-contrast']}}span{color:${c.text}}</style></head>
  <body><div>S<span>.</span></div></body></html>`);
  await page.waitForTimeout(800);
  await page.screenshot({ path: 'public/favicon.png', omitBackground: true });
  console.log('✔ public/favicon.png');
}

await browser.close();
