import { test } from 'node:test';
import assert from 'node:assert/strict';
import { isValidEmail, buildPayload, checkForm, postSubscribe } from '../../src/lib/subscribe-core.ts';

test('isValidEmail', () => {
  assert.equal(isValidEmail('a@b.co'), true);
  assert.equal(isValidEmail('  Name.Last+tag@Example.COM '), true);
  assert.equal(isValidEmail('no-at.example.com'), false);
  assert.equal(isValidEmail('a@b'), false);
  assert.equal(isValidEmail('a b@c.com'), false);
  assert.equal(isValidEmail(''), false);
});

test('checkForm: privacy consent is required, marketing optional, honeypot blocks', () => {
  assert.deepEqual(checkForm({ email: 'a@b.co', privacyConsent: true, marketingConsent: false, honeypot: '' }), { ok: true });
  assert.equal(checkForm({ email: 'bad', privacyConsent: true, marketingConsent: false, honeypot: '' }).ok, false);
  const noConsent = checkForm({ email: 'a@b.co', privacyConsent: false, marketingConsent: true, honeypot: '' });
  assert.equal(noConsent.ok, false);
  assert.equal(noConsent.ok === false && noConsent.field, 'privacyConsent');
  assert.deepEqual(checkForm({ email: 'a@b.co', privacyConsent: true, marketingConsent: false, honeypot: 'x' }), {
    ok: false,
    field: 'honeypot',
    message: '',
  });
});

test('buildPayload normalises email and records consent + context', () => {
  const p = buildPayload(
    { email: '  A@B.CO ', privacyConsent: true, marketingConsent: false, honeypot: '' },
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
  });
});

test('postSubscribe: no endpoint → stored locally only', async () => {
  const r = await postSubscribe('', { email: 'a@b.co' } as never, async () => {
    throw new Error('should not be called');
  });
  assert.deepEqual(r, { ok: true, stored: false });
});

test('postSubscribe: sends text/plain JSON (no CORS preflight) and reads {ok:true}', async () => {
  let seen: { url: string; init: RequestInit } | undefined;
  const r = await postSubscribe('https://script.example/exec', { email: 'a@b.co' } as never, async (url, init) => {
    seen = { url: String(url), init: init! };
    return new Response(JSON.stringify({ ok: true }), { status: 200 });
  });
  assert.deepEqual(r, { ok: true, stored: true });
  assert.equal(seen?.init.method, 'POST');
  assert.equal((seen?.init.headers as Record<string, string>)['Content-Type'], 'text/plain;charset=utf-8');
  assert.equal(JSON.parse(String(seen?.init.body)).email, 'a@b.co');
});

test('postSubscribe: server-side rejection is an error', async () => {
  const r = await postSubscribe('https://s/exec', { email: 'a@b.co' } as never, async () => new Response(JSON.stringify({ ok: false, error: 'invalid_email' })));
  assert.deepEqual(r, { ok: false, error: 'invalid_email' });
});

test('postSubscribe: CORS-blocked read falls back to no-cors send and counts as sent', async () => {
  const modes: (string | undefined)[] = [];
  const r = await postSubscribe('https://s/exec', { email: 'a@b.co' } as never, async (_u, init) => {
    modes.push(init?.mode);
    if (init?.mode !== 'no-cors') throw new TypeError('Failed to fetch');
    return new Response(null, { status: 200 });
  });
  assert.deepEqual(modes, [undefined, 'no-cors']);
  assert.deepEqual(r, { ok: true, stored: true });
});

test('postSubscribe: network down on both attempts is an error', async () => {
  const r = await postSubscribe('https://s/exec', { email: 'a@b.co' } as never, async () => {
    throw new TypeError('Failed to fetch');
  });
  assert.deepEqual(r, { ok: false, error: 'network' });
});
