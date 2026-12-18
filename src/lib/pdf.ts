export const PDF_NAME_PREFIX = 'Sung';

/** Human-readable download filename, e.g. 'Sung_Onboarding-checklist.pdf'. */
export function pdfDownloadName(title: string, slug: string, prefix: string = PDF_NAME_PREFIX): string {
  const cleaned = title
    .normalize('NFC')
    .replace(/[\\/:*?"<>|]/g, '')
    .trim()
    .replace(/\s+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '');
  return `${prefix}_${cleaned || slug}.pdf`;
}

/**
 * PDF downloads go through the Worker (subscriber-only):
 *   ready        a signed pass is stored → links point at GET {endpoint}/pdf/<slug>?t=…
 *   needs-email  unlocked earlier but no pass yet (e.g. before PDFs were gated) → ask for the email again
 *   unavailable  no Worker configured (local dev, or before setup) → no download offered
 */
export type PdfState = 'ready' | 'needs-email' | 'unavailable';
export function pdfState(endpoint: string, token: string | null | undefined): PdfState {
  if (!endpoint) return 'unavailable';
  return token ? 'ready' : 'needs-email';
}
export function pdfUrl(endpoint: string, slug: string, token: string, download: boolean): string {
  const url = new URL(`pdf/${slug}`, endpoint.endsWith('/') ? endpoint : `${endpoint}/`);
  url.searchParams.set('t', token);
  if (download) url.searchParams.set('dl', '1');
  return url.toString();
}

/** 812 → '812 KB', 2458 → '2.4 MB'. */
export function formatFileSize(kb: number): string {
  if (kb < 1024) return `${Math.round(kb)} KB`;
  return `${(kb / 1024).toFixed(1)} MB`;
}
