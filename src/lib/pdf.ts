export const PDF_NAME_PREFIX = 'Gamdo-Guides';

/** Human-readable download filename, e.g. 'Gamdo-Guides_Onboarding-checklist.pdf'. */
export function pdfDownloadName(title: string, slug: string): string {
  const cleaned = title
    .normalize('NFC')
    .replace(/[\\/:*?"<>|]/g, '')
    .trim()
    .replace(/\s+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '');
  return `${PDF_NAME_PREFIX}_${cleaned || slug}.pdf`;
}

/** 812 → '812 KB', 2458 → '2.4 MB'. */
export function formatFileSize(kb: number): string {
  if (kb < 1024) return `${Math.round(kb)} KB`;
  return `${(kb / 1024).toFixed(1)} MB`;
}
