/** Site-wide constants and copy. Gamdo-owned wording only (no reference-site copy). */
export const SITE = {
  name: '감도 가이드',
  brand: '감도 AI',
  nameEn: 'Gamdo Guides',
  tagline: 'SNS 운영, 매일 한 편씩 덜어 드립니다',
  description:
    '카드뉴스·숏폼·예약 발행까지, 감도 팀이 실제로 쓰는 SNS 콘텐츠 운영법을 매일 한 편씩 무료 가이드와 PDF로 정리합니다.',
  locale: 'ko_KR',
  lang: 'ko',
  productUrl: 'https://gamdo.my',
  productCta: '감도 AI 무료로 시작하기',
  themeColor: '#faf5ea', // mirrors --color-bg; meta tags cannot read CSS variables
} as const;

export const NAV = [
  { href: '/guides/', label: '가이드' },
  { href: '/privacy/', label: '개인정보 처리방침', footerOnly: true },
] as const;

/** Bump when the consent wording in EmailForm changes; stored with every signup. */
export const CONSENT_VERSION = '2026-12-14';

export const UNLOCK_STORAGE_KEY = 'gamdo.guides.unlocked';
