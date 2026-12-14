/** Site-wide constants and copy. Gamdo-owned wording only (no reference-site copy). */
export const SITE = {
  name: 'Gamdo Guides',
  brand: 'Gamdo AI',
  nameEn: 'Gamdo Guides',
  tagline: 'Social media marketing, one guide a day',
  description:
    'Carousels, short-form video and scheduled posting. The Gamdo team turns what actually works into one free guide and PDF every day.',
  locale: 'en_US',
  lang: 'en',
  productUrl: 'https://gamdo.my',
  productCta: 'Try Gamdo AI', // one label per intent (DESIGN.md)
  // mirrors --color-bg per theme (tokens.css); meta tags cannot read CSS variables
  themeColor: { light: '#fffdf8', dark: '#17110c' },
} as const;

export const NAV = [
  { href: '/guides/', label: 'Guides' },
  { href: '/privacy/', label: 'Privacy Policy', footerOnly: true },
] as const;

/** Bump when the consent wording in EmailForm changes; stored with every signup. */
export const CONSENT_VERSION = '2026-12-14-en';

export const UNLOCK_STORAGE_KEY = 'gamdo.guides.unlocked';
