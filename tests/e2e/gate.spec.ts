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
  await expect(page.getByText('Quick Start · 무료 공개')).toBeVisible();
  await expect(page.locator('.guide-section').first()).toBeVisible();
  await expect(lockedSection(page)).toBeHidden();
  await expect(gate(page)).toBeVisible();
  await expect(page.locator('[data-pdf-link]').first()).toBeHidden();
  await expect(page.getByText(/이메일을 등록하면 인쇄용 PDF/)).toBeVisible();
});

test('invalid email and missing consent are rejected client-side without a request', async ({ page }) => {
  const bodies = await mockEndpoint(page, { ok: true });
  await page.goto(GUIDE);
  const form = gate(page);
  await form.getByLabel('이메일 주소').fill('not-an-email');
  await form.getByRole('button', { name: '나머지 열기' }).click();
  await expect(form.getByRole('status')).toContainText('이메일 주소를 다시 확인');
  await expect(form.getByLabel('이메일 주소')).toHaveAttribute('aria-invalid', 'true');

  await form.getByLabel('이메일 주소').fill('reader@example.com');
  await form.getByRole('button', { name: '나머지 열기' }).click();
  await expect(form.getByRole('status')).toContainText('개인정보 수집·이용에 동의');
  expect(bodies).toHaveLength(0);
  await expect(lockedSection(page)).toBeHidden();
});

test('server rejection keeps the guide locked and shows the reason', async ({ page }) => {
  await mockEndpoint(page, { ok: false, error: 'turnstile_failed' }, 403);
  await page.goto(GUIDE);
  const form = gate(page);
  await form.getByLabel('이메일 주소').fill('reader@example.com');
  await form.getByRole('checkbox', { name: /개인정보 수집·이용 동의/ }).check();
  await form.getByRole('button', { name: '나머지 열기' }).click();
  await expect(form.getByRole('status')).toContainText('보안 확인');
  await expect(lockedSection(page)).toBeHidden();
});

test('successful signup sends consent + context, unlocks every section and the PDF, and persists', async ({ page }) => {
  const bodies = await mockEndpoint(page, { ok: true });
  await page.goto(GUIDE);
  const form = gate(page);
  await form.getByLabel('이메일 주소').fill('  Reader@Example.com ');
  await form.getByRole('checkbox', { name: /개인정보 수집·이용 동의/ }).check();
  await form.getByRole('button', { name: '나머지 열기' }).click();

  await expect(lockedSection(page)).toBeVisible();
  await expect(gate(page)).toBeHidden();
  await expect(page.getByRole('link', { name: /PDF 내려받기/ })).toBeVisible();
  await expect(page.getByRole('link', { name: /PDF 내려받기/ })).toHaveAttribute('download', /^감도가이드_.+\.pdf$/);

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
  await expect(gate(page).getByLabel('이메일 주소')).toBeFocused();
});

test('home signup form also unlocks guides', async ({ page }) => {
  const bodies = await mockEndpoint(page, { ok: true });
  await page.goto('');
  const form = page.locator('#subscribe form');
  await form.getByLabel('이메일 주소').fill('home@example.com');
  await form.getByRole('checkbox', { name: /개인정보 수집·이용 동의/ }).check();
  await form.getByRole('checkbox', { name: /광고성 정보 수신 동의/ }).check();
  await form.getByRole('button', { name: '무료로 구독하기' }).click();
  await expect(form.getByRole('status')).toContainText('등록됐어요');
  expect(bodies[0]).toMatchObject({ email: 'home@example.com', source: 'home', marketingConsent: true });
  await page.goto(GUIDE);
  await expect(lockedSection(page)).toBeVisible();
});
