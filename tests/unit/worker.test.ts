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
        async all() {
          // admin listing: subscribers newest first, with event-derived columns
          const results = [...subscribers.values()]
            .map((r) => ({
              ...r,
              unsubscribed_at: null,
              first_source: 'guide',
              first_slug: 'card-news-hook-titles',
              signups: events.filter((e) => (e.args as unknown[])[0] === r.email).length,
            }))
            .reverse();
          return { results };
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

/* ---------- subscriber-only PDF downloads ---------- */
import { issueDownloadToken, verifyDownloadToken, type KVLike } from '../../workers/subscribe/src/download.ts';

const NOW = new Date('2026-12-14T00:00:00Z');

function fakeKv(files: Record<string, string>): KVLike {
  return {
    async get(key: string, type: 'text' | 'arrayBuffer') {
      if (!(key in files)) return null;
      return type === 'text' ? files[key] : (new TextEncoder().encode(files[key]).buffer as ArrayBuffer);
    },
  } as KVLike;
}

const manifest = JSON.stringify({
  'find-skills': { title: 'Let Claude find skills for you', publishDate: '2026-12-14' },
  'later-guide': { title: 'Later', publishDate: '2026-12-20' },
});

function pdfEnv(over: Partial<Env> = {}) {
  return setup({
    DOWNLOAD_SECRET: 'download-secret',
    SITE_URL: 'https://gosbhs12.github.io/sung-creator',
    PDFS: fakeKv({ 'index.json': manifest, 'find-skills.pdf': '%PDF-1.7 fake', 'later-guide.pdf': '%PDF later' }),
    ...over,
  });
}

const getPdf = (path: string) => new Request(`https://api.example${path}`, { method: 'GET' });

test('signup returns a signed download token that does not contain the email', async () => {
  const { env, deps } = pdfEnv();
  const res = await handle(post(body()), env, deps);
  const data = await json(res);
  assert.equal(data.ok, true);
  const token = String(data.downloadToken);
  assert.match(token, /^[0-9a-f]{16}\.\d+\.[\w-]{43}$/);
  assert.ok(!token.includes('example'));
  assert.equal(await verifyDownloadToken('download-secret', token, NOW), true);
});

test('no DOWNLOAD_SECRET: signup still works, no token', async () => {
  const { env, deps } = setup();
  const data = await json(await handle(post(body()), env, deps));
  assert.equal(data.ok, true);
  assert.equal(data.downloadToken, undefined);
});

test('tokens: wrong secret, tampered, expired and malformed are rejected', async () => {
  const t = await issueDownloadToken('download-secret', 'a@b.co', NOW);
  assert.equal(await verifyDownloadToken('other-secret', t, NOW), false);
  const [sub, exp, sig] = t.split('.');
  assert.equal(await verifyDownloadToken('download-secret', `${sub}.${Number(exp) + 1}.${sig}`, NOW), false);
  assert.equal(await verifyDownloadToken('download-secret', t, new Date('2028-06-01T00:00:00Z')), false);
  assert.equal(await verifyDownloadToken('download-secret', 'nope', NOW), false);
});

test('GET /pdf/<slug> with a valid token streams the PDF with a readable filename', async () => {
  const { env, deps } = pdfEnv();
  const t = await issueDownloadToken('download-secret', 'a@b.co', NOW);
  const res = await handle(getPdf(`/pdf/find-skills?t=${t}&dl=1`), env, deps);
  assert.equal(res.status, 200);
  assert.equal(res.headers.get('Content-Type'), 'application/pdf');
  assert.match(
    res.headers.get('Content-Disposition') ?? '',
    /^attachment; filename="Sung_Let-Claude-find-skills-for-you\.pdf"/,
  );
  assert.equal(await res.text(), '%PDF-1.7 fake');
  const inline = await handle(getPdf(`/pdf/find-skills?t=${t}`), env, deps);
  assert.match(inline.headers.get('Content-Disposition') ?? '', /^inline;/);
});

test('GET /pdf without a valid token redirects to the guide gate', async () => {
  const { env, deps } = pdfEnv();
  for (const q of ['', '?t=bad']) {
    const res = await handle(getPdf(`/pdf/find-skills${q}`), env, deps);
    assert.equal(res.status, 302);
    assert.equal(res.headers.get('Location'), 'https://gosbhs12.github.io/sung-creator/guides/find-skills/#gate');
  }
});

test('GET /pdf without a valid token returns to the form on the site the link came from', async () => {
  const { env, deps } = pdfEnv({ SITES: 'gamdo=https://gamdo.my/guides/{slug}#gate, bad=javascript:alert(1)' });
  const loc = async (q: string) => (await handle(getPdf(`/pdf/find-skills${q}`), env, deps)).headers.get('Location');
  assert.equal(await loc('?s=gamdo&t=bad'), 'https://gamdo.my/guides/find-skills#gate');
  // unknown or unsafe site keys fall back to the main site
  assert.equal(await loc('?s=other'), 'https://gosbhs12.github.io/sung-creator/guides/find-skills/#gate');
  assert.equal(await loc('?s=bad'), 'https://gosbhs12.github.io/sung-creator/guides/find-skills/#gate');
});

test('GET /pdf with ?s=gamdo serves the gamdo design and name, falling back to the shared file', async () => {
  const sites = 'gamdo=https://gamdo.my/guides/{slug}#gate';
  const t = await issueDownloadToken('download-secret', 'a@b.co', NOW);
  const withOwn = pdfEnv({
    SITES: sites,
    PDFS: fakeKv({ 'index.json': manifest, 'find-skills.pdf': '%PDF sung', 'gamdo/find-skills.pdf': '%PDF gamdo' }),
  });
  const res = await handle(getPdf(`/pdf/find-skills?t=${t}&s=gamdo&dl=1`), withOwn.env, withOwn.deps);
  assert.equal(await res.text(), '%PDF gamdo');
  assert.match(res.headers.get('Content-Disposition') ?? '', /filename="Gamdo_Let-Claude-find-skills-for-you\.pdf"/);
  const sung = await handle(getPdf(`/pdf/find-skills?t=${t}`), withOwn.env, withOwn.deps);
  assert.equal(await sung.text(), '%PDF sung');
  // no gamdo file uploaded yet: the shared one
  const shared = pdfEnv({ SITES: sites });
  assert.equal(
    await (await handle(getPdf(`/pdf/find-skills?t=${t}&s=gamdo`), shared.env, shared.deps)).text(),
    '%PDF-1.7 fake',
  );
  // unknown site keys never reach other KV keys
  const odd = await handle(getPdf(`/pdf/find-skills?t=${t}&s=../index`), withOwn.env, withOwn.deps);
  assert.equal(await odd.text(), '%PDF sung');
});

test('GET /pdf with ?s=gamdo also finds guides listed only in gamdo/index.json', async () => {
  const t = await issueDownloadToken('download-secret', 'a@b.co', NOW);
  const { env, deps } = pdfEnv({
    SITES: 'gamdo=https://gamdo.my/guides/{slug}#gate',
    PDFS: fakeKv({
      'index.json': manifest,
      'gamdo/index.json': JSON.stringify({ 'gamdo-only': { title: 'Only on Gamdo', publishDate: '2026-12-14' } }),
      'gamdo/gamdo-only.pdf': '%PDF gamdo only',
    }),
  });
  const res = await handle(getPdf(`/pdf/gamdo-only?t=${t}&s=gamdo`), env, deps);
  assert.equal(await res.text(), '%PDF gamdo only');
  // the Sung site does not see it
  assert.equal((await handle(getPdf(`/pdf/gamdo-only?t=${t}`), env, deps)).status, 404);
});

test('GET /pdf hides scheduled and unknown guides, rejects bad slugs, 503 when not configured', async () => {
  const { env, deps } = pdfEnv();
  const t = await issueDownloadToken('download-secret', 'a@b.co', NOW);
  assert.equal((await handle(getPdf(`/pdf/later-guide?t=${t}`), env, deps)).status, 404);
  assert.equal((await handle(getPdf(`/pdf/no-such-guide?t=${t}`), env, deps)).status, 404);
  assert.equal((await handle(getPdf(`/pdf/..%2Fsecret?t=${t}`), env, deps)).status, 404);
  const bare = setup();
  assert.equal((await handle(getPdf(`/pdf/find-skills?t=${t}`), bare.env, bare.deps)).status, 503);
});

/* ---------- admin page ---------- */
const adminGet = (path: string, password?: string) =>
  new Request(`https://api.example${path}`, {
    method: 'GET',
    headers: password ? { Authorization: `Basic ${btoa(`admin:${password}`)}` } : {},
  });

test('admin page is off without ADMIN_PASSWORD and asks for a login without credentials', async () => {
  const off = setup();
  assert.equal((await handle(adminGet('/admin'), off.env, off.deps)).status, 503);
  const { env, deps } = setup({ ADMIN_PASSWORD: 'right-pass' });
  const res = await handle(adminGet('/admin'), env, deps);
  assert.equal(res.status, 401);
  assert.match(res.headers.get('WWW-Authenticate') ?? '', /^Basic/);
  assert.equal((await handle(adminGet('/admin', 'wrong-pass'), env, deps)).status, 401);
});

test('admin page lists signups (escaped) and exports CSV with the right password', async () => {
  const { env, deps } = setup({ ADMIN_PASSWORD: 'right-pass' });
  await handle(post(body()), env, deps);
  await handle(post(body({ email: 'x<script>@example.com' })), env, deps); // invalid, not stored
  await handle(post(body({ email: 'second@example.com', marketingConsent: false })), env, deps);
  const page = await handle(adminGet('/admin', 'right-pass'), env, deps);
  assert.equal(page.status, 200);
  assert.equal(page.headers.get('Cache-Control'), 'no-store');
  const html = await page.text();
  assert.match(html, /reader@example\.com/);
  assert.match(html, /second@example\.com/);
  assert.match(html, /2 active of 2 total/);
  assert.ok(!html.includes('<script>'));
  const csv = await (await handle(adminGet('/admin/subscribers.csv', 'right-pass'), env, deps)).text();
  assert.match(csv.split('\n')[0], /^email,signed_up/);
  assert.match(csv, /"reader@example\.com"/);
});
