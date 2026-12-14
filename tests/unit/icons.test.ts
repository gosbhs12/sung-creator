import { test } from 'node:test';
import assert from 'node:assert/strict';
import { ICONS, iconPaths, ICON_VIEWBOX } from '../../src/lib/icons.ts';

test('every icon name resolves to Phosphor path data', () => {
  for (const name of Object.keys(ICONS) as (keyof typeof ICONS)[]) {
    const paths = iconPaths(name);
    assert.ok(paths.length >= 1, name);
    for (const d of paths) assert.match(d, /^M[\d.,\s\-MLHVCSQTAZmlhvcsqtaz]+$/, `${name}: ${d.slice(0, 40)}`);
  }
});

test('Phosphor viewBox', () => {
  assert.equal(ICON_VIEWBOX, '0 0 256 256');
});

test('unknown icon throws', () => {
  assert.throws(() => iconPaths('nope' as never));
});
