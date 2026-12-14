import { test } from 'node:test';
import assert from 'node:assert/strict';
import { checkSource, checkTokens } from '../../scripts/lib/design-rules.ts';

const rules = (file: string, src: string) => checkSource(file, src).map((v) => v.rule);

test('raw colours are only allowed in tokens.css', () => {
  assert.deepEqual(rules('src/components/A.astro', '<style>.a{color:#fff}</style>'), ['raw-color']);
  assert.deepEqual(rules('src/components/A.astro', '<style>.a{background:rgb(0,0,0)}</style>'), ['raw-color']);
  assert.deepEqual(rules('src/components/A.astro', '<style>.a{color:var(--color-text)}</style>'), []);
  assert.deepEqual(rules('src/components/A.astro', '<a href="#gate">x</a>'), []);
  assert.deepEqual(rules('src/styles/tokens.css', ':root{--color-bg:#fffdf8}'), []);
});

test('em and en dashes are banned everywhere in src', () => {
  assert.deepEqual(rules('src/content/guides/x.mdx', 'Fast — and cheap'), ['dash']);
  assert.deepEqual(rules('src/pages/a.astro', '<p>2018–2026</p>'), ['dash']);
  assert.deepEqual(rules('src/pages/a.astro', '<p>2018-2026</p>'), []);
});

test('radius, z-index and font-family must use tokens', () => {
  assert.deepEqual(rules('src/a.astro', '<style>.a{border-radius: 12px;}</style>'), ['radius']);
  assert.deepEqual(rules('src/a.astro', '<style>.a{border-radius: var(--radius-card);}</style>'), []);
  assert.deepEqual(rules('src/a.astro', '<style>.a{border-radius: 50%;} .b{border-radius: 0;}</style>'), []);
  assert.deepEqual(rules('src/a.astro', '<style>.a{z-index: 50;}</style>'), ['z-index']);
  assert.deepEqual(rules('src/a.astro', '<style>.a{z-index: var(--z-nav);}</style>'), []);
  assert.deepEqual(rules('src/a.astro', "<style>.a{font-family: 'Inter', sans-serif;}</style>"), ['font-family']);
  assert.deepEqual(rules('src/a.astro', '<style>.a{font-family: var(--font-body);}</style>'), []);
});

test('hand-drawn SVG paths are banned outside the icon module', () => {
  assert.deepEqual(rules('src/components/A.astro', '<svg><path d="M4 6h16"/></svg>'), ['hand-drawn-icon']);
  assert.deepEqual(rules('src/lib/x.ts', "h('path', { d: 'M12 5v14' })"), ['hand-drawn-icon']);
  assert.deepEqual(rules('src/components/Icon.astro', '{paths.map((d) => <path d={d} />)}'), []);
});

test('tokens define exactly one theme, and it is light', () => {
  const ok = `/* @theme light */ :root { --color-bg: #ffffff; } /* @end */`;
  const dark = `${ok}\n/* @theme dark */ [data-theme='dark'] { --color-bg: #111111; } /* @end */`;
  assert.deepEqual(checkTokens(ok), []);
  assert.equal(checkTokens(dark)[0]?.rule, 'light-only');
});

test('dark-mode queries and retired decorations are flagged in components', () => {
  assert.deepEqual(rules('src/components/A.astro', '@media (prefers-color-scheme: dark) {'), ['light-only']);
  assert.deepEqual(rules('src/components/A.astro', '<span class="pen-note">hi</span>'), ['retired-decoration']);
  assert.deepEqual(rules('src/components/A.astro', 'transform: rotate(-2deg);'), ['retired-decoration']);
});
