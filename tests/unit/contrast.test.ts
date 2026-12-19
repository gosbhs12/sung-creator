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

test('parseThemes reads the light and dark blocks separately', async () => {
  const { parseThemes } = await import('../../scripts/lib/contrast.ts');
  const css = `:root{--color-x:#000}
/* @theme light */
:root { --color-bg: #ffffff; --color-text: #111111; }
/* @end */
@media (prefers-color-scheme: dark) { :root { --color-bg: #999999; } }
/* @theme dark */
[data-theme='dark'] { --color-bg: #000000; --color-text: #eeeeee; }
/* @end */`;
  assert.deepEqual(parseThemes(css), {
    light: { bg: '#ffffff', text: '#111111' },
    dark: { bg: '#000000', text: '#eeeeee' },
  });
});
