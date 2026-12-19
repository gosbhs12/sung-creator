/**
 * Icon set: Phosphor (regular weight) via @phosphor-icons/core. One family for the whole site.
 * Design rule: never hand-draw SVG icon paths (DESIGN.md "Icons"). Add a name here instead.
 * Node-only (reads the SVG files at build time); used by Icon.astro and the rehype blocks plugin.
 */
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';

export const ICON_VIEWBOX = '0 0 256 256';

/** Site icon name → Phosphor file name. */
export const ICONS = {
  terminal: 'terminal-window',
  'arrow-right': 'arrow-right',
  'arrow-up-right': 'arrow-up-right',
  lock: 'lock-simple',
  search: 'magnifying-glass',
  mail: 'envelope-simple',
  download: 'download-simple',
  file: 'file-pdf',
  eye: 'eye',
  menu: 'list',
  x: 'x',
  check: 'check',
  spark: 'sparkle',
  chat: 'chat-circle',
  copy: 'copy',
  plus: 'plus',
  mic: 'microphone',
  send: 'arrow-up',
  bolt: 'lightning',
  chevron: 'caret-up',
  sliders: 'sliders-horizontal',
  globe: 'globe',
  instagram: 'instagram-logo',
  youtube: 'youtube-logo',
  tiktok: 'tiktok-logo',
  threads: 'threads-logo',
  'x-logo': 'x-logo',
  linkedin: 'linkedin-logo',
  handshake: 'handshake',
  'envelope-open': 'envelope-open',
  'chat-dots': 'chat-circle-dots',
} as const;

export type IconName = keyof typeof ICONS;

const require = createRequire(import.meta.url);
const cache = new Map<IconName, string[]>();

export function iconPaths(name: IconName): string[] {
  const hit = cache.get(name);
  if (hit) return hit;
  const file = ICONS[name];
  if (!file) throw new Error(`Unknown icon: ${name}`);
  const svg = readFileSync(require.resolve(`@phosphor-icons/core/assets/regular/${file}.svg`), 'utf8');
  const paths = [...svg.matchAll(/\sd="([^"]+)"/g)].map((m) => m[1]);
  if (!paths.length) throw new Error(`No path data in ${file}.svg`);
  cache.set(name, paths);
  return paths;
}
