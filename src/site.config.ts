/** Site-wide constants and copy. Gamdo-owned wording only (no reference-site copy). */
export const SITE = {
  name: 'Gamdo Guides',
  brand: 'Gamdo AI',
  nameEn: 'Gamdo Guides',
  tagline: 'Social media marketing, one guide a day',
  description:
    'Carousels, short-form video and scheduled posting — the Gamdo team turns what actually works into one free guide and PDF every day.',
  locale: 'en_US',
  lang: 'en',
  productUrl: 'https://gamdo.my',
  productCta: 'Start Gamdo AI free',
  themeColor: '#faf5ea', // mirrors --color-bg; meta tags cannot read CSS variables
} as const;

export const NAV = [
  { href: '/guides/', label: 'Guides' },
  { href: '/privacy/', label: 'Privacy Policy', footerOnly: true },
] as const;

/** Bump when the consent wording in EmailForm changes; stored with every signup. */
export const CONSENT_VERSION = '2026-12-14-en';

export const UNLOCK_STORAGE_KEY = 'gamdo.guides.unlocked';
