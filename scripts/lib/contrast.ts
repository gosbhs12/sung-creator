/** WCAG 2.x contrast helpers. Hex input only (#rgb or #rrggbb). */

function expand(hex: string): string {
  const h = hex.trim().replace('#', '').toLowerCase();
  if (h.length === 3)
    return h
      .split('')
      .map((c) => c + c)
      .join('');
  if (h.length !== 6) throw new Error(`Unsupported colour: ${hex}`);
  return h;
}

function luminance(hex: string): number {
  const h = expand(hex);
  const [r, g, b] = [0, 2, 4].map((i) => {
    const v = parseInt(h.slice(i, i + 2), 16) / 255;
    return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

/** Contrast ratio rounded to 2 decimals (21 for black/white, 1 for identical). */
export function contrastRatio(fg: string, bg: string): number {
  const [hi, lo] = [luminance(fg), luminance(bg)].sort((a, b) => b - a);
  return Math.round(((hi + 0.05) / (lo + 0.05)) * 100) / 100;
}

/** Reads `--color-<name>: #hex;` declarations. Returns { name: '#hex' } (lower-case). */
export function parseTokens(css: string): Record<string, string> {
  const out: Record<string, string> = {};
  for (const m of css.matchAll(/--color-([a-z0-9-]+)\s*:\s*(#[0-9a-fA-F]{3,6})\b/g)) {
    out[m[1]] = m[2].toLowerCase();
  }
  return out;
}

/** Tokens inside `/* @theme <name> *\/ … /* @end *\/` markers in tokens.css, per theme. */
export function parseThemes(css: string): Record<string, Record<string, string>> {
  const out: Record<string, Record<string, string>> = {};
  for (const m of css.matchAll(/\/\*\s*@theme\s+(\w+)\s*\*\/([\s\S]*?)\/\*\s*@end\s*\*\//g)) {
    out[m[1]] = parseTokens(m[2]);
  }
  return out;
}
