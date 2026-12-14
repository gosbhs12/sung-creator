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

// dot-atom local part (no brackets, quotes, commas or spaces) and letter/digit/hyphen domain labels
// (Unicode letters allowed for internationalized domains)
const EMAIL_RE =
  /^[A-Za-z0-9!#$%&'*+/=?^_`{|}~-]+(?:\.[A-Za-z0-9!#$%&'*+/=?^_`{|}~-]+)*@(?:[\p{L}\p{N}](?:[\p{L}\p{N}-]{0,61}[\p{L}\p{N}])?\.)+\p{L}{2,63}$/u;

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

export type PostResult = { ok: true; stored: boolean; downloadToken?: string } | { ok: false; error: string };

type Fetch = (url: string, init?: RequestInit) => Promise<Response>;

/**
 * POSTs as text/plain so the browser sends a "simple" request (no CORS preflight).
 * Only an explicit {ok:true} from the server counts as stored; the page unlocks on that alone.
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
  const data = (await res.json().catch(() => null)) as { ok?: boolean; error?: string; downloadToken?: unknown } | null;
  if (data?.ok === true)
    return {
      ok: true,
      stored: true,
      ...(typeof data.downloadToken === 'string' && data.downloadToken && { downloadToken: data.downloadToken }),
    };
  return { ok: false, error: data?.error ?? `http_${res.status}` };
}

const MESSAGES: Record<string, string> = {
  invalid_email: 'Please enter a valid email address.',
  consent_required: 'Please check the required consent box to unlock the guides.',
  turnstile_missing: 'Please complete the security check below.',
  turnstile_failed: 'The security check timed out. Please try again.',
  rate_limited: 'Too many attempts. Please wait a moment and try again.',
};

export function errorMessage(code: string): string {
  return MESSAGES[code] ?? 'Something went wrong on our end. Please try again in a moment.';
}
