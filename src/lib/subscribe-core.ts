/** DOM-free email capture logic (unit-tested). The DOM wiring lives in src/scripts/subscribe.ts. */

export type FormInput = {
  email: string;
  privacyConsent: boolean;
  marketingConsent: boolean;
  honeypot: string;
};

export type FormContext = { source: string; slug?: string; consentVersion: string; page: string };

export type Payload = {
  email: string;
  source: string;
  slug: string;
  page: string;
  privacyConsent: boolean;
  marketingConsent: boolean;
  consentVersion: string;
  submittedAt: string;
};

export type CheckResult = { ok: true } | { ok: false; field: 'email' | 'privacyConsent' | 'honeypot'; message: string };

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

export function isValidEmail(email: string): boolean {
  const e = email.trim();
  return e.length <= 254 && EMAIL_RE.test(e);
}

export function checkForm(input: FormInput): CheckResult {
  if (input.honeypot) return { ok: false, field: 'honeypot', message: '' };
  if (!isValidEmail(input.email)) return { ok: false, field: 'email', message: '이메일 주소를 다시 확인해 주세요.' };
  if (!input.privacyConsent)
    return { ok: false, field: 'privacyConsent', message: '(필수) 개인정보 수집·이용에 동의해야 열람할 수 있어요.' };
  return { ok: true };
}

export function buildPayload(input: FormInput, ctx: FormContext, now: Date = new Date()): Payload {
  return {
    email: input.email.trim().toLowerCase(),
    source: ctx.source,
    slug: ctx.slug ?? '',
    page: ctx.page,
    privacyConsent: input.privacyConsent,
    marketingConsent: input.marketingConsent,
    consentVersion: ctx.consentVersion,
    submittedAt: now.toISOString(),
  };
}

export type PostResult = { ok: true; stored: boolean } | { ok: false; error: string };

type Fetch = (url: string, init?: RequestInit) => Promise<Response>;

/**
 * Google Apps Script web apps answer simple requests with CORS headers after a redirect,
 * so we send text/plain (no preflight) and read the JSON. If a browser/extension blocks the
 * read, retry once with no-cors: the row is still written, we just cannot see the reply.
 */
export async function postSubscribe(endpoint: string, payload: Payload, fetchImpl: Fetch = fetch): Promise<PostResult> {
  if (!endpoint) return { ok: true, stored: false };
  const init: RequestInit = {
    method: 'POST',
    headers: { 'Content-Type': 'text/plain;charset=utf-8' },
    body: JSON.stringify(payload),
    redirect: 'follow',
  };
  try {
    const res = await fetchImpl(endpoint, init);
    const data = (await res.json().catch(() => ({}))) as { ok?: boolean; error?: string };
    if (data.ok) return { ok: true, stored: true };
    return { ok: false, error: data.error ?? `http_${res.status}` };
  } catch {
    try {
      await fetchImpl(endpoint, { ...init, mode: 'no-cors' });
      return { ok: true, stored: true };
    } catch {
      return { ok: false, error: 'network' };
    }
  }
}
