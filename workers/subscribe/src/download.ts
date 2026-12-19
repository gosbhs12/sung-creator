/**
 * Subscriber-only PDF downloads.
 *
 * A successful signup returns a download token: `<subject>.<expires>.<signature>`, where subject is
 * the first 16 hex chars of sha256(email) (the email itself never appears in a URL), expires is a
 * Unix time and signature is HMAC-SHA256(DOWNLOAD_SECRET). The site keeps it in localStorage and
 * builds links like GET /pdf/<slug>?t=<token>[&dl=1].
 *
 * GET /pdf/<slug> checks the token, checks the guide is public (manifest `index.json` with
 * { slug: { title, publishDate } }, uploaded by `pnpm pdf --upload`), then sends <slug>.pdf from the
 * private Workers KV namespace. A missing or bad token redirects to the guide's email gate.
 *
 * Why KV and not R2: KV is on the Workers free plan with hard limits and needs no payment method
 * (1 GB, 100k reads/day, values up to 25 MiB; a download is 2 reads).
 */
import { pdfDownloadName } from '../../../src/lib/pdf.ts';
import { todayKST } from '../../../src/lib/publish.ts';

const enc = new TextEncoder();
const TOKEN_DAYS = 400;
const SLUG_RE = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

// Minimal Workers KV surface so this file needs no @cloudflare/workers-types.
export interface KVLike {
  get(key: string, type: 'text'): Promise<string | null>;
  get(key: string, type: 'arrayBuffer'): Promise<ArrayBuffer | null>;
}

type Manifest = Record<string, { title: string; publishDate: string }>;

function b64url(bytes: ArrayBuffer): string {
  let s = '';
  for (const b of new Uint8Array(bytes)) s += String.fromCharCode(b);
  return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

async function hmac(secret: string, data: string): Promise<string> {
  const key = await crypto.subtle.importKey('raw', enc.encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, [
    'sign',
  ]);
  return b64url(await crypto.subtle.sign('HMAC', key, enc.encode(data)));
}

async function subjectOf(email: string): Promise<string> {
  const digest = new Uint8Array(await crypto.subtle.digest('SHA-256', enc.encode(email)));
  return [...digest.slice(0, 8)].map((b) => b.toString(16).padStart(2, '0')).join('');
}

/** Constant-time string comparison. */
function same(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

export async function issueDownloadToken(secret: string, email: string, now: Date): Promise<string> {
  const payload = `${await subjectOf(email)}.${Math.floor(now.getTime() / 1000) + TOKEN_DAYS * 86400}`;
  return `${payload}.${await hmac(secret, payload)}`;
}

export async function verifyDownloadToken(secret: string, token: string, now: Date): Promise<boolean> {
  const m = /^([0-9a-f]{16})\.(\d{9,12})\.([\w-]{43})$/.exec(token);
  if (!m) return false;
  if (Number(m[2]) * 1000 < now.getTime()) return false;
  return same(await hmac(secret, `${m[1]}.${m[2]}`), m[3]);
}

export interface DownloadEnv {
  PDFS?: KVLike;
  DOWNLOAD_SECRET?: string;
  /** Public site root for redirects, e.g. https://gosbhs12.github.io/sung-creator */
  SITE_URL?: string;
  /**
   * Other sites that link to the same PDFs, as `key=url-template` pairs separated by commas, e.g.
   * `gamdo=https://gamdo.my/guides/{slug}#gate`. A link with `?s=<key>` sends a visitor without a valid
   * pass back to that site's form instead of SITE_URL. Unknown keys fall back to SITE_URL.
   */
  SITES?: string;
}

/** Site keys configured in SITES (e.g. ['gamdo']). */
export function siteKeys(env: DownloadEnv): string[] {
  return (env.SITES ?? '')
    .split(',')
    .map((pair) => pair.slice(0, pair.indexOf('=')).trim())
    .filter((k) => /^[a-z0-9-]+$/.test(k));
}

/** Where to send a visitor without a valid pass: the form on the site the link came from. */
export function gateUrl(env: DownloadEnv, siteKey: string | null, slug: string): string | null {
  for (const pair of (env.SITES ?? '').split(',')) {
    const i = pair.indexOf('=');
    if (i > 0 && siteKey && pair.slice(0, i).trim() === siteKey) {
      const tpl = pair.slice(i + 1).trim();
      if (/^https?:\/\//.test(tpl)) return tpl.replace('{slug}', slug);
    }
  }
  const site = (env.SITE_URL ?? '').replace(/\/$/, '');
  return site ? `${site}/guides/${slug}/#gate` : null;
}

const text = (status: number, body: string) =>
  new Response(body, { status, headers: { 'Content-Type': 'text/plain; charset=utf-8', 'Cache-Control': 'no-store' } });

export async function handlePdf(url: URL, env: DownloadEnv, now: Date): Promise<Response> {
  const slug = decodeURIComponent(url.pathname.replace(/^\/pdf\//, '').replace(/\.pdf$/, ''));
  if (!SLUG_RE.test(slug)) return text(404, 'Not found');
  if (!env.PDFS || !env.DOWNLOAD_SECRET) return text(503, 'PDF downloads are not set up yet.');

  const token = url.searchParams.get('t') ?? '';
  if (!(await verifyDownloadToken(env.DOWNLOAD_SECRET, token, now))) {
    const back = gateUrl(env, url.searchParams.get('s'), slug);
    if (back) return Response.redirect(back, 302);
    return text(403, 'This download is for subscribers. Enter your email on the guide page to get the link.');
  }

  // A known site (?s=gamdo) keeps its own list at <site>/index.json for guides only it publishes;
  // it is read on top of the shared index.json, so neither site's upload can drop the other's guides.
  const site = url.searchParams.get('s') ?? '';
  const own = siteKeys(env).includes(site);
  const readManifest = async (key: string): Promise<Manifest> => {
    const t = await env.PDFS!.get(key, 'text');
    return t ? (JSON.parse(t) as Manifest) : {};
  };
  const manifest = { ...(await readManifest('index.json')), ...(own ? await readManifest(`${site}/index.json`) : {}) };
  const entry = manifest[slug];
  // unknown guide, or a scheduled guide before its publish date (KST)
  if (!entry || entry.publishDate > todayKST(now)) return text(404, 'Not found');

  // …and its own design from `<site>/<slug>.pdf` when one is uploaded, otherwise the shared `<slug>.pdf`.
  const pdf =
    (own ? await env.PDFS.get(`${site}/${slug}.pdf`, 'arrayBuffer') : null) ??
    (await env.PDFS.get(`${slug}.pdf`, 'arrayBuffer'));
  if (!pdf) return text(404, 'Not found');

  const prefix = own ? site.charAt(0).toUpperCase() + site.slice(1) : undefined;
  const name = pdfDownloadName(entry.title, slug, prefix);
  const ascii = name.replace(/[^\x20-\x7e]/g, '_').replace(/"/g, '');
  const disposition = url.searchParams.get('dl') === '1' ? 'attachment' : 'inline';
  return new Response(pdf, {
    headers: {
      'Content-Type': 'application/pdf',
      'Content-Length': String(pdf.byteLength),
      'Content-Disposition': `${disposition}; filename="${ascii}"; filename*=UTF-8''${encodeURIComponent(name)}`,
      'Cache-Control': 'private, max-age=3600',
      'X-Robots-Tag': 'noindex',
      'Referrer-Policy': 'no-referrer',
    },
  });
}
