import { test, expect } from '@playwright/test';

for (const path of ['', 'guides/', 'guides/card-news-hook-titles/', 'privacy/', 'nope/']) {
  test(`no horizontal scroll at 390px: /${path}`, async ({ page }) => {
    await page.goto(path);
    const width = await page.evaluate(() => document.documentElement.scrollWidth);
    expect(width).toBeLessThanOrEqual(390);
  });
}

test('header fits: menu button is on screen and does not overlap the brand', async ({ page }) => {
  await page.goto('');
  const toggle = await page.getByRole('button', { name: 'Open menu' }).boundingBox();
  const brand = await page.locator('.nav .brand').boundingBox();
  expect(toggle!.x + toggle!.width).toBeLessThanOrEqual(390);
  expect(brand!.x + brand!.width).toBeLessThan(toggle!.x);
});

test('mobile menu opens, closes with Escape, and returns focus', async ({ page }) => {
  await page.goto('');
  const toggle = page.getByRole('button', { name: 'Open menu' });
  await toggle.click();
  await expect(page.getByRole('navigation', { name: 'Mobile menu' })).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page.getByRole('navigation', { name: 'Mobile menu' })).toBeHidden();
  await expect(page.getByRole('button', { name: 'Open menu' })).toBeFocused();
});

test('guide TOC sits inside the summary box above the body on mobile', async ({ page }) => {
  await page.goto('guides/card-news-hook-titles/');
  const inside = await page.locator('.inside').boundingBox();
  await expect(page.locator('.toc--aside')).toBeHidden();
  await expect(page.locator('.toc--inside')).toBeVisible();
  const toc = await page.locator('.toc--inside').boundingBox();
  const body = await page.locator('[data-guide-body]').boundingBox();
  expect(toc!.y).toBeGreaterThan(inside!.y);
  expect(body!.y).toBeGreaterThan(toc!.y);
});

test('guide list on mobile: sticky bar, Filters button opens the panel, badge counts, Show N closes', async ({
  page,
}) => {
  await page.goto('guides/');
  const toggle = page.getByRole('button', { name: /Filters/ });
  const panel = page.locator('#lib-panel');
  await expect(panel).toBeHidden();
  await toggle.click();
  await expect(toggle).toHaveAttribute('aria-expanded', 'true');
  await expect(panel).toBeVisible();
  await panel.getByRole('button', { name: /TikTok/ }).click();
  const done = panel.getByRole('button', { name: /Show \d+ guides?/ });
  await expect(done).toHaveText('Show 1 guide');
  await done.click();
  await expect(panel).toBeHidden();
  await expect(toggle.locator('.lib-filter-btn__count')).toHaveText('1');
  await expect(page.locator('[data-guide]:visible')).toHaveCount(1);

  await page.evaluate(() => window.scrollTo(0, 600));
  const bar = await page.locator('.lib-bar').boundingBox();
  expect(Math.round(bar!.y)).toBe(65); // stuck under the 65px nav
});

test('sticky bar CTA stays on one line at 390px', async ({ page }) => {
  await page.goto('');
  const cta = await page.locator('.stickybar__cta').boundingBox();
  expect(cta!.height).toBeLessThanOrEqual(48);
});
