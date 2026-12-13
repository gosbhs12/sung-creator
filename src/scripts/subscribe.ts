import { buildPayload, checkForm, postSubscribe } from '../lib/subscribe-core';
import { UNLOCK_STORAGE_KEY } from '../site.config';

const ENDPOINT: string = import.meta.env.PUBLIC_SUBSCRIBE_ENDPOINT ?? '';

export function markUnlocked(): void {
  try {
    localStorage.setItem(UNLOCK_STORAGE_KEY, '1');
  } catch {
    /* private mode: unlock for this page view only */
  }
  document.documentElement.classList.add('is-unlocked');
  document.dispatchEvent(new CustomEvent('guides:unlocked'));
}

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
    privacyConsent: fd.get('privacyConsent') === 'on',
    marketingConsent: fd.get('marketingConsent') === 'on',
    honeypot: String(fd.get('website') ?? ''),
  };
  const emailEl = form.querySelector<HTMLInputElement>('input[name="email"]')!;
  emailEl.removeAttribute('aria-invalid');

  const check = checkForm(input);
  if (!check.ok) {
    if (check.field === 'honeypot') return; // silently drop bots
    setMessage(form, 'error', check.message);
    const target = form.querySelector<HTMLInputElement>(`[name="${check.field}"]`);
    if (check.field === 'email') emailEl.setAttribute('aria-invalid', 'true');
    target?.focus();
    return;
  }

  submit?.setAttribute('aria-disabled', 'true');
  setMessage(form, '', '보내는 중…');
  const payload = buildPayload(input, {
    source: form.dataset.source ?? 'unknown',
    slug: form.dataset.slug,
    consentVersion: form.dataset.consentVersion ?? '',
    page: location.pathname,
  });
  const result = await postSubscribe(ENDPOINT, payload);
  submit?.removeAttribute('aria-disabled');

  if (!result.ok) {
    setMessage(form, 'error', '잠시 연결이 불안정해요. 조금 뒤에 다시 시도해 주세요.');
    return;
  }
  if (!result.stored) console.warn('[subscribe] PUBLIC_SUBSCRIBE_ENDPOINT is not set; email was not stored.');

  form.reset();
  setMessage(form, 'ok', '등록됐어요! 이제 모든 가이드와 PDF가 열렸습니다.');
  markUnlocked();
}

export function bindSubscribeForms(): void {
  document.querySelectorAll<HTMLFormElement>('form[data-subscribe-form]:not([data-bound])').forEach((form) => {
    form.dataset.bound = '1';
    form.addEventListener('submit', onSubmit);
  });
}
