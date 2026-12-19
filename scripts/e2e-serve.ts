/**
 * Builds the site twice (domain root and GitHub Pages sub-path), then serves both.
 * Used by playwright.config.ts. Builds run one after another because they share Astro's cache.
 */
import { execSync } from 'node:child_process';
import { serve } from './serve-static.ts';

const common = {
  ...process.env,
  PUBLISH_NOW: '2026-12-14T03:00:00Z',
  // the suite exercises filters and the gate on a fixed set of guides, drafts included
  INCLUDE_DRAFTS: '1',
  PUBLIC_SUBSCRIBE_ENDPOINT: 'https://subscribe.test/',
  PUBLIC_TURNSTILE_SITE_KEY: '',
};
const targets = [
  { dir: '.e2e/root', base: '/', port: 4401 },
  { dir: '.e2e/sub', base: '/sung-creator/', port: 4402 },
];
for (const t of targets) {
  execSync('pnpm build', {
    stdio: 'inherit',
    env: { ...common, OUT_DIR: t.dir, PUBLIC_BASE_PATH: t.base, PUBLIC_SITE_URL: `http://localhost:${t.port}` },
  });
}
for (const t of targets) serve(t.dir, t.port, t.base);
