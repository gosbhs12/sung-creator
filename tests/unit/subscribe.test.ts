import { test } from 'node:test';
import assert from 'node:assert/strict';
import { isValidEmail, buildPayload, checkForm, postSubscribe, errorMessage } from '../../src/lib/subscribe-core.ts';

const okInput = { email: 'a@b.co', privacyConsent: true, marketingConsent: false, honeypot: '', turnstileToken: 'tok' };

test('isValidEmail', () => {
  assert.equal(isValidEmail('a@b.co'), true);
  assert.equal(isValidEmail('  Name.Last+tag@Example.COM '), true);
  assert.equal(isValidEmail('no-at.example.com'), false);
  assert.equal(isValidEmail('a@b'), false);
  assert.equal(isValidEmail('a b@c.com'), false);
  assert.equal(isValidEmail('a@@b.com'), false);
  assert.equal(isValidEmail('a@b..com'), false);
  assert.equal(isValidEmail(''), false);
  // characters that are never valid unquoted, and malformed dots / labels
  for (const bad of ['x<script>@example.com', 'a"b@c.com', 'a,b@c.com', '.a@b.com', 'a.@b.com', 'a@-b.com', 'a@b.c0m1'])
    assert.equal(isValidEmail(bad), false, bad);
  assert.equal(isValidEmail("o'brien@example.co.uk"), true);
  assert.equal(isValidEmail('user@bücher.de'), true);
});

test('checkForm: email, required consent, honeypot, turnstile', () => {
  assert.deepEqual(checkForm(okInput, { requireTurnstile: true }), { ok: true });
  assert.equal(checkForm({ ...okInput, email: 'bad' }).ok, false);
  const noConsent = checkForm({ ...okInput, privacyConsent: false });
  assert.equal(noConsent.ok === false && noConsent.field, 'privacyConsent');
  const bot = checkForm({ ...okInput, honeypot: 'x' });
  assert.equal(bot.ok === false && bot.field, 'honeypot');
  const noToken = checkForm({ ...okInput, turnstileToken: '' }, { requireTurnstile: true });
  assert.equal(noToken.ok === false && noToken.field, 'turnstile');
  assert.deepEqual(checkForm({ ...okInput, turnstileToken: '' }, { requireTurnstile: false }), { ok: true });
});

test('buildPayload normalises email and records consent + context', () => {
  const p = buildPayload(
    okInput,
    { source: 'guide', slug: 'x', consentVersion: 'v1', page: '/guides/x/' },
    new Date('2026-12-14T00:00:00Z'),
  );
  assert.deepEqual(p, {
    email: 'a@b.co',
    source: 'guide',
    slug: 'x',
    page: '/guides/x/',
    privacyConsent: true,
    marketingConsent: false,
    consentVersion: 'v1',
    submittedAt: '2026-12-14T00:00:00.000Z',
    turnstileToken: 'tok',
  });
});

const payload = buildPayload(okInput, { source: 'home', consentVersion: 'v1', page: '/' });

test('postSubscribe: no endpoint → not stored (dev only)', async () => {
  const r = await postSubscribe('', payload, async () => {
    throw new Error('should not be called');
  });
  assert.deepEqual(r, { ok: true, stored: false });
});

test('postSubscribe: sends text/plain JSON (no preflight) and reads {ok:true}', async () => {
  let seen: RequestInit | undefined;
  const r = await postSubscribe('https://api.example/subscribe', payload, async (_url, init) => {
    seen = init;
    return new Response(JSON.stringify({ ok: true }), { status: 200 });
  });
  assert.deepEqual(r, { ok: true, stored: true });
  assert.equal(seen?.method, 'POST');
  assert.equal((seen?.headers as Record<string, string>)['Content-Type'], 'text/plain;charset=utf-8');
  assert.equal(JSON.parse(String(seen?.body)).turnstileToken, 'tok');
});

test('postSubscribe: server rejection keeps the error code', async () => {
  const r = await postSubscribe(
    'https://s',
    payload,
    async () => new Response(JSON.stringify({ ok: false, error: 'turnstile_failed' }), { status: 403 }),
  );
  assert.deepEqual(r, { ok: false, error: 'turnstile_failed' });
});

test('postSubscribe: unreadable or failed request is an error, never a silent success', async () => {
  const r1 = await postSubscribe('https://s', payload, async () => {
    throw new TypeError('Failed to fetch');
  });
  assert.deepEqual(r1, { ok: false, error: 'network' });
  const r2 = await postSubscribe('https://s', payload, async () => new Response('<html>502</html>', { status: 502 }));
  assert.deepEqual(r2, { ok: false, error: 'http_502' });
});

test('errorMessage maps server codes to English copy', () => {
  assert.match(errorMessage('invalid_email'), /email address/i);
  assert.match(errorMessage('turnstile_failed'), /security check/i);
  assert.match(errorMessage('whatever'), /try again/i);
});
