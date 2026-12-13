import { test } from 'node:test';
import assert from 'node:assert/strict';
import { contrastRatio, parseTokens } from '../../scripts/lib/contrast.ts';

test('black on white is 21:1', () => {
  assert.equal(contrastRatio('#000000', '#ffffff'), 21);
});

test('#777 on white is just under 4.5', () => {
  const r = contrastRatio('#777777', '#ffffff');
  assert.ok(r > 4.47 && r < 4.49, String(r));
});

test('same colour is 1:1 and order does not matter', () => {
  assert.equal(contrastRatio('#b40023', '#b40023'), 1);
  assert.equal(contrastRatio('#fff', '#000'), contrastRatio('#000', '#fff'));
});

test('parseTokens reads --color-* hex values from :root', () => {
  const css = ':root {\n  --color-bg: #faf5ea;\n  --color-text: #2E1C10;\n  --space-1: 4px;\n}';
  assert.deepEqual(parseTokens(css), { bg: '#faf5ea', text: '#2e1c10' });
});
