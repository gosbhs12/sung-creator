/** Content entry id '2026-12-15-my-slug' (or file name) → 'my-slug'. */
export function guideSlug(id: string): string {
  return id.replace(/\.mdx?$/, '').replace(/^\d{4}-\d{2}-\d{2}-/, '');
}

/** Rough reading time for Korean text: ~500 non-space characters per minute. */
export function readingMinutes(text: string): number {
  const chars = text.replace(/\s+/g, '').length;
  return Math.max(1, Math.round(chars / 500));
}
