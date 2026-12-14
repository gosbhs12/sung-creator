/**
 * Mechanical design rules (DESIGN.md "Rules the build enforces").
 * Pure functions so they can be unit-tested; scripts/check-design.ts walks the files.
 */
import { parseTokens } from './contrast.ts';

export type Violation = { rule: string; file: string; line: number; text: string };

const TOKEN_FILE = /src\/styles\/tokens\.css$/;
const ICON_SOURCES = /src\/(lib\/icons\.ts|components\/Icon\.astro)$/;

type Rule = { id: string; test: RegExp; skip?: (file: string) => boolean; clean?: (line: string) => string };

const RULES: Rule[] = [
  {
    id: 'raw-color',
    test: /#[0-9a-fA-F]{3,8}\b|\b(?:rgba?|hsla?|oklch)\(|(?<![\w-])(?:white|black)(?=\s*[;,)])/,
    skip: (f) => TOKEN_FILE.test(f) || /src\/site\.config\.ts$/.test(f) || /\.mdx?$/.test(f),
    // anchors / ids / template literals with # are not colours
    clean: (l) =>
      l
        .replace(/(href|id|for|aria-[\w-]+)=["'{][^"'}]*["'}]/g, '')
        .replace(/`#\$\{[^}]+\}`/g, '')
        .replace(/['"`]#[\w-]*['"`]/g, ''),
  },
  { id: 'dash', test: /[–—]/ },
  {
    id: 'radius',
    test: /border(?:-[a-z]+)*-radius:(?!\s*(?:0|50%|inherit)\s*[;}])(?![^;]*var\(--radius-)[^;]*\d/,
    skip: (f) => TOKEN_FILE.test(f),
  },
  { id: 'z-index', test: /z-index:(?!\s*var\(--z-)\s*[-\d]/, skip: (f) => TOKEN_FILE.test(f) },
  {
    id: 'font-family',
    test: /font-family:(?!\s*(?:var\(--font-|inherit))/,
    skip: (f) => TOKEN_FILE.test(f),
  },
  {
    id: 'hand-drawn-icon',
    test: /<path\s[^>]*\bd=["'][Mm]|\bd:\s*['"][Mm]/,
    skip: (f) => ICON_SOURCES.test(f),
  },
];

export function checkSource(file: string, src: string): Violation[] {
  const out: Violation[] = [];
  const lines = src.split('\n');
  for (const rule of RULES) {
    if (rule.skip?.(file)) continue;
    lines.forEach((raw, i) => {
      const line = rule.clean ? rule.clean(raw) : raw;
      if (rule.test.test(line)) out.push({ rule: rule.id, file, line: i + 1, text: raw.trim().slice(0, 140) });
    });
  }
  return out;
}

/** tokens.css: the media-query dark block and the [data-theme='dark'] block must define the same values. */
export function checkTokens(css: string): Violation[] {
  const media = /prefers-color-scheme:\s*dark\)\s*\{\s*:root:not\(\[data-theme='light'\]\)\s*\{([\s\S]*?)\}\s*\}/.exec(
    css,
  );
  const attr = /\/\*\s*@theme dark\s*\*\/([\s\S]*?)\/\*\s*@end\s*\*\//.exec(css);
  if (!media || !attr)
    return [{ rule: 'dark-parity', file: 'tokens.css', line: 0, text: 'dark theme blocks not found' }];
  const a = parseTokens(media[1]);
  const b = parseTokens(attr[1]);
  const keys = new Set([...Object.keys(a), ...Object.keys(b)]);
  return [...keys]
    .filter((k) => a[k] !== b[k])
    .map((k) => ({
      rule: 'dark-parity',
      file: 'src/styles/tokens.css',
      line: 0,
      text: `--color-${k}: media ${a[k] ?? '(missing)'} vs [data-theme] ${b[k] ?? '(missing)'}`,
    }));
}
