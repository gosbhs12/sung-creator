/**
 * Every internal link, asset and PDF URL goes through these helpers so the site
 * works both at a domain root and under a GitHub Pages project path (/repo-name/).
 */

const ABSOLUTE = /^(?:[a-z][a-z0-9+.-]*:|\/\/)/i;

function defaultBase(): string {
  // import.meta.env exists inside Astro/Vite; plain Node (tests, scripts) falls back to '/'.
  const env = (import.meta as { env?: Record<string, string> }).env;
  return env?.BASE_URL ?? '/';
}

function normaliseBase(base: string): string {
  const trimmed = base.replace(/^\/+|\/+$/g, '');
  return trimmed ? `/${trimmed}/` : '/';
}

/** '/guides/' + base '/repo/' → '/repo/guides/'. Absolute URLs (https:, mailto:) pass through. */
export function withBase(path: string, base: string = defaultBase()): string {
  if (ABSOLUTE.test(path)) return path;
  const b = normaliseBase(base);
  const p = path.replace(/^\/+/, '');
  return b + p;
}

/** Full URL for canonical/OG/RSS: site 'https://x.dev' + base '/repo/' + '/guides/a/'. */
export function absoluteUrl(path: string, site: string, base: string = defaultBase()): string {
  return new URL(withBase(path, base), site.endsWith('/') ? site : `${site}/`).toString();
}
