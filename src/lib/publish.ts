/**
 * Publication rules. A guide is public from 00:00 KST on its publishDate.
 * CI runs in UTC, so never use the machine's local time zone here.
 */

const KST_OFFSET_MS = 9 * 60 * 60 * 1000;

/** Today's calendar date in Korea as YYYY-MM-DD. */
export function todayKST(now: Date = new Date()): string {
  return new Date(now.getTime() + KST_OFFSET_MS).toISOString().slice(0, 10);
}

/** publishDate comes from frontmatter `YYYY-MM-DD`, which zod coerces to UTC midnight. */
export function isPublished(g: { publishDate: Date; draft?: boolean }, now: Date = new Date()): boolean {
  if (g.draft && !includeDrafts()) return false;
  return g.publishDate.toISOString().slice(0, 10) <= todayKST(now);
}

/**
 * Test and preview builds only: INCLUDE_DRAFTS=1 treats drafts like any other guide (the e2e suite
 * needs several guides to exercise filters and the gate). Never set it for a real deploy.
 */
export function includeDrafts(): boolean {
  return typeof process !== 'undefined' && process.env.INCLUDE_DRAFTS === '1';
}

/** Optional override for previews/tests: PUBLISH_NOW=2026-12-20T00:00:00Z */
export function buildNow(): Date {
  const override = typeof process !== 'undefined' ? process.env.PUBLISH_NOW : undefined;
  return override ? new Date(override) : new Date();
}
