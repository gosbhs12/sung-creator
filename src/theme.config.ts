/**
 * Theme fonts: the one place to change typefaces. Any Google Font name works.
 * Each role becomes a CSS variable (--font-face-<role>) that tokens.css maps to --font-body,
 * --font-display, --font-mono and --font-hand. Leave `display` equal to `body` to use one family.
 * Colours, radii, shadows and spacing live in src/styles/tokens.css.
 */
export type FontRole = 'body' | 'display' | 'mono' | 'hand';
export type ThemeFont = { name: string; weights: [number, ...number[]]; preload?: boolean };

export const THEME_FONTS: Record<FontRole, ThemeFont> = {
  body: { name: 'Inter', weights: [400, 500, 600, 700, 800], preload: true },
  display: { name: 'Inter', weights: [400, 500, 600, 700, 800] },
  mono: { name: 'JetBrains Mono', weights: [400] },
  hand: { name: 'Caveat', weights: [500] }, // handwritten notes (.pen-note)
};

/** Browser UI colour (address bar on mobile). Match --color-bg in tokens.css. */
export const THEME_COLOR = '#fcf7ec';

/** Roles that need their own download (a role sharing the body family reuses it). */
export const fontRolesToLoad = (): FontRole[] =>
  (Object.keys(THEME_FONTS) as FontRole[]).filter((r) => r === 'body' || THEME_FONTS[r].name !== THEME_FONTS.body.name);
