import { test, expect, type APIRequestContext } from '@playwright/test';

// PUBLISH_NOW = 2026-12-14 KST (see scripts/e2e-serve.ts)
const PUBLISHED = ['card-news-hook-titles', 'reels-first-3-seconds', 'weekly-content-calendar'];
const SCHEDULED = ['caption-first-line', 'best-time-to-post'];

/** Absolute URL for a path relative to the project's base (never start with '/'). */
const at = (baseURL: string, rel: string) => new URL(rel, baseURL).toString();

async function sitemapUrls(request: APIRequestContext, baseURL: string): Promise<string[]> {
  const index = await (await request.get(at(baseURL, 'sitemap-index.xml'))).text();
  const maps = [...index.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1]);
  const urls: string[] = [];
  for (const m of maps) {
    const xml = await (await request.get(m)).text();
    urls.push(...[...xml.matchAll(/<loc>([^<]+)<\/loc>/g)].map((x) => x[1]));
  }
  return urls;
}

test('every sitemap page returns 200 and lives under the base path', async ({ request, baseURL }) => {
  const urls = await sitemapUrls(request, baseURL!);
  expect(urls.length).toBeGreaterThanOrEqual(5);
  for (const u of urls) {
    expect(u.startsWith(baseURL!), `${u} should start with ${baseURL}`).toBe(true);
    expect((await request.get(u)).status(), u).toBe(200);
  }
  for (const slug of PUBLISHED) expect(urls).toContain(at(baseURL!, `guides/${slug}/`));
  for (const slug of SCHEDULED) expect(urls.some((u) => u.includes(slug))).toBe(false);
});

test('no broken internal links, images, scripts or styles on any page', async ({ page, request, baseURL }) => {
  const origin = new URL(baseURL!).origin;
  const checked = new Map<string, number>();
  for (const url of await sitemapUrls(request, baseURL!)) {
    await page.goto(url);
    const refs = await page.$$eval('a[href], img[src], link[href], script[src]', (els) =>
      els.map((e) => (e as HTMLAnchorElement).href || (e as HTMLImageElement).src),
    );
    for (const ref of refs) {
      const u = new URL(ref);
      if (u.origin !== origin) continue;
      u.hash = '';
      const key = u.toString();
      if (!checked.has(key)) checked.set(key, (await request.get(key)).status());
      expect(checked.get(key), `${key} (linked from ${url})`).toBe(200);
      expect(u.pathname.startsWith(new URL(baseURL!).pathname), `${key} must include base path`).toBe(true);
    }
  }
  expect(checked.size).toBeGreaterThan(10);
});

test('PDFs of published guides are real PDFs; scheduled ones are not deployed', async ({ request, baseURL }) => {
  for (const slug of PUBLISHED) {
    const res = await request.get(at(baseURL!, `pdfs/${slug}.pdf`));
    expect(res.status(), slug).toBe(200);
    expect(res.headers()['content-type']).toContain('application/pdf');
    expect((await res.body()).subarray(0, 5).toString()).toBe('%PDF-');
  }
  for (const slug of SCHEDULED) {
    expect((await request.get(at(baseURL!, `pdfs/${slug}.pdf`))).status(), slug).toBe(404);
    expect((await request.get(at(baseURL!, `guides/${slug}/`))).status(), slug).toBe(404);
  }
});

test('RSS, robots and canonical/OG use absolute URLs with the base path', async ({ page, request, baseURL }) => {
  const rss = await (await request.get(at(baseURL!, 'rss.xml'))).text();
  expect(rss).toContain(at(baseURL!, `guides/${PUBLISHED[0]}/`));
  for (const slug of SCHEDULED) expect(rss).not.toContain(slug);

  const robots = await (await request.get(at(baseURL!, 'robots.txt'))).text();
  expect(robots).toContain(`Sitemap: ${at(baseURL!, 'sitemap-index.xml')}`);

  await page.goto(`guides/${PUBLISHED[0]}/`);
  await expect(page.locator('link[rel="canonical"]')).toHaveAttribute('href', at(baseURL!, `guides/${PUBLISHED[0]}/`));
  await expect(page.locator('meta[property="og:image"]')).toHaveAttribute('content', /^https?:\/\/.+\.png$/);
  const ld = JSON.parse((await page.locator('script[type="application/ld+json"]').textContent())!);
  expect(ld['@type']).toBe('Article');
  expect(ld.hasPart.cssSelector).toBe('.guide-section--locked');
});

test('unknown path shows the 404 page', async ({ page }) => {
  const res = await page.goto('does-not-exist/');
  expect(res?.status()).toBe(404);
  await expect(page.getByRole('heading', { level: 1 })).toContainText('This page');
});

test('guide list: chips filter, sync to the URL, show removable pills and an empty state', async ({ page }) => {
  await page.goto('guides/');
  const rows = page.locator('[data-guide]:visible');
  const count = page.locator('.lib-result__count');
  await expect(rows).toHaveCount(PUBLISHED.length);
  await expect(count).toHaveText(`${PUBLISHED.length} guides`);

  await page
    .getByRole('group', { name: 'Filter by topics' })
    .getByRole('button', { name: /Short-form video/ })
    .click();
  await expect(rows).toHaveCount(1);
  await expect(count).toHaveText('1 found');
  await expect(page).toHaveURL(/\?topic=short-form$/);
  const pill = page.locator('.lib-active');
  await expect(pill).toHaveText(/Short-form video/);

  await pill.click();
  await expect(rows).toHaveCount(PUBLISHED.length);
  await expect(page).not.toHaveURL(/\?/);

  await page.getByPlaceholder('Search guides').fill('zzz-no-such-guide');
  await expect(rows).toHaveCount(0);
  await expect(page).toHaveURL(/\?q=zzz-no-such-guide$/);
  await expect(page.getByText('No guides match these filters.')).toBeVisible();
  await page.getByRole('button', { name: 'Clear filters and search' }).click();
  await expect(rows).toHaveCount(PUBLISHED.length);
  await expect(page.getByPlaceholder('Search guides')).toHaveValue('');
});

test('guide list: deep link with ?tool=&q= is applied on load; unknown values are ignored', async ({ page }) => {
  await page.goto('guides/?tool=chatgpt&q=calendar');
  await expect(page.locator('[data-guide]:visible')).toHaveCount(1);
  await expect(
    page.getByRole('group', { name: 'Filter by tools' }).getByRole('button', { name: /ChatGPT/ }),
  ).toHaveAttribute('aria-pressed', 'true');
  await expect(page.getByPlaceholder('Search guides')).toHaveValue('calendar');
  await page.goto('guides/?tool=not-a-tool');
  await expect(page.locator('[data-guide]:visible')).toHaveCount(PUBLISHED.length);
});

test('keyboard: skip link moves focus to main content', async ({ page }) => {
  await page.goto('');
  await page.keyboard.press('Tab');
  await expect(page.getByRole('link', { name: 'Skip to content' })).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(page.locator('main#main')).toBeFocused();
});

test('site is English: html lang, og:locale, dates', async ({ page }) => {
  await page.goto('guides/card-news-hook-titles/');
  await expect(page.locator('html')).toHaveAttribute('lang', 'en');
  await expect(page.locator('meta[property="og:locale"]')).toHaveAttribute('content', 'en_US');
  await expect(page.locator('time')).toHaveText('Published Dec 12, 2026');
});

test('personal brand: wordmark, contact page, no empty social links', async ({ page }) => {
  await page.goto('');
  await expect(page.locator('.nav .brand')).toHaveText('Sung.');
  await page.getByRole('navigation', { name: 'Main' }).getByRole('link', { name: 'Contact' }).click();
  await expect(page).toHaveURL(/contact\/$/);
  await expect(page.getByRole('heading', { level: 1 })).toContainText('One email');
  await expect(page.locator('.inq-row')).toHaveCount(3);
  // PROFILE.email is empty: no invented address, the box offers the subscribe flow instead
  await expect(page.locator('a[href^="mailto:"]')).toHaveCount(0);
  await expect(page.locator('.contactbox').getByRole('link', { name: 'Subscribe free' })).toBeVisible();
  // PROFILE.socials is empty: no social link lists rendered anywhere
  await expect(page.locator('ul.social')).toHaveCount(0);
});

test.describe('light theme is locked', () => {
  test.use({ colorScheme: 'dark' });
  test('stays light when the OS prefers dark', async ({ page }) => {
    await page.goto('');
    const bg = await page.evaluate(() => getComputedStyle(document.body).backgroundColor);
    expect(bg).toBe('rgb(255, 253, 248)');
  });
});
