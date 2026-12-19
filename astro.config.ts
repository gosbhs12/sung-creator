import { defineConfig, fontProviders } from 'astro/config';
import mdx from '@astrojs/mdx';
import sitemap from '@astrojs/sitemap';
import { unified } from '@astrojs/markdown-remark';
import { rehypeGuideSections } from './src/lib/rehype-guide-sections.ts';
import { rehypeGuideBlocks } from './src/lib/rehype-guide-blocks.ts';
import { THEME_FONTS, fontRolesToLoad } from './src/theme.config.ts';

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
  // Typefaces come from src/theme.config.ts. Fetched at build, self-hosted in dist.
  fonts: fontRolesToLoad().map((role) => ({
    provider: fontProviders.google(),
    name: THEME_FONTS[role].name,
    cssVariable: `--font-face-${role}` as const,
    weights: THEME_FONTS[role].weights,
    styles: ['normal'],
    subsets: ['latin'],
    fallbacks: [role === 'mono' ? 'monospace' : role === 'hand' ? 'cursive' : 'sans-serif'],
  })),
});
