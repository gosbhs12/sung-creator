import { getCollection, type CollectionEntry } from 'astro:content';
import { isPublished, buildNow } from './publish';
import { guideSlug, readingMinutes } from './text';
import { withBase } from './paths';
import { outlineFromBody } from './guide-structure';
import { TOOLS, TOPICS, type ToolKey, type TopicKey } from '../content/schema';

export type Guide = CollectionEntry<'guides'> & {
  slug: string;
  url: string;
  minutes: number;
  sectionCount: number;
  stepCount: number;
};

function enrich(entry: CollectionEntry<'guides'>): Guide {
  const slug = guideSlug(entry.id);
  const body = entry.body ?? '';
  return {
    ...entry,
    slug,
    url: withBase(`/guides/${slug}/`),
    minutes: readingMinutes(body),
    sectionCount: (body.match(/^## /gm) ?? []).length,
    stepCount: outlineFromBody(body).steps.length,
  };
}

/** Public guides only (publishDate ≤ today KST, not draft), newest first. */
export async function getPublishedGuides(now: Date = buildNow()): Promise<Guide[]> {
  const all = await getCollection('guides', ({ data }) => isPublished(data, now));
  return all
    .map(enrich)
    .sort((a, b) => b.data.publishDate.valueOf() - a.data.publishDate.valueOf() || a.slug.localeCompare(b.slug));
}

export function toolLabel(k: ToolKey): string {
  return TOOLS[k];
}
export function topicLabel(k: TopicKey): string {
  return TOPICS[k];
}

/** Facet counts in the fixed order of the taxonomy, zero-count facets dropped. */
export function facetCounts(guides: Guide[]) {
  const count = <K extends string>(keys: K[], pick: (g: Guide) => K[]) =>
    keys.map((k) => ({ key: k, count: guides.filter((g) => pick(g).includes(k)).length })).filter((f) => f.count > 0);
  return {
    tools: count(Object.keys(TOOLS) as ToolKey[], (g) => g.data.tools).map((f) => ({ ...f, label: TOOLS[f.key] })),
    topics: count(Object.keys(TOPICS) as TopicKey[], (g) => g.data.topics).map((f) => ({ ...f, label: TOPICS[f.key] })),
  };
}

export function formatDate(d: Date): string {
  return d.toISOString().slice(0, 10);
}

/** 'Dec 12, 2026' (UTC calendar date, matching the frontmatter). */
export function displayDate(d: Date): string {
  return new Intl.DateTimeFormat('en-US', { year: 'numeric', month: 'short', day: 'numeric', timeZone: 'UTC' }).format(
    d,
  );
}
