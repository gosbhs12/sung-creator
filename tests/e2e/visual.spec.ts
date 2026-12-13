import { test, expect } from '@playwright/test';

// Run with: VISUAL=1 pnpm test:e2e  (update baselines: add --update-snapshots)
// Baselines are OS-specific (fonts), so CI does not run these.
const PAGES = [
  ['home', ''],
  ['guides', 'guides/'],
  ['detail', 'guides/card-news-hook-titles/'],
] as const;

for (const [name, path] of PAGES) {
  test(`visual: ${name}`, async ({ page }) => {
    await page.goto(path);
    await page.evaluate(() => document.querySelectorAll('.rv').forEach((e) => e.classList.add('in')));
    await page.evaluate(() => document.fonts.ready);
    await expect(page).toHaveScreenshot(`${name}.png`, {
      fullPage: true,
      animations: 'disabled',
      mask: [page.locator('.cards__track')],
    });
  });
}
