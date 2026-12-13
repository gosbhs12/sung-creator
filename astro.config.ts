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
  integrations: [mdx(), sitemap({ filter: (page) => !page.includes('/404') })],
  markdown: {
    syntaxHighlight: false,
    // remark/rehype pipeline (Astro 7 default is Sätteri); MDX inherits it.
    processor: unified({ rehypePlugins: [rehypeGuideBlocks, rehypeGuideSections] }),
  },
  fonts: [
    {
      provider: fontProviders.local(),
      name: 'Paperlogy',
      cssVariable: '--font-paperlogy',
      fallbacks: ['sans-serif'],
      options: {
        variants: [
          { src: ['./src/assets/fonts/Paperlogy-7Bold.woff2'], weight: 700, style: 'normal', display: 'swap' },
          { src: ['./src/assets/fonts/Paperlogy-9Black.woff2'], weight: 900, style: 'normal', display: 'swap' },
        ],
      },
    },
    {
      provider: fontProviders.fontsource(),
      name: 'Caveat',
      cssVariable: '--font-pen',
      weights: [500],
      subsets: ['latin'],
      fallbacks: ['cursive'],
    },
  ],
});
