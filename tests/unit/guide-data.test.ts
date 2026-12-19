import { test } from 'node:test';
import assert from 'node:assert/strict';
import { guideDataSchema, renderBody, renderBlock } from '../../scripts/lib/guide-data.ts';

const base = {
  title: 'T',
  summary: 'S',
  publishDate: '2026-12-17',
  tools: ['claude-code'],
  topics: ['setup'],
  quickStart: [{ text: 'Start here.' }],
  steps: [{ title: 'Install it', minutes: 2, blocks: [{ terminal: 'npx thing\nthing --check' }] }],
};

test('valid data renders Quick Start, numbered steps with minutes, extras in order, official links last', () => {
  const d = guideDataSchema.parse({
    ...base,
    extras: [
      { title: 'Habits', blocks: [{ list: ['one'] }] },
      { title: 'When something goes wrong', blocks: [{ troubleshoot: [{ problem: 'p | x', cause: 'c', fix: 'f' }] }] },
    ],
    officialLinks: { items: [{ name: 'Tool', links: [{ text: 'site', url: 'https://example.com' }] }] },
  });
  const body = renderBody(d);
  const heads = [...body.matchAll(/^## (.+)$/gm)].map((m) => m[1]);
  assert.deepEqual(heads, [
    'Quick Start',
    'STEP 1. Install it: 2 min',
    'Habits',
    'When something goes wrong',
    'Official links',
  ]);
  assert.match(body, /```terminal\nnpx thing\nthing --check\n```/);
  assert.match(body, /\| What you see \| Why \| Fix \|/);
  assert.match(body, /p \\\| x/); // pipes in cells are escaped
  assert.match(body, /- Tool: \[site\]\(https:\/\/example.com\)/);
});

test('blocks: claude, compare, numbered and heading render to the site markup', () => {
  assert.equal(renderBlock({ claude: '/court <idea>' }), '```claude-code\n/court <idea>\n```');
  assert.equal(renderBlock({ compare: { weak: 'a', better: 'b' } }), '❌ **Weak**: a\n\n✅ **Better**: b');
  assert.equal(renderBlock({ numbered: ['x', 'y'] }), '1. x\n2. y');
  assert.equal(renderBlock({ heading: 'Sub' }), '### Sub');
});

test('schema rejects unknown blocks, missing minutes, long summaries and unknown tools', () => {
  assert.equal(guideDataSchema.safeParse({ ...base, quickStart: [{ video: 'x' }] }).success, false);
  assert.equal(guideDataSchema.safeParse({ ...base, steps: [{ title: 'x', blocks: [{ text: 'y' }] }] }).success, false);
  assert.equal(guideDataSchema.safeParse({ ...base, summary: 'x'.repeat(161) }).success, false);
  assert.equal(guideDataSchema.safeParse({ ...base, tools: ['notion'] }).success, false);
  assert.equal(guideDataSchema.safeParse(base).success, true);
});
