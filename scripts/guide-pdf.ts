/**
 * Printable PDF of a guide, in the guide page's own style.
 *
 *   pnpm pdf <slug>               build, render one guide to .pdfs/<slug>.pdf, record size + pages
 *   pnpm pdf --all                same for every guide that is not a draft
 *   pnpm pdf <slug> --upload      …then upload it (and index.json) to the private KV namespace
 *   pnpm pdf <slug> --upload-only upload what is already in .pdfs/ without rendering
 *   pnpm pdf <slug> --no-build    reuse the last PDF build (.pdf-build/) to iterate faster
 *
 * PDFs are subscriber-only: they are not committed and not part of the site. The Worker
 * (workers/subscribe, GET /pdf/<slug>) serves them from Workers KV to people with a signed pass.
 * Uploading uses wrangler with your Cloudflare login and the PDFS binding in workers/subscribe/wrangler.jsonc.
 *
 * How: builds the site into .pdf-build/ with PUBLISH_NOW in the far future (so scheduled guides
 * render too), opens /guides/<slug>/ in Chromium with the guide unlocked, and prints it with the
 * site's print styles (@media print in global.css and the guide page): no header, promo band,
 * sidebar, gate or sticky bar; every step, prompt card and table in full; a page footer with the
 * title and page numbers. Then writes pdf.sizeKB / pdf.pages into the guide's frontmatter.
 */
import { execSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { chromium } from '@playwright/test';
import { PDFDocument } from 'pdf-lib';
import { readGuideEntries, writePdfMeta, PDF_DIR } from './lib/frontmatter.ts';
import { serveDir } from './lib/static-server.ts';
import { guideSlug } from '../src/lib/text.ts';
import { UNLOCK_STORAGE_KEY, SITE } from '../src/site.config.ts';

const BUILD_DIR = '.pdf-build';
// The PDF prints the guide's public address, so build with the live site's URL and sub-path.
// Override when the site moves: PUBLIC_SITE_URL=https://example.com PUBLIC_BASE_PATH=/ pnpm pdf <slug>
const SITE_URL = process.env.PUBLIC_SITE_URL || 'https://gosbhs12.github.io';
const BASE = process.env.PUBLIC_BASE_PATH || '/sung-creator/';
const args = process.argv.slice(2);
const all = args.includes('--all');
const noBuild = args.includes('--no-build');
const uploadOnly = args.includes('--upload-only');
const upload = uploadOnly || args.includes('--upload');
const wanted = args.filter((a) => !a.startsWith('--'));

const entries = readGuideEntries().filter((e) => !(e.data as { draft?: boolean }).draft);
const bySlug = new Map(entries.map((e) => [guideSlug(e.id), e]));
const slugs = all ? [...bySlug.keys()] : wanted;
if (!slugs.length) {
  console.error('Usage: pnpm pdf <slug> [more slugs] | pnpm pdf --all   [--upload | --upload-only] [--no-build]');
  console.error(`Guides: ${[...bySlug.keys()].join(', ')}`);
  process.exit(1);
}
const unknown = slugs.filter((s) => !bySlug.has(s));
if (unknown.length) {
  console.error(`Unknown or draft guide: ${unknown.join(', ')}`);
  process.exit(1);
}

/** Upload rendered PDFs plus index.json (title + publish date per guide, read by the Worker) to KV. */
function uploadToBucket(list: string[]): void {
  const manifest = Object.fromEntries(
    entries.map((e) => {
      const d = e.data as { title: string; publishDate: string | Date };
      const date = d.publishDate instanceof Date ? d.publishDate.toISOString().slice(0, 10) : String(d.publishDate);
      return [guideSlug(e.id), { title: d.title, publishDate: date }];
    }),
  );
  mkdirSync(PDF_DIR, { recursive: true });
  const manifestFile = join(PDF_DIR, 'index.json');
  writeFileSync(manifestFile, JSON.stringify(manifest, null, 2));
  const worker = join(process.cwd(), 'workers/subscribe');
  const put = (key: string, file: string) =>
    execSync(`pnpm dlx wrangler@4 kv key put "${key}" --path="${join(process.cwd(), file)}" --binding=PDFS --remote`, {
      cwd: worker,
      stdio: ['ignore', 'ignore', 'inherit'],
    });
  for (const slug of list) {
    const file = join(PDF_DIR, `${slug}.pdf`);
    if (!existsSync(file)) {
      console.error(`✖ ${slug}: ${file} not found; render it first (pnpm pdf ${slug})`);
      process.exitCode = 1;
      continue;
    }
    put(`${slug}.pdf`, file);
    console.log(`↑ kv PDFS/${slug}.pdf`);
  }
  put('index.json', manifestFile);
  console.log(
    `↑ kv PDFS/index.json (${Object.keys(manifest).length} guide${Object.keys(manifest).length === 1 ? '' : 's'})`,
  );
}

if (uploadOnly) {
  uploadToBucket(slugs);
  process.exit();
}

if (!noBuild || !existsSync(join(BUILD_DIR, 'index.html'))) {
  console.log('Building the site for PDF rendering (every guide visible)…');
  execSync('pnpm exec astro build', {
    stdio: ['ignore', 'ignore', 'inherit'],
    env: {
      ...process.env,
      OUT_DIR: BUILD_DIR,
      PUBLISH_NOW: '2099-01-01T00:00:00Z',
      PUBLIC_SITE_URL: SITE_URL,
      PUBLIC_BASE_PATH: BASE,
    },
  });
}

const site = await serveDir(BUILD_DIR, BASE);
const browser = await chromium.launch();
const context = await browser.newContext({ viewport: { width: 1200, height: 900 } });
// unlocked before first paint, exactly like a subscriber's browser
await context.addInitScript((key) => localStorage.setItem(key, '1'), UNLOCK_STORAGE_KEY);
const page = await context.newPage();
mkdirSync(PDF_DIR, { recursive: true });

const footer = (title: string) => `
  <div style="width:100%;padding:0 16mm;font-family:-apple-system,Helvetica,Arial,sans-serif;font-size:8px;color:#74695c;display:flex;justify-content:space-between;">
    <span>${SITE.name}. &nbsp;·&nbsp; ${title.replace(/&/g, '&amp;').replace(/</g, '&lt;')}</span>
    <span><span class="pageNumber"></span> / <span class="totalPages"></span></span>
  </div>`;

let failed = 0;
for (const slug of slugs) {
  const entry = bySlug.get(slug)!;
  const title = String((entry.data as { title: string }).title);
  const res = await page.goto(`${site.url}${BASE}guides/${slug}/`, { waitUntil: 'networkidle' });
  if (!res || res.status() !== 200) {
    console.error(`✖ ${slug}: page not found in the build (${res?.status()})`);
    failed++;
    continue;
  }
  await page.emulateMedia({ media: 'print' });
  await page.evaluate(async () => {
    document.querySelectorAll('details').forEach((d) => (d.open = true));
    await document.fonts.ready;
  });
  const allSections = await page.locator('.guide-section').count();
  const visibleSections = await page.locator('.guide-section:visible').count();
  if (visibleSections === 0 || visibleSections < allSections) {
    console.error(
      `✖ ${slug}: ${allSections - visibleSections} of ${allSections} sections hidden (unlock or print styles failed)`,
    );
    failed++;
    continue;
  }

  const out = join(PDF_DIR, `${slug}.pdf`);
  await page.pdf({
    path: out,
    format: 'A4',
    printBackground: true,
    preferCSSPageSize: true,
    displayHeaderFooter: true,
    headerTemplate: '<span></span>',
    footerTemplate: footer(title),
    tagged: true,
  });
  const bytes = readFileSync(out);
  const pages = (await PDFDocument.load(bytes, { updateMetadata: false })).getPageCount();
  const sizeKB = Math.max(1, Math.round(statSync(out).size / 1024));
  writePdfMeta(entry.file, sizeKB, pages);
  console.log(`✔ ${out}  ${pages} page${pages === 1 ? '' : 's'}, ${sizeKB} KB, all ${visibleSections} sections`);
}

await browser.close();
site.close();
if (failed) process.exit(1);
if (upload) uploadToBucket(slugs);
