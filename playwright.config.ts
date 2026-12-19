import { defineConfig, devices } from '@playwright/test';

/**
 * Same site built twice — at the domain root and under a GitHub Pages project path —
 * by scripts/e2e-serve.ts. PUBLISH_NOW pins "today" (2026-12-14 KST) so the set of
 * public guides is deterministic; the subscribe endpoint is a fake host that tests
 * intercept with page.route(). Visual snapshots run only with VISUAL=1 (fonts differ per OS).
 */
const visual = process.env.VISUAL === '1';

export default defineConfig({
  testDir: 'tests/e2e',
  fullyParallel: true,
  // Launching many Chromium instances at once timed out on a laptop; 2 is stable locally.
  workers: process.env.CI ? undefined : 2,
  reporter: process.env.CI ? [['list'], ['html', { open: 'never' }]] : 'list',
  snapshotPathTemplate: '{testDir}/__screenshots__/{projectName}/{arg}{ext}',
  expect: { toHaveScreenshot: { maxDiffPixelRatio: 0.01 } },
  use: { trace: 'retain-on-failure', contextOptions: { reducedMotion: 'reduce' } },
  projects: [
    {
      name: 'root',
      use: { ...devices['Desktop Chrome'], baseURL: 'http://localhost:4401/' },
      testMatch: /(smoke|gate)\.spec/,
    },
    {
      name: 'subpath',
      use: { ...devices['Desktop Chrome'], baseURL: 'http://localhost:4402/sung-creator/' },
      testMatch: /(smoke|gate)\.spec/,
    },
    {
      name: 'mobile',
      use: { ...devices['Pixel 7'], viewport: { width: 390, height: 844 }, baseURL: 'http://localhost:4401/' },
      testMatch: /mobile\.spec/,
    },
    ...(visual
      ? [
          {
            name: 'visual-desktop',
            use: {
              ...devices['Desktop Chrome'],
              viewport: { width: 1440, height: 900 },
              baseURL: 'http://localhost:4401/',
            },
            testMatch: /visual\.spec/,
          },
          {
            name: 'visual-mobile',
            use: { ...devices['Pixel 7'], viewport: { width: 390, height: 844 }, baseURL: 'http://localhost:4401/' },
            testMatch: /visual\.spec/,
          },
        ]
      : []),
  ],
  webServer: {
    command: 'tsx scripts/e2e-serve.ts',
    url: 'http://localhost:4402/sung-creator/',
    reuseExistingServer: !process.env.CI,
    timeout: 240_000,
  },
});
