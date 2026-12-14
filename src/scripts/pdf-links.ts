/** Points the guide's PDF links at the Worker with the stored download pass (subscribers only). */
import { DOWNLOAD_TOKEN_KEY } from '../site.config';
import { pdfState, pdfUrl } from '../lib/pdf';

const ENDPOINT: string = import.meta.env.PUBLIC_SUBSCRIBE_ENDPOINT ?? '';

export function updatePdfLinks(): void {
  let token: string | null = null;
  try {
    token = localStorage.getItem(DOWNLOAD_TOKEN_KEY);
  } catch {
    /* private mode: no stored pass */
  }
  const state = pdfState(ENDPOINT, token);
  document.documentElement.dataset.pdf = state;
  if (state !== 'ready' || !token) return;
  document.querySelectorAll<HTMLAnchorElement>('a[data-pdf-link][data-slug]').forEach((a) => {
    a.href = pdfUrl(ENDPOINT, a.dataset.slug!, token, a.dataset.mode === 'download');
  });
}

export function bindPdfLinks(): void {
  updatePdfLinks();
  document.addEventListener('guides:unlocked', updatePdfLinks);
}
