interface ImportMetaEnv {
  /** Google Apps Script web app URL that stores signups (docs/email-capture.md). Empty → local unlock only. */
  readonly PUBLIC_SUBSCRIBE_ENDPOINT?: string;
  /** Cloudflare Turnstile site key (public). Empty → no widget (dev). */
  readonly PUBLIC_TURNSTILE_SITE_KEY?: string;
  readonly PUBLIC_SITE_URL?: string;
  readonly PUBLIC_BASE_PATH?: string;
}
interface ImportMeta {
  readonly env: ImportMetaEnv;
}
