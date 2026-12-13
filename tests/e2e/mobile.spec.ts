import { test, expect } from '@playwright/test';

for (const path of ['', 'guides/', 'guides/card-news-hook-titles/', 'privacy/', 'nope/']) {
  test(`no horizontal scroll at 390px: /${path}`, async ({ page }) => {
    await page.goto(path);
    const width = await page.evaluate(() => document.documentElement.scrollWidth);
    expect(width).toBeLessThanOrEqual(390);
  });
}

test('mobile menu opens, closes with Escape, and returns focus', async ({ page }) => {
  await page.goto('');
  const toggle = page.getByRole('button', { name: '메뉴 열기' });
  await toggle.click();
  await expect(page.getByRole('navigation', { name: '모바일 메뉴' })).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page.getByRole('navigation', { name: '모바일 메뉴' })).toBeHidden();
  await expect(page.getByRole('button', { name: '메뉴 열기' })).toBeFocused();
});

test('guide TOC sits inside the summary box above the body on mobile', async ({ page }) => {
  await page.goto('guides/card-news-hook-titles/');
  const inside = await page.locator('.inside').boundingBox();
  const toc = await page.locator('.toc').boundingBox();
  const body = await page.locator('[data-guide-body]').boundingBox();
  expect(toc!.y).toBeGreaterThan(inside!.y);
  expect(body!.y).toBeGreaterThan(toc!.y);
});
