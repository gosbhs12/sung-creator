/**
 * Site images (not PDFs: guide PDFs come from `pnpm pdf <slug>`, see scripts/guide-pdf.ts):
 *   pnpm tsx scripts/make-sample-assets.ts   → public/og/default.png and public/favicon.png
 */
import { mkdirSync, readFileSync } from 'node:fs';
import { chromium } from '@playwright/test';
import { parseThemes } from './lib/contrast.ts';

const c = parseThemes(readFileSync('src/styles/tokens.css', 'utf8')).light;

const browser = await chromium.launch();
const page = await browser.newPage();

{
  mkdirSync('public/og', { recursive: true });
  // Fonts come from the last build (dist/_astro/fonts) when present; system fallback otherwise.
  const display = "'Inter','Helvetica Neue',Arial,sans-serif";
  await page.setViewportSize({ width: 1200, height: 630 });
  await page.setContent(`<!doctype html><html><head><meta charset="utf-8">
  <link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Inter:wght@500;700&display=block">
  <style>
    body{margin:0;width:1200px;height:630px;background:radial-gradient(900px 520px at 92% -10%, ${c['accent-tint']} 0%, transparent 70%), ${c.bg};font-family:${display};color:${c.text};display:flex;flex-direction:column;justify-content:center;padding:0 96px;box-sizing:border-box;position:relative;overflow:hidden}
    .brand{font-size:40px;font-weight:700;letter-spacing:-1px}.brand span{color:${c.accent}}
    h1{font-size:88px;line-height:1.05;letter-spacing:-3px;margin:30px 0 22px;font-weight:700;max-width:900px}
    h1 span{color:${c.accent}}
    p{font-size:30px;font-weight:500;color:${c['text-soft']};margin:0}
  </style></head><body>
  <div class="brand">Sung<span>.</span></div>
  <h1>I build with <span>AI</span>.</h1>
  <p>Free step-by-step guides for Claude Code and AI tools</p></body></html>`);
  await page.waitForTimeout(800);
  await page.screenshot({ path: 'public/og/default.png' });
  console.log('✔ public/og/default.png');

  // Favicon: "S." monogram on the accent, same mark as the wordmark's full stop.
  await page.setViewportSize({ width: 192, height: 192 });
  await page.setContent(`<!doctype html><html><head><meta charset="utf-8">
  <link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Inter:wght@500;700&display=block">
  <style>body{margin:0;width:192px;height:192px;display:grid;place-items:center;background:${c.accent};border-radius:44px;
  font-family:${display};font-weight:700;font-size:128px;letter-spacing:-7px;color:${c['accent-contrast']}}span{color:${c.text}}</style></head>
  <body><div>S<span>.</span></div></body></html>`);
  await page.waitForTimeout(800);
  await page.screenshot({ path: 'public/favicon.png', omitBackground: true });
  console.log('✔ public/favicon.png');
}

await browser.close();
