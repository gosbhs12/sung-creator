/**
 * POST /           email signup for the static site (returns a download token for PDFs)
 * GET  /pdf/<slug> subscriber-only PDF download (see download.ts)
 * GET  /admin      who signed up, password-protected (see admin.ts)
 *
 * POST /:
 *   1. CORS: only ALLOWED_ORIGINS
 *   2. validate email + required consent
 *   3. verify Cloudflare Turnstile token server-side (siteverify) incl. hostname
 *   4. upsert into D1 (subscribers) + append signup_events
 *   5. notify rerify (RERIFY_WEBHOOK_URL) in the background so it can send mail
 * Request/response contract: docs/email-capture.md
 */
import { isValidEmail } from '../../../src/lib/subscribe-core.ts';
import { handlePdf, issueDownloadToken, type DownloadEnv } from './download.ts';
import { handleAdmin } from './admin.ts';

// Minimal D1 surface so this file needs no @cloudflare/workers-types.
interface D1Statement {
  bind(...values: unknown[]): D1Statement;
  first<T = Record<string, unknown>>(): Promise<T | null>;
  run(): Promise<unknown>;
}
interface D1Like {
  prepare(sql: string): D1Statement;
}

export interface Env extends DownloadEnv {
  DB: D1Like;
  TURNSTILE_SECRET: string;
  /** comma-separated, e.g. https://gosbhs12.github.io,http://localhost:4321 */
  ALLOWED_ORIGINS: string;
  /** comma-separated hostnames Turnstile must report, e.g. gosbhs12.github.io,localhost */
  ALLOWED_HOSTNAMES: string;
  RERIFY_WEBHOOK_URL?: string;
  RERIFY_WEBHOOK_SECRET?: string;
  /** Basic-auth password for GET /admin (Worker secret). */
  ADMIN_PASSWORD?: string;
}

export interface Deps {
  fetch: (url: string, init?: RequestInit) => Promise<Response>;
  waitUntil: (p: Promise<unknown>) => void;
  now: () => Date;
}

const SITEVERIFY = 'https://challenges.cloudflare.com/turnstile/v0/siteverify';
const MAX_BODY = 4096;

const list = (s: string | undefined) =>
  (s ?? '')
    .split(',')
    .map((x) => x.trim())
    .filter(Boolean);

function corsHeaders(origin: string | null, env: Env): Record<string, string> {
  if (!origin || !list(env.ALLOWED_ORIGINS).includes(origin)) return {};
  return {
    'Access-Control-Allow-Origin': origin,
    'Access-Control-Allow-Methods': 'POST, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type',
    'Access-Control-Max-Age': '86400',
    Vary: 'Origin',
  };
}

function reply(status: number, body: Record<string, unknown>, cors: Record<string, string>): Response {
  return new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json', ...cors } });
}

type Body = {
  email?: unknown;
  source?: unknown;
  slug?: unknown;
  page?: unknown;
  privacyConsent?: unknown;
  marketingConsent?: unknown;
  consentVersion?: unknown;
  turnstileToken?: unknown;
};

const str = (v: unknown, max = 200) => (typeof v === 'string' ? v.slice(0, max) : '');

export async function handle(req: Request, env: Env, deps: Deps): Promise<Response> {
  const origin = req.headers.get('Origin');
  const cors = corsHeaders(origin, env);

  if (req.method === 'GET' || req.method === 'HEAD') {
    const url = new URL(req.url);
    if (url.pathname.startsWith('/pdf/')) return handlePdf(url, env, deps.now());
    if (url.pathname === '/admin' || url.pathname.startsWith('/admin/')) return handleAdmin(req, env);
    return new Response('Not found', { status: 404 });
  }
  if (req.method === 'OPTIONS')
    return new Response(null, { status: Object.keys(cors).length ? 204 : 403, headers: cors });
  if (req.method !== 'POST') return reply(405, { ok: false, error: 'method_not_allowed' }, cors);
  if (!Object.keys(cors).length) return reply(403, { ok: false, error: 'origin_not_allowed' }, cors);

  const raw = await req.text();
  if (raw.length > MAX_BODY) return reply(413, { ok: false, error: 'too_large' }, cors);
  let b: Body;
  try {
    b = JSON.parse(raw) as Body;
  } catch {
    return reply(400, { ok: false, error: 'bad_request' }, cors);
  }

  const email = str(b.email, 254).trim().toLowerCase();
  if (!isValidEmail(email)) return reply(400, { ok: false, error: 'invalid_email' }, cors);
  if (b.privacyConsent !== true) return reply(400, { ok: false, error: 'consent_required' }, cors);
  const token = str(b.turnstileToken, 2048);
  if (!token) return reply(403, { ok: false, error: 'turnstile_failed' }, cors);

  // Turnstile: mandatory server-side check (token is single-use, 5 min TTL).
  const form = new URLSearchParams({ secret: env.TURNSTILE_SECRET, response: token });
  const ip = req.headers.get('CF-Connecting-IP');
  if (ip) form.set('remoteip', ip);
  let verdict: { success?: boolean; hostname?: string };
  try {
    const vr = await deps.fetch(SITEVERIFY, {
      method: 'POST',
      body: form.toString(),
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    });
    verdict = (await vr.json()) as typeof verdict;
  } catch {
    return reply(502, { ok: false, error: 'turnstile_unavailable' }, cors);
  }
  if (!verdict.success || !list(env.ALLOWED_HOSTNAMES).includes(verdict.hostname ?? '')) {
    return reply(403, { ok: false, error: 'turnstile_failed' }, cors);
  }

  const now = deps.now().toISOString();
  const marketing = b.marketingConsent === true ? 1 : 0;
  const consentVersion = str(b.consentVersion, 40);
  const source = str(b.source, 40);
  const slug = str(b.slug, 120);

  const existing = await env.DB.prepare('SELECT email FROM subscribers WHERE email = ?').bind(email).first();
  await env.DB.prepare(
    `INSERT INTO subscribers (email, marketing_consent, consent_version, created_at, updated_at)
     VALUES (?1, ?2, ?3, ?4, ?4)
     ON CONFLICT(email) DO UPDATE SET marketing_consent = ?2, consent_version = ?3, updated_at = ?4`,
  )
    .bind(email, marketing, consentVersion, now)
    .run();
  await env.DB.prepare(
    `INSERT INTO signup_events (email, source, slug, page, privacy_consent, marketing_consent, consent_version, created_at)
     VALUES (?, ?, ?, ?, 1, ?, ?, ?)`,
  )
    .bind(email, source, slug, str(b.page, 300), marketing, consentVersion, now)
    .run();

  if (env.RERIFY_WEBHOOK_URL) {
    const hook = deps
      .fetch(env.RERIFY_WEBHOOK_URL, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(env.RERIFY_WEBHOOK_SECRET ? { Authorization: `Bearer ${env.RERIFY_WEBHOOK_SECRET}` } : {}),
        },
        body: JSON.stringify({
          event: existing ? 'subscriber.returned' : 'subscriber.created',
          email,
          source,
          slug,
          marketingConsent: marketing === 1,
          subscribedAt: now,
        }),
      })
      .catch((err) => console.error('rerify webhook failed', err));
    deps.waitUntil(hook);
  }

  // signed, email-free token the site uses to build PDF links (GET /pdf/<slug>?t=…)
  const downloadToken = env.DOWNLOAD_SECRET
    ? await issueDownloadToken(env.DOWNLOAD_SECRET, email, deps.now())
    : undefined;
  return reply(200, { ok: true, ...(downloadToken && { downloadToken }) }, cors);
}
