/** Copy buttons on prompt cards (`[data-copy]` inside `.composer`). */
export function bindCopyButtons(): void {
  document.addEventListener('click', async (e) => {
    const btn = (e.target as HTMLElement).closest<HTMLButtonElement>('[data-copy]');
    if (!btn) return;
    const text = btn.closest('.composer')?.querySelector('.composer__text')?.textContent ?? '';
    const label = btn.querySelector('.composer__copy-label');
    try {
      await navigator.clipboard.writeText(text);
      if (label) label.textContent = 'Copied';
      btn.dataset.state = 'copied';
    } catch {
      if (label) label.textContent = 'Select & copy';
    }
    window.setTimeout(() => {
      if (label) label.textContent = 'Copy';
      delete btn.dataset.state;
    }, 1800);
  });
}
