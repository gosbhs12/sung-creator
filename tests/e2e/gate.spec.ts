import { test, expect, type Page } from '@playwright/test';

const GUIDE = 'guides/card-news-hook-titles/';
const ENDPOINT = 'https://subscribe.test/';

async function mockEndpoint(page: Page, reply: Record<string, unknown>, status = 200) {
  const bodies: Record<string, unknown>[] = [];
  await page.route(ENDPOINT, async (route) => {
    bodies.push(JSON.parse(route.request().postData() ?? '{}'));
    await route.fulfill({
      status,
      contentType: 'application/json',
      body: JSON.stringify(reply),
      headers: { 'Access-Control-Allow-Origin': '*' },
    });
  });
  return bodies;
}

const gate = (page: Page) => page.locator('#gate');
const lockedSection = (page: Page) => page.locator('.guide-section--locked').first();

test('page structure follows the reference: lead, starter prompt, summary box, Quick Start, gate', async ({ page }) => {
  await page.goto(GUIDE);
  const order = await page.evaluate(() =>
    ['.callout-lead', 'details.toggle', '.inside', '[data-guide-body] h2', '#gate', '#pdf'].map(
      (s) => document.querySelector(s)!.getBoundingClientRect().top + window.scrollY,
    ),
  );
  expect([...order].sort((a, b) => a - b)).toEqual(order);
  await expect(page.locator('[data-guide-body] h2').first()).toHaveText('Quick Start');
  await expect(page.locator('details.toggle')).toHaveAttribute('open', '');
  await expect(page.locator('.inside__meta')).toHaveText('4 steps · takes about 10 min');
  await expect(page.locator('.prose .linkbtn')).toHaveCount(2);
  await expect(page.locator('.prose .linkbtn').first()).toHaveAttribute('target', '_blank');
});

test('TOC: Quick Start (never locked), numbered steps, extras under a divider', async ({ page }) => {
  await page.goto(GUIDE);
  const toc = page.locator('.toc--aside');
  await expect(toc.locator('.toc__link--quick')).toHaveText('Quick Start');
  await expect(toc.locator('.toc__link--quick [aria-label="Locked"]')).toHaveCount(0);
  await expect(toc.locator('.toc__list .toc__link[data-locked]')).toHaveCount(4);
  await expect(toc.locator('.toc__list .toc__link[data-locked]').first()).toContainText('Promise a number');
  await expect(toc.locator('.toc__extra .toc__link')).toHaveText(['Headline formula library']);
});

test('only Quick Start is readable before signup; PDF is behind the gate', async ({ page }) => {
  await page.goto(GUIDE);
  await expect(page.locator('.guide-section').first()).toBeVisible();
  await expect(lockedSection(page)).toBeHidden();
  await expect(gate(page)).toBeVisible();
  await expect(page.locator('.pdf-chip')).toBeHidden();
  await expect(page.locator('[data-pdf-link]').first()).toBeHidden();
  await expect(page.getByText(/Enter your email to get the printable PDF/)).toBeVisible();
});

test('prompt cards copy their text', async ({ page, context }) => {
  await context.grantPermissions(['clipboard-read', 'clipboard-write']);
  await page.goto(GUIDE);
  const card = page.locator('details.toggle .composer');
  await expect(card.locator('.composer__ph')).toContainText('<what the carousel is about');
  await card.getByRole('button', { name: 'Copy prompt' }).click();
  await expect(card.locator('.composer__copy-label')).toHaveText('Copied');
  const copied = await page.evaluate(() => navigator.clipboard.readText());
  expect(copied).toContain('Role: social media editor');
  // MDX ```chatgpt fences render as the same card
  await expect(page.locator('[data-guide-body] .composer[data-tool="chatgpt"]').first()).toBeVisible();
});

test('gate: invalid email is rejected client-side without a request', async ({ page }) => {
  const bodies = await mockEndpoint(page, { ok: true });
  await page.goto(GUIDE);
  const form = gate(page);
  await form.getByLabel('Email address').fill('not-an-email');
  await form.getByRole('button', { name: 'Unlock all' }).click();
  await expect(form.getByRole('status')).toContainText('enter a valid email address');
  await expect(form.getByLabel('Email address')).toHaveAttribute('aria-invalid', 'true');
  expect(bodies).toHaveLength(0);
  await expect(lockedSection(page)).toBeHidden();
});

test('gate: server rejection keeps the guide locked and shows the reason', async ({ page }) => {
  await mockEndpoint(page, { ok: false, error: 'turnstile_failed' }, 403);
  await page.goto(GUIDE);
  const form = gate(page);
  await form.getByLabel('Email address').fill('reader@example.com');
  await form.getByRole('button', { name: 'Unlock all' }).click();
  await expect(form.getByRole('status')).toContainText('security check');
  await expect(lockedSection(page)).toBeHidden();
});

test('gate: one-row signup unlocks every section, the PDF chip and button, and persists', async ({ page }) => {
  const bodies = await mockEndpoint(page, { ok: true, downloadToken: 'signed-pass' });
  await page.goto(GUIDE);
  const form = gate(page);
  await expect(form.getByRole('checkbox')).toHaveCount(0); // consent by notice, like the reference
  await form.getByLabel('Email address').fill('  Reader@Example.com ');
  await form.getByRole('button', { name: 'Unlock all' }).click();

  await expect(lockedSection(page)).toBeVisible();
  await expect(gate(page)).toBeHidden();
  await expect(page.locator('.pdf-chip')).toBeVisible();
  // PDFs are served by the Worker to holders of a signed pass, never from the site itself
  await expect(page.getByRole('link', { name: /Download PDF/ })).toHaveAttribute(
    'href',
    'https://subscribe.test/pdf/card-news-hook-titles?t=signed-pass&dl=1',
  );
  await expect(page.getByRole('link', { name: /Open in a new tab/ })).toHaveAttribute(
    'href',
    'https://subscribe.test/pdf/card-news-hook-titles?t=signed-pass',
  );

  expect(bodies).toHaveLength(1);
  expect(bodies[0]).toMatchObject({
    email: 'reader@example.com',
    source: 'guide',
    slug: 'card-news-hook-titles',
    privacyConsent: true,
    marketingConsent: false,
  });

  await page.goto('guides/reels-first-3-seconds/');
  await expect(lockedSection(page)).toBeVisible();
  await expect(gate(page)).toBeHidden();
});

test('locked TOC entry jumps to the gate instead of a hidden section', async ({ page }) => {
  await page.goto(GUIDE);
  await page.locator('.toc--aside .toc__link[data-locked]').first().click();
  await expect(gate(page).getByLabel('Email address')).toBeFocused();
});

test('home signup requires the privacy checkbox; marketing is optional', async ({ page }) => {
  const bodies = await mockEndpoint(page, { ok: true });
  await page.goto('');
  const form = page.locator('#subscribe form');
  await form.getByLabel('Email address').fill('home@example.com');
  await form.getByRole('button', { name: 'Subscribe free' }).click();
  await expect(form.getByRole('status')).toContainText('required consent box');
  expect(bodies).toHaveLength(0);

  await form.getByRole('checkbox', { name: /\(Required\)/ }).check();
  await form.getByRole('checkbox', { name: /\(Optional\)/ }).check();
  await form.getByRole('button', { name: 'Subscribe free' }).click();
  await expect(form.getByRole('status')).toContainText('You’re in');
  expect(bodies[0]).toMatchObject({ email: 'home@example.com', source: 'home', marketingConsent: true });
  await page.goto(GUIDE);
  await expect(lockedSection(page)).toBeVisible();
});

test('print view (used for the PDF) shows the whole guide without site chrome', async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('sung.guides.unlocked', '1'));
  await page.goto(GUIDE);
  await page.emulateMedia({ media: 'print' });
  await expect(page.locator('.print-brand')).toBeVisible();
  for (const sel of ['.nav', '.promo', '.toc-aside', '.gate', '.dl', '.stickybar', '.foot']) {
    await expect(page.locator(sel).first()).toBeHidden();
  }
  const all = await page.locator('.guide-section').count();
  await expect(page.locator('.guide-section:visible')).toHaveCount(all);
});

test('unlocked before PDFs were gated (no pass): the gate returns for the PDF only', async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('sung.guides.unlocked', '1'));
  const bodies = await mockEndpoint(page, { ok: true, downloadToken: 'fresh-pass' });
  await page.goto(GUIDE);
  await expect(lockedSection(page)).toBeVisible(); // the guide itself stays unlocked
  await expect(page.getByText('Enter your email again to get the PDF')).toBeVisible();
  await expect(page.getByRole('link', { name: /Download PDF/ })).toBeHidden();
  await gate(page).getByLabel('Email address').fill('again@example.com');
  await gate(page).getByRole('button', { name: 'Unlock all' }).click();
  await expect(page.getByRole('link', { name: /Download PDF/ })).toHaveAttribute('href', /\?t=fresh-pass&dl=1$/);
  await expect(gate(page)).toBeHidden();
  expect(bodies).toHaveLength(1);
});

test('terminal windows copy the commands without the "$" prompt', async ({ page, context }) => {
  await context.grantPermissions(['clipboard-read', 'clipboard-write']);
  await page.goto('guides/claude-code-token-savers/');
  const term = page.locator('.win[data-tool="terminal"]').first();
  await expect(term.locator('.win__title')).toHaveText('Terminal');
  await term.getByRole('button', { name: 'Copy command' }).click();
  const copied = await page.evaluate(() => navigator.clipboard.readText());
  expect(copied.split('\n')[0]).toBe('claude plugin marketplace add DietrichGebert/ponytail');
  expect(copied).not.toContain('$ ');
  await expect(page.locator('.win[data-tool="claude-code"] .win__input').first()).toBeVisible();
});

test('guide focus mode: only the guide, nothing that leads to another page of the site', async ({ page }) => {
  await page.goto(GUIDE);
  // no site header, promo band, sticky bar or "Browse guides"; the guide title is the first thing
  await expect(page.locator('.nav, .promo, .stickybar, .more, .foot__links')).toHaveCount(0);
  const firstHeading = await page.evaluate(() => document.querySelector('main h1')?.getBoundingClientRect().top ?? -1);
  expect(firstHeading).toBeLessThan(160);
  // the only internal page link is the privacy policy, and it opens in a new tab
  const internal = await page
    .locator('a[href^="/"]')
    .evaluateAll((as) => as.map((a) => ({ href: a.getAttribute('href'), target: a.getAttribute('target') })));
  expect(internal.every((l) => /\/privacy\/$/.test(l.href ?? '') && l.target === '_blank')).toBe(true);
});
