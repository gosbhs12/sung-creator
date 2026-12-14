import { defineConfig, fontProviders } from 'astro/config';
import mdx from '@astrojs/mdx';
import sitemap from '@astrojs/sitemap';
import { unified } from '@astrojs/markdown-remark';
import { rehypeGuideSections } from './src/lib/rehype-guide-sections.ts';
import { rehypeGuideBlocks } from './src/lib/rehype-guide-blocks.ts';

/**
 * Deploy target is decided by env, so the same build works at a domain root
 * (Cloudflare Pages / custom domain) and under a GitHub Pages project path.
 *   PUBLIC_SITE_URL=https://gosbhs12.github.io  PUBLIC_BASE_PATH=/sung-creator/
 */
const site = process.env.PUBLIC_SITE_URL || 'http://localhost:4321';
const base = process.env.PUBLIC_BASE_PATH || '/';
const outDir = process.env.OUT_DIR || './dist';

export default defineConfig({
  site,
  base,
  output: 'static',
  outDir,
  trailingSlash: 'always',
  build: { format: 'directory' },
  integrations: [mdx(), sitemap({ filter: (page) => !page.includes('/404') && !page.includes('/styleguide') })],
  markdown: {
    syntaxHighlight: false,
    // remark/rehype pipeline (Astro 7 default is Sätteri); MDX inherits it.
    processor: unified({ rehypePlugins: [rehypeGuideBlocks, rehypeGuideSections] }),
  },
  // Type system v2 (DESIGN.md "Typography"): Bricolage Grotesque display, Geist text, Geist Mono for
  // prompts, Caveat for the one handwritten note per section. Fetched at build, self-hosted in dist.
  fonts: [
    {
      provider: fontProviders.google(),
      name: 'Bricolage Grotesque',
      cssVariable: '--font-bricolage',
      weights: [700, 800],
      styles: ['normal'],
      subsets: ['latin'],
      fallbacks: ['sans-serif'],
    },
    {
      provider: fontProviders.google(),
      name: 'Geist',
      cssVariable: '--font-geist',
      weights: [400, 500, 700],
      styles: ['normal'],
      subsets: ['latin'],
      fallbacks: ['sans-serif'],
    },
    {
      provider: fontProviders.google(),
      name: 'Geist Mono',
      cssVariable: '--font-geist-mono',
      weights: [400],
      styles: ['normal'],
      subsets: ['latin'],
      fallbacks: ['monospace'],
    },
    {
      provider: fontProviders.google(),
      name: 'Caveat',
      cssVariable: '--font-pen',
      weights: [500],
      styles: ['normal'],
      subsets: ['latin'],
      fallbacks: ['cursive'],
    },
  ],
});
