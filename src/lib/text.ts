/** Content entry id '2026-12-15-my-slug' (or file name) → 'my-slug'. */
export function guideSlug(id: string): string {
  return id.replace(/\.mdx?$/, '').replace(/^\d{4}-\d{2}-\d{2}-/, '');
}

/** Rough reading time for English text: ~220 words per minute. */
export function readingMinutes(text: string): number {
  const words = text.split(/\s+/).filter(Boolean).length;
  return Math.max(1, Math.round(words / 220));
}
