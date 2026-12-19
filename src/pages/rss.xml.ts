import rss from '@astrojs/rss';
import type { APIContext } from 'astro';
import { getPublishedGuides } from '../lib/guides';
import { absoluteUrl } from '../lib/paths';
import { SITE } from '../site.config';

export async function GET(context: APIContext) {
  const site = context.site!.toString();
  const guides = await getPublishedGuides();
  return rss({
    title: SITE.name,
    description: SITE.description,
    site: absoluteUrl('/', site),
    customData: '<language>ko</language>',
    items: guides.map((g) => ({
      title: g.data.title,
      description: g.data.summary,
      pubDate: g.data.publishDate,
      link: absoluteUrl(`/guides/${g.slug}/`, site),
      categories: [...g.data.tools, ...g.data.topics],
    })),
  });
}
