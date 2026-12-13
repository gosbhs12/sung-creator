import { test } from 'node:test';
import assert from 'node:assert/strict';
import { handle, type Env, type Deps } from '../../workers/subscribe/src/handler.ts';

type Row = Record<string, unknown>;

function fakeDb() {
  const subscribers = new Map<string, Row>();
  const events: Row[] = [];
  const db = {
    prepare(sql: string) {
      let args: unknown[] = [];
      const stmt = {
        bind(...a: unknown[]) {
          args = a;
          return stmt;
        },
        async first() {
          if (sql.startsWith('SELECT')) return subscribers.get(String(args[0])) ?? null;
          return null;
        },
        async run() {
          if (sql.startsWith('INSERT INTO subscribers')) {
            const [email, marketing, version, now] = args;
            const prev = subscribers.get(String(email));
            subscribers.set(String(email), {
              email,
              marketing_consent: marketing,
              consent_version: version,
              created_at: prev?.created_at ?? now,
              updated_at: now,
            });
          } else if (sql.startsWith('INSERT INTO signup_events')) {
            events.push({ args });
          }
          return { success: true };
        },
      };
      return stmt;
    },
  };
  return { db, subscribers, events };
}

const ORIGIN = 'https://gosbhs12.github.io';

function setup(over: Partial<Env> = {}, verify: Row = { success: true, hostname: 'gosbhs12.github.io' }) {
  const { db, subscribers, events } = fakeDb();
  const calls: { url: string; body: string; headers: Record<string, string> }[] = [];
  const waits: Promise<unknown>[] = [];
  const env: Env = {
    DB: db as unknown as Env['DB'],
    TURNSTILE_SECRET: 'secret',
    ALLOWED_ORIGINS: `${ORIGIN},http://localhost:4321`,
    ALLOWED_HOSTNAMES: 'gosbhs12.github.io,localhost',
    RERIFY_WEBHOOK_URL: 'https://rerify.example/hooks/subscribe',
    RERIFY_WEBHOOK_SECRET: 'hook-secret',
    ...over,
  };
  const deps: Deps = {
    fetch: async (url, init) => {
      calls.push({
        url: String(url),
        body: String(init?.body ?? ''),
        headers: (init?.headers ?? {}) as Record<string, string>,
      });
      if (String(url).includes('siteverify')) return new Response(JSON.stringify(verify));
      return new Response('{}');
    },
    waitUntil: (p) => void waits.push(p),
    now: () => new Date('2026-12-14T00:00:00Z'),
  };
  return { env, deps, subscribers, events, calls, waits };
}

const body = (over: Row = {}) =>
  JSON.stringify({
    email: 'Reader@Example.com',
    source: 'guide',
    slug: 'card-news-hook-titles',
    page: '/guides/card-news-hook-titles/',
    privacyConsent: true,
    marketingConsent: true,
    consentVersion: '2026-12-14',
    turnstileToken: 'tok',
    ...over,
  });

const post = (b: string, origin = ORIGIN) =>
  new Request('https://api.example/subscribe', {
    method: 'POST',
    body: b,
    headers: { Origin: origin, 'Content-Type': 'text/plain;charset=utf-8', 'CF-Connecting-IP': '1.2.3.4' },
  });

const json = async (r: Response) => (await r.json()) as Row;

test('happy path: verifies turnstile, stores, notifies rerify, returns ok with CORS', async () => {
  const s = setup();
  const res = await handle(post(body()), s.env, s.deps);
  assert.equal(res.status, 200);
  assert.deepEqual(await json(res), { ok: true });
  assert.equal(res.headers.get('Access-Control-Allow-Origin'), ORIGIN);

  const verify = s.calls.find((c) => c.url.includes('siteverify'))!;
  const params = new URLSearchParams(verify.body);
  assert.equal(params.get('secret'), 'secret');
  assert.equal(params.get('response'), 'tok');
  assert.equal(params.get('remoteip'), '1.2.3.4');

  assert.equal(s.subscribers.get('reader@example.com')?.marketing_consent, 1);
  assert.equal(s.events.length, 1);

  await Promise.all(s.waits);
  const hook = s.calls.find((c) => c.url.includes('rerify'))!;
  assert.equal(hook.headers.Authorization, 'Bearer hook-secret');
  assert.deepEqual(JSON.parse(hook.body), {
    event: 'subscriber.created',
    email: 'reader@example.com',
    source: 'guide',
    slug: 'card-news-hook-titles',
    marketingConsent: true,
    subscribedAt: '2026-12-14T00:00:00.000Z',
  });
});

test('returning subscriber is updated, rerify gets subscriber.returned', async () => {
  const s = setup();
  await handle(post(body()), s.env, s.deps);
  await handle(post(body({ marketingConsent: false })), s.env, s.deps);
  await Promise.all(s.waits);
  assert.equal(s.subscribers.size, 1);
  assert.equal(s.subscribers.get('reader@example.com')?.marketing_consent, 0);
  const hooks = s.calls.filter((c) => c.url.includes('rerify')).map((c) => JSON.parse(c.body).event);
  assert.deepEqual(hooks, ['subscriber.created', 'subscriber.returned']);
});

test('preflight OPTIONS from allowed origin', async () => {
  const s = setup();
  const res = await handle(
    new Request('https://api.example/subscribe', { method: 'OPTIONS', headers: { Origin: ORIGIN } }),
    s.env,
    s.deps,
  );
  assert.equal(res.status, 204);
  assert.equal(res.headers.get('Access-Control-Allow-Origin'), ORIGIN);
});

test('rejects unknown origin', async () => {
  const s = setup();
  const res = await handle(post(body(), 'https://evil.example'), s.env, s.deps);
  assert.equal(res.status, 403);
  assert.equal((await json(res)).error, 'origin_not_allowed');
});

test('rejects invalid email and missing consent before calling Turnstile', async () => {
  const s = setup();
  assert.equal((await json(await handle(post(body({ email: 'nope' })), s.env, s.deps))).error, 'invalid_email');
  assert.equal(
    (await json(await handle(post(body({ privacyConsent: false })), s.env, s.deps))).error,
    'consent_required',
  );
  assert.equal(s.calls.length, 0);
});

test('rejects failed or wrong-host Turnstile and stores nothing', async () => {
  const bad = setup({}, { success: false, 'error-codes': ['invalid-input-response'] });
  const r1 = await handle(post(body()), bad.env, bad.deps);
  assert.equal(r1.status, 403);
  assert.equal((await json(r1)).error, 'turnstile_failed');
  assert.equal(bad.subscribers.size, 0);

  const wrongHost = setup({}, { success: true, hostname: 'evil.example' });
  const r2 = await handle(post(body()), wrongHost.env, wrongHost.deps);
  assert.equal((await json(r2)).error, 'turnstile_failed');
  assert.equal(wrongHost.subscribers.size, 0);
});

test('malformed JSON and oversized bodies are rejected', async () => {
  const s = setup();
  assert.equal((await json(await handle(post('{not json'), s.env, s.deps))).error, 'bad_request');
  assert.equal((await handle(post('x'.repeat(5000)), s.env, s.deps)).status, 413);
});

test('rerify is optional: no webhook URL → still ok, no call', async () => {
  const s = setup({ RERIFY_WEBHOOK_URL: '' });
  const res = await handle(post(body()), s.env, s.deps);
  await Promise.all(s.waits);
  assert.equal((await json(res)).ok, true);
  assert.equal(s.calls.filter((c) => c.url.includes('rerify')).length, 0);
});
