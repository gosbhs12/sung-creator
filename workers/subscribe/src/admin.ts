/**
 * GET /admin                    who signed up (HTML table, newest first)
 * GET /admin/subscribers.csv    the same as CSV
 *
 * Protected with HTTP Basic auth: any user name, password = ADMIN_PASSWORD (Worker secret,
 * `npx wrangler@4 secret put ADMIN_PASSWORD`). Without the secret the page is off (503).
 */

// Minimal D1 surface (shared shape with handler.ts).
interface D1All {
  prepare(sql: string): { all<T>(): Promise<{ results: T[] }> };
}

export interface AdminEnv {
  DB: unknown;
  ADMIN_PASSWORD?: string;
}

type Row = {
  email: string;
  marketing_consent: number;
  created_at: string;
  updated_at: string;
  unsubscribed_at: string | null;
  first_source: string | null;
  first_slug: string | null;
  signups: number;
};

const SQL = `SELECT s.email, s.marketing_consent, s.created_at, s.updated_at, s.unsubscribed_at,
  (SELECT e.source FROM signup_events e WHERE e.email = s.email ORDER BY e.id LIMIT 1) AS first_source,
  (SELECT e.slug FROM signup_events e WHERE e.email = s.email ORDER BY e.id LIMIT 1) AS first_slug,
  (SELECT COUNT(*) FROM signup_events e WHERE e.email = s.email) AS signups
FROM subscribers s ORDER BY s.created_at DESC LIMIT 5000`;

const HEADERS = {
  'Cache-Control': 'no-store',
  'X-Robots-Tag': 'noindex, nofollow',
  'Referrer-Policy': 'no-referrer',
};

function same(a: string, b: string): boolean {
  let diff = a.length ^ b.length;
  for (let i = 0; i < Math.max(a.length, b.length); i++) diff |= (a.charCodeAt(i) || 0) ^ (b.charCodeAt(i) || 0);
  return diff === 0;
}

function authorized(req: Request, password: string): boolean {
  const m = /^Basic\s+(.+)$/i.exec(req.headers.get('Authorization') ?? '');
  if (!m) return false;
  let decoded = '';
  try {
    decoded = atob(m[1]);
  } catch {
    return false;
  }
  const pass = decoded.slice(decoded.indexOf(':') + 1);
  return same(pass, password);
}

const esc = (s: unknown) =>
  String(s ?? '').replace(
    /[&<>"']/g,
    (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!,
  );
const csvCell = (s: unknown) => {
  const v = String(s ?? '');
  // quote, and neutralise spreadsheet formulas
  return `"${(/^[=+\-@]/.test(v) ? `'${v}` : v).replace(/"/g, '""')}"`;
};
const day = (iso: string | null) => (iso ? iso.replace('T', ' ').slice(0, 16) + ' UTC' : '');

export async function handleAdmin(req: Request, env: AdminEnv): Promise<Response> {
  if (!env.ADMIN_PASSWORD)
    return new Response('Admin page is off: set the ADMIN_PASSWORD secret.', { status: 503, headers: HEADERS });
  if (!authorized(req, env.ADMIN_PASSWORD))
    return new Response('Sign in to see subscribers.', {
      status: 401,
      headers: { ...HEADERS, 'WWW-Authenticate': 'Basic realm="Subscribers", charset="UTF-8"' },
    });

  const { results } = await (env.DB as D1All).prepare(SQL).all<Row>();
  const path = new URL(req.url).pathname;

  if (path === '/admin/subscribers.csv') {
    const head = [
      'email',
      'signed_up',
      'last_seen',
      'marketing_consent',
      'unsubscribed_at',
      'first_source',
      'first_guide',
      'signups',
    ];
    const lines = results.map((r) =>
      [
        r.email,
        r.created_at,
        r.updated_at,
        r.marketing_consent ? 'yes' : 'no',
        r.unsubscribed_at ?? '',
        r.first_source ?? '',
        r.first_slug ?? '',
        r.signups,
      ]
        .map(csvCell)
        .join(','),
    );
    return new Response([head.join(','), ...lines].join('\n') + '\n', {
      headers: {
        ...HEADERS,
        'Content-Type': 'text/csv; charset=utf-8',
        'Content-Disposition': 'attachment; filename="subscribers.csv"',
      },
    });
  }

  if (path !== '/admin' && path !== '/admin/') return new Response('Not found', { status: 404, headers: HEADERS });

  const active = results.filter((r) => !r.unsubscribed_at).length;
  const rows = results
    .map(
      (r) => `<tr${r.unsubscribed_at ? ' class="off"' : ''}>
  <td>${esc(r.email)}</td><td>${esc(day(r.created_at))}</td><td>${esc(r.first_slug || r.first_source || '')}</td>
  <td>${r.marketing_consent ? 'yes' : 'no'}</td><td>${esc(r.signups)}</td><td>${esc(day(r.unsubscribed_at))}</td></tr>`,
    )
    .join('\n');
  const html = `<!doctype html><html lang="en"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1"><meta name="robots" content="noindex">
<title>Subscribers</title>
<style>
body{font:15px/1.5 -apple-system,system-ui,sans-serif;margin:32px;color:#2e1c10;background:#fcf7ec}
h1{font-size:22px;margin:0 0 4px}p{margin:0 0 18px;color:#6e6357}a{color:#b40023}
table{border-collapse:collapse;width:100%;background:#fff;border:1px solid #e7ddc8}
th,td{text-align:left;padding:9px 12px;border-bottom:1px solid #e7ddc8;white-space:nowrap}
th{background:#f5ecd5;font-size:13px}tr.off td{color:#a39787;text-decoration:line-through}
td:first-child{white-space:normal;word-break:break-all}
</style></head><body>
<h1>Subscribers</h1>
<p>${active} active of ${results.length} total. Newest first. <a href="/admin/subscribers.csv">Download CSV</a></p>
<table><thead><tr><th>Email</th><th>Signed up</th><th>First guide</th><th>Marketing</th><th>Signups</th><th>Unsubscribed</th></tr></thead>
<tbody>
${rows || '<tr><td colspan="6">No signups yet.</td></tr>'}
</tbody></table></body></html>`;
  return new Response(html, {
    headers: {
      ...HEADERS,
      'Content-Type': 'text/html; charset=utf-8',
      'Content-Security-Policy': "default-src 'none'; style-src 'unsafe-inline'",
    },
  });
}
