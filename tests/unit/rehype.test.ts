import { test } from 'node:test';
import assert from 'node:assert/strict';
import { rehypeGuideSections } from '../../src/lib/rehype-guide-sections.ts';

const el = (tagName: string, text = '') => ({
  type: 'element',
  tagName,
  properties: {},
  children: [{ type: 'text', value: text }],
});

function run(children: ReturnType<typeof el>[], freeSections?: number) {
  const tree = { type: 'root', children };
  const file = freeSections === undefined ? {} : { data: { astro: { frontmatter: { freeSections } } } };
  rehypeGuideSections()(tree as never, file);
  return tree.children as unknown as {
    tagName: string;
    properties: { className?: string[] };
    children: { tagName: string }[];
  }[];
}

test('wraps h2 + following nodes into sections, keeps intro outside', () => {
  const out = run([el('p', 'intro'), el('h2', 'A'), el('p'), el('h2', 'B'), el('p'), el('ul')]);
  assert.equal(out.length, 3);
  assert.equal(out[0].tagName, 'p');
  assert.equal(out[1].tagName, 'section');
  assert.deepEqual(
    out[1].children.map((c) => c.tagName),
    ['p', 'h2', 'p'],
  ); // badge, heading, body
  assert.deepEqual(
    out[2].children.map((c) => c.tagName),
    ['h2', 'p', 'ul'],
  );
});

test('default freeSections=1: first section fades, the rest are locked', () => {
  const out = run([el('h2'), el('h2'), el('h2')]);
  assert.deepEqual(
    out.map((s) => s.properties.className),
    [
      ['guide-section', 'guide-section--fade'],
      ['guide-section', 'guide-section--locked'],
      ['guide-section', 'guide-section--locked'],
    ],
  );
});

test('freeSections=2 and freeSections=0', () => {
  assert.deepEqual(
    run([el('h2'), el('h2'), el('h2')], 2).map((s) => s.properties.className!.includes('guide-section--locked')),
    [false, false, true],
  );
  assert.deepEqual(
    run([el('h2'), el('h2')], 0).map((s) => s.properties.className!.includes('guide-section--locked')),
    [true, true],
  );
});

test('first free section gets a Quick Start badge before its h2; none when freeSections=0', () => {
  const out = run([el('h2'), el('h2')]);
  const first = out[0] as unknown as { children: { tagName: string; properties: { className?: string[] } }[] };
  assert.equal(first.children[0].tagName, 'p');
  assert.deepEqual(first.children[0].properties.className, ['guide-badge']);
  assert.equal(first.children[1].tagName, 'h2');
  const second = out[1] as unknown as { children: { tagName: string }[] };
  assert.equal(second.children[0].tagName, 'h2');
  const none = run([el('h2')], 0) as unknown as { children: { tagName: string }[] }[];
  assert.equal(none[0].children[0].tagName, 'h2');
});

test('no badge when the first section is already titled "Quick Start"', () => {
  const out = run([el('h2', 'Quick Start'), el('h2', 'STEP 1. x')]) as unknown as { children: { tagName: string }[] }[];
  assert.equal(out[0].children[0].tagName, 'h2');
});
