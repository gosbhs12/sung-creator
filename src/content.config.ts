import { defineCollection } from 'astro:content';
import { glob } from 'astro/loaders';
import { guideFields } from './content/schema.ts';

const guides = defineCollection({
  // id = file name without extension: 2026-12-15-my-slug
  loader: glob({
    base: './src/content/guides',
    pattern: '*.{md,mdx}',
    generateId: ({ entry }) => entry.replace(/\.mdx?$/, ''),
  }),
  schema: ({ image }) => guideFields.extend({ cover: image().optional() }),
});

export const collections = { guides };
