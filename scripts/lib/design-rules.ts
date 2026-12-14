/**
 * Mechanical design rules (DESIGN.md "Rules the build enforces").
 * Pure functions so they can be unit-tested; scripts/check-design.ts walks the files.
 */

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
  // light theme is locked (DESIGN.md): no dark-mode queries or theme switches in components
  { id: 'light-only', test: /prefers-color-scheme|data-theme/, skip: (f) => /\.mdx?$/.test(f) },
  // the hand-drawn layer (marker font, stickers, masking tape) was retired in v3
  {
    id: 'retired-decoration',
    test: /pen-note|u-box|btn--cream|--font-pen|--shadow-sticker|rotate\(-?\d(?:\.\d+)?deg\)/,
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

/** tokens.css: exactly one semantic theme block, and it is light. */
export function checkTokens(css: string): Violation[] {
  const blocks = [...css.matchAll(/\/\*\s*@theme\s+(\w+)\s*\*\//g)].map((m) => m[1]);
  const bad = blocks.length !== 1 || blocks[0] !== 'light' || /prefers-color-scheme:\s*dark/.test(css);
  return bad
    ? [
        {
          rule: 'light-only',
          file: 'src/styles/tokens.css',
          line: 0,
          text: `theme blocks: ${blocks.join(', ') || 'none'}`,
        },
      ]
    : [];
}
