import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseHeading, outline } from '../../src/lib/guide-structure.ts';

test('parseHeading: Quick Start', () => {
  assert.deepEqual(parseHeading('Quick Start'), { kind: 'quick', title: 'Quick Start' });
  assert.deepEqual(parseHeading('quick start'), { kind: 'quick', title: 'quick start' });
});

test('parseHeading: STEP n. Title: N min', () => {
  assert.deepEqual(parseHeading('STEP 1. Upload a photo and type /studioquality: 2 min'), {
    kind: 'step',
    num: 1,
    title: 'Upload a photo and type /studioquality',
    minutes: 2,
  });
  assert.deepEqual(parseHeading('Step 12. No minutes here'), { kind: 'step', num: 12, title: 'No minutes here' });
  assert.deepEqual(parseHeading('STEP 3. Ratio 1:1 works: 5 mins'), {
    kind: 'step',
    num: 3,
    title: 'Ratio 1:1 works',
    minutes: 5,
  });
});

test('parseHeading: anything else is an extra section', () => {
  assert.deepEqual(parseHeading('Official resources'), { kind: 'extra', title: 'Official resources' });
  assert.deepEqual(parseHeading('Stepping up'), { kind: 'extra', title: 'Stepping up' });
});

test('outline groups headings and sums step minutes', () => {
  const o = outline([
    { slug: 'quick-start', text: 'Quick Start' },
    { slug: 'step-1', text: 'STEP 1. One: 2 min' },
    { slug: 'step-2', text: 'STEP 2. Two: 5 min' },
    { slug: 'step-3', text: 'STEP 3. Three' },
    { slug: 'library', text: 'Prompt library' },
  ]);
  assert.equal(o.quick?.slug, 'quick-start');
  assert.deepEqual(
    o.steps.map((s) => [s.num, s.title]),
    [
      [1, 'One'],
      [2, 'Two'],
      [3, 'Three'],
    ],
  );
  assert.deepEqual(
    o.extras.map((e) => e.title),
    ['Prompt library'],
  );
  assert.equal(o.totalMinutes, 7);
  assert.equal(o.sectionCount, 5);
  // section index (1-based, document order) is kept so the gate can tell what is locked
  assert.deepEqual([o.quick?.index, o.steps[0].index, o.extras[0].index], [1, 2, 5]);
});
