/**
 * Personal brand site of Sung. Everything about the person lives in PROFILE.
 * Empty values are hidden on the page (no invented handles, emails or numbers):
 * fill them in here and every page picks them up.
 */

export type Social = {
  kind: 'instagram' | 'youtube' | 'tiktok' | 'threads' | 'x' | 'linkedin';
  url: string;
  handle: string;
};
export type Stat = { num: string; unit?: string; label: string };

export const PROFILE = {
  name: 'Sung',
  /** shown in the hero eyebrow and social pills, e.g. '@sung.creator' */
  handle: '',
  /** public contact email; the Contact page and footer show it when set */
  email: '',
  /** add only real accounts */
  socials: [] as Social[],
  /** real audience numbers only (e.g. { num: '18', unit: 'k', label: 'Instagram followers' }) */
  stats: [] as Stat[],
  /** legal / business details for the privacy policy footer; leave empty until confirmed */
  legal: { company: '', officer: '' },
};

export const SITE = {
  name: PROFILE.name,
  tagline: 'I build with Claude Code and other AI tools, then share what works',
  description:
    'I build with Claude Code and other AI tools and share what works as free step-by-step guides: setups, skills, agents and social media content. A new guide every day.',
  locale: 'en_US',
  lang: 'en',
  // mirrors --color-bg per theme (tokens.css); meta tags cannot read CSS variables
} as const;

/** One label per intent (DESIGN.md "Copy and layout rules"). */
export const CTA = {
  subscribe: 'Subscribe free',
  browse: 'Browse guides',
  unlock: 'Unlock all',
} as const;

/**
 * Page composition. A designer can reorder or remove entries without touching components.
 * Keep 'subscribe' somewhere on the home page: every "Subscribe free" button links to /#subscribe.
 */
export type HomeSection = 'hero' | 'stats' | 'subscribe' | 'latest';
export const HOME_SECTIONS: HomeSection[] = ['hero', 'stats', 'subscribe', 'latest'];

/** Optional pieces of the layout, on or off. */
export const LAYOUT = {
  stickyBar: true, // bottom "new guide every morning" bar
  guidePromo: true, // red subscribe band at the top of each guide
  headerSocial: true, // social icons in the header (only shows once PROFILE.socials is filled)
  guideFocus: true, // guide pages show only the guide: no links to other pages (header, footer, sticky bar)
};

export const NAV = [
  { href: '/guides/', label: 'Guides' },
  { href: '/contact/', label: 'Contact' },
  { href: '/privacy/', label: 'Privacy Policy', footerOnly: true },
] as const;

export const SOCIAL_LABELS: Record<Social['kind'], string> = {
  instagram: 'Instagram',
  youtube: 'YouTube',
  tiktok: 'TikTok',
  threads: 'Threads',
  x: 'X',
  linkedin: 'LinkedIn',
};

/** Bump when the consent wording in EmailForm changes; stored with every signup. */
export const CONSENT_VERSION = '2026-12-14-sung';

export const UNLOCK_STORAGE_KEY = 'sung.guides.unlocked';
/** Signed PDF download pass returned by the Worker after signup (see workers/subscribe/src/download.ts). */
export const DOWNLOAD_TOKEN_KEY = 'sung.guides.pdfToken';
