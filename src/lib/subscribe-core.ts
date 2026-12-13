/**
 * DOM-free email capture logic, shared by the browser form and (for validation)
 * the Cloudflare Worker in workers/subscribe. Contract: docs/email-capture.md.
 */

export type FormInput = {
  email: string;
  privacyConsent: boolean;
  marketingConsent: boolean;
  honeypot: string;
  turnstileToken: string;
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
  turnstileToken: string;
};

export type CheckResult =
  { ok: true } | { ok: false; field: 'email' | 'privacyConsent' | 'honeypot' | 'turnstile'; message: string };

// local@domain.tld — no spaces, one @, no empty labels, TLD ≥ 2 letters.
const EMAIL_RE = /^[^\s@]+@(?:[^\s@.]+\.)+[^\s@.]{2,}$/;

export function isValidEmail(email: string): boolean {
  const e = email.trim();
  return e.length > 0 && e.length <= 254 && EMAIL_RE.test(e);
}

export function checkForm(input: FormInput, opts: { requireTurnstile?: boolean } = {}): CheckResult {
  if (input.honeypot) return { ok: false, field: 'honeypot', message: '' };
  if (!isValidEmail(input.email)) return { ok: false, field: 'email', message: errorMessage('invalid_email') };
  if (!input.privacyConsent) return { ok: false, field: 'privacyConsent', message: errorMessage('consent_required') };
  if (opts.requireTurnstile && !input.turnstileToken)
    return { ok: false, field: 'turnstile', message: errorMessage('turnstile_missing') };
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
    turnstileToken: input.turnstileToken,
  };
}

export type PostResult = { ok: true; stored: boolean } | { ok: false; error: string };

type Fetch = (url: string, init?: RequestInit) => Promise<Response>;

/**
 * POSTs as text/plain so the browser sends a "simple" request (no CORS preflight).
 * Only an explicit {ok:true} from the server counts as stored — the page unlocks on that alone.
 */
export async function postSubscribe(endpoint: string, payload: Payload, fetchImpl: Fetch = fetch): Promise<PostResult> {
  if (!endpoint) return { ok: true, stored: false };
  let res: Response;
  try {
    res = await fetchImpl(endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body: JSON.stringify(payload),
    });
  } catch {
    return { ok: false, error: 'network' };
  }
  const data = (await res.json().catch(() => null)) as { ok?: boolean; error?: string } | null;
  if (data?.ok === true) return { ok: true, stored: true };
  return { ok: false, error: data?.error ?? `http_${res.status}` };
}

const MESSAGES: Record<string, string> = {
  invalid_email: '이메일 주소를 다시 확인해 주세요.',
  consent_required: '(필수) 개인정보 수집·이용에 동의해야 열람할 수 있어요.',
  turnstile_missing: '아래 보안 확인을 완료해 주세요.',
  turnstile_failed: '보안 확인이 만료됐어요. 체크박스를 다시 눌러 주세요.',
  rate_limited: '요청이 너무 많아요. 잠시 뒤에 다시 시도해 주세요.',
};

export function errorMessage(code: string): string {
  return MESSAGES[code] ?? '잠시 연결이 불안정해요. 조금 뒤에 다시 시도해 주세요.';
}
