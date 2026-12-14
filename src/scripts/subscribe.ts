import { buildPayload, checkForm, errorMessage, postSubscribe } from '../lib/subscribe-core';
import { UNLOCK_STORAGE_KEY, DOWNLOAD_TOKEN_KEY } from '../site.config';

const ENDPOINT: string = import.meta.env.PUBLIC_SUBSCRIBE_ENDPOINT ?? '';
const SITE_KEY: string = import.meta.env.PUBLIC_TURNSTILE_SITE_KEY ?? '';

type Turnstile = {
  render(el: HTMLElement, opts: Record<string, unknown>): string;
  reset(id?: string): void;
};
declare global {
  interface Window {
    turnstile?: Turnstile;
  }
}

// ---------- unlock state ----------
export function markUnlocked(downloadToken?: string): void {
  try {
    localStorage.setItem(UNLOCK_STORAGE_KEY, '1');
    if (downloadToken) localStorage.setItem(DOWNLOAD_TOKEN_KEY, downloadToken);
  } catch {
    /* private mode: unlock for this page view only */
  }
  document.documentElement.classList.add('is-unlocked');
  document.dispatchEvent(new CustomEvent('guides:unlocked'));
}

// ---------- Turnstile (lazy) ----------
let turnstileReady: Promise<Turnstile> | null = null;
function loadTurnstile(): Promise<Turnstile> {
  turnstileReady ??= new Promise((resolve, reject) => {
    const s = document.createElement('script');
    s.src = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit';
    s.async = true;
    s.onload = () => (window.turnstile ? resolve(window.turnstile) : reject(new Error('turnstile missing')));
    s.onerror = () => reject(new Error('turnstile load failed'));
    document.head.append(s);
  });
  return turnstileReady;
}

const widgets = new WeakMap<HTMLFormElement, string>();
const tokens = new WeakMap<HTMLFormElement, string>();

async function mountTurnstile(form: HTMLFormElement) {
  if (!SITE_KEY || widgets.has(form)) return;
  const slot = form.querySelector<HTMLElement>('[data-turnstile]');
  if (!slot) return;
  widgets.set(form, 'pending');
  try {
    const ts = await loadTurnstile();
    slot.hidden = false;
    const id = ts.render(slot, {
      sitekey: SITE_KEY,
      language: 'ko',
      theme: 'light',
      size: 'flexible',
      action: form.dataset.source ?? 'signup',
      // gate keeps the reference's one-row layout: the widget only appears if a challenge is needed
      appearance: form.dataset.consentMode === 'notice' ? 'interaction-only' : 'always',
      callback: (token: string) => tokens.set(form, token),
      'expired-callback': () => tokens.delete(form),
      'error-callback': () => tokens.delete(form),
    });
    widgets.set(form, id);
  } catch {
    widgets.delete(form);
    setMessage(form, 'error', 'The security check couldn’t load. Refresh the page and try again.');
  }
}

function resetTurnstile(form: HTMLFormElement) {
  tokens.delete(form);
  const id = widgets.get(form);
  if (id && id !== 'pending') window.turnstile?.reset(id);
}

// ---------- form ----------
function setMessage(form: HTMLFormElement, state: 'ok' | 'error' | '', text: string) {
  const msg = form.querySelector<HTMLElement>('.ef__msg');
  if (!msg) return;
  msg.dataset.state = state;
  msg.textContent = text;
}

async function onSubmit(e: SubmitEvent) {
  e.preventDefault();
  const form = e.currentTarget as HTMLFormElement;
  const submit = form.querySelector<HTMLButtonElement>('[type="submit"]');
  if (submit?.getAttribute('aria-disabled') === 'true') return;

  const fd = new FormData(form);
  const input = {
    email: String(fd.get('email') ?? ''),
    // gate form: consent by notice shown under the form; signup form: explicit checkbox
    privacyConsent: form.dataset.consentMode === 'notice' || fd.get('privacyConsent') === 'on',
    marketingConsent: fd.get('marketingConsent') === 'on',
    honeypot: String(fd.get('website') ?? ''),
    turnstileToken: tokens.get(form) ?? '',
  };
  const emailEl = form.querySelector<HTMLInputElement>('input[name="email"]')!;
  emailEl.removeAttribute('aria-invalid');

  const check = checkForm(input, { requireTurnstile: Boolean(SITE_KEY) });
  if (!check.ok) {
    if (check.field === 'honeypot') return; // silently drop bots
    setMessage(form, 'error', check.message);
    if (check.field === 'email') {
      emailEl.setAttribute('aria-invalid', 'true');
      emailEl.focus();
    } else if (check.field === 'privacyConsent') {
      form.querySelector<HTMLInputElement>('[name="privacyConsent"]')?.focus();
    } else {
      void mountTurnstile(form);
    }
    return;
  }

  submit?.setAttribute('aria-disabled', 'true');
  setMessage(form, '', 'Checking…');
  const payload = buildPayload(input, {
    source: form.dataset.source ?? 'unknown',
    slug: form.dataset.slug,
    consentVersion: form.dataset.consentVersion ?? '',
    page: location.pathname,
  });
  const result = await postSubscribe(ENDPOINT, payload);
  submit?.removeAttribute('aria-disabled');
  resetTurnstile(form); // tokens are single-use either way

  if (!result.ok) {
    setMessage(form, 'error', errorMessage(result.error));
    if (result.error === 'invalid_email') emailEl.setAttribute('aria-invalid', 'true');
    return;
  }
  if (!result.stored)
    console.warn('[subscribe] PUBLIC_SUBSCRIBE_ENDPOINT is not set; email was not stored (dev mode).');

  form.reset();
  setMessage(form, 'ok', "You're in! Every guide and PDF is now unlocked.");
  markUnlocked(result.downloadToken);
}

export function bindSubscribeForms(): void {
  const forms = document.querySelectorAll<HTMLFormElement>('form[data-subscribe-form]:not([data-bound])');
  const io =
    SITE_KEY && 'IntersectionObserver' in window
      ? new IntersectionObserver(
          (entries) => {
            for (const en of entries) {
              if (!en.isIntersecting) continue;
              io?.unobserve(en.target);
              void mountTurnstile(en.target as HTMLFormElement);
            }
          },
          { rootMargin: '200px 0px' },
        )
      : null;

  forms.forEach((form) => {
    form.dataset.bound = '1';
    form.addEventListener('submit', onSubmit);
    form.addEventListener('focusin', () => void mountTurnstile(form), { once: true });
    if (document.documentElement.classList.contains('is-unlocked') && form.dataset.source === 'guide') return;
    io?.observe(form);
  });
}
