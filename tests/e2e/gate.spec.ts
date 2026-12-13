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

test('only Quick Start is visible before signup; PDF is behind the gate', async ({ page }) => {
  await page.goto(GUIDE);
  await expect(page.getByText('Quick Start · Free to read')).toBeVisible();
  await expect(page.locator('.guide-section').first()).toBeVisible();
  await expect(lockedSection(page)).toBeHidden();
  await expect(gate(page)).toBeVisible();
  await expect(page.locator('[data-pdf-link]').first()).toBeHidden();
  await expect(page.getByText(/Enter your email to get the printable PDF/)).toBeVisible();
});

test('invalid email and missing consent are rejected client-side without a request', async ({ page }) => {
  const bodies = await mockEndpoint(page, { ok: true });
  await page.goto(GUIDE);
  const form = gate(page);
  await form.getByLabel('Email address').fill('not-an-email');
  await form.getByRole('button', { name: 'Unlock the rest' }).click();
  await expect(form.getByRole('status')).toContainText('check your email address');
  await expect(form.getByLabel('Email address')).toHaveAttribute('aria-invalid', 'true');

  await form.getByLabel('Email address').fill('reader@example.com');
  await form.getByRole('button', { name: 'Unlock the rest' }).click();
  await expect(form.getByRole('status')).toContainText('Please agree');
  expect(bodies).toHaveLength(0);
  await expect(lockedSection(page)).toBeHidden();
});

test('server rejection keeps the guide locked and shows the reason', async ({ page }) => {
  await mockEndpoint(page, { ok: false, error: 'turnstile_failed' }, 403);
  await page.goto(GUIDE);
  const form = gate(page);
  await form.getByLabel('Email address').fill('reader@example.com');
  await form.getByRole('checkbox', { name: /\(Required\)/ }).check();
  await form.getByRole('button', { name: 'Unlock the rest' }).click();
  await expect(form.getByRole('status')).toContainText('security check');
  await expect(lockedSection(page)).toBeHidden();
});

test('successful signup sends consent + context, unlocks every section and the PDF, and persists', async ({ page }) => {
  const bodies = await mockEndpoint(page, { ok: true });
  await page.goto(GUIDE);
  const form = gate(page);
  await form.getByLabel('Email address').fill('  Reader@Example.com ');
  await form.getByRole('checkbox', { name: /\(Required\)/ }).check();
  await form.getByRole('button', { name: 'Unlock the rest' }).click();

  await expect(lockedSection(page)).toBeVisible();
  await expect(gate(page)).toBeHidden();
  await expect(page.getByRole('link', { name: /Download PDF/ })).toBeVisible();
  await expect(page.getByRole('link', { name: /Download PDF/ })).toHaveAttribute('download', /^Gamdo-Guides_.+\.pdf$/);

  expect(bodies).toHaveLength(1);
  expect(bodies[0]).toMatchObject({
    email: 'reader@example.com',
    source: 'guide',
    slug: 'card-news-hook-titles',
    privacyConsent: true,
    marketingConsent: false,
  });
  expect(bodies[0].consentVersion).toBeTruthy();

  // another guide is already open after reload
  await page.goto('guides/reels-first-3-seconds/');
  await expect(lockedSection(page)).toBeVisible();
  await expect(gate(page)).toBeHidden();
});

test('locked TOC entry jumps to the gate instead of a hidden section', async ({ page }) => {
  await page.goto(GUIDE);
  await page.locator('.toc__link[data-locked]').first().click();
  await expect(gate(page).getByLabel('Email address')).toBeFocused();
});

test('home signup form also unlocks guides', async ({ page }) => {
  const bodies = await mockEndpoint(page, { ok: true });
  await page.goto('');
  const form = page.locator('#subscribe form');
  await form.getByLabel('Email address').fill('home@example.com');
  await form.getByRole('checkbox', { name: /\(Required\)/ }).check();
  await form.getByRole('checkbox', { name: /\(Optional\)/ }).check();
  await form.getByRole('button', { name: 'Subscribe free' }).click();
  await expect(form.getByRole('status')).toContainText("You're in");
  expect(bodies[0]).toMatchObject({ email: 'home@example.com', source: 'home', marketingConsent: true });
  await page.goto(GUIDE);
  await expect(lockedSection(page)).toBeVisible();
});
