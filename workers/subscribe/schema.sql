-- D1 schema for Gamdo Guides signups.
-- npx wrangler@4 d1 execute gamdo-guides --remote --file=workers/subscribe/schema.sql

CREATE TABLE IF NOT EXISTS subscribers (
  email             TEXT PRIMARY KEY,
  marketing_consent INTEGER NOT NULL DEFAULT 0,  -- 1 = (선택) 광고성 정보 수신 동의
  consent_version   TEXT NOT NULL,               -- CONSENT_VERSION in src/site.config.ts
  created_at        TEXT NOT NULL,               -- ISO 8601 UTC
  updated_at        TEXT NOT NULL,
  unsubscribed_at   TEXT                          -- set by rerify/ops on opt-out
);

-- Every submission, for consent audit trail (who agreed to what, when, where).
CREATE TABLE IF NOT EXISTS signup_events (
  id                INTEGER PRIMARY KEY AUTOINCREMENT,
  email             TEXT NOT NULL,
  source            TEXT NOT NULL,   -- 'home' | 'guide'
  slug              TEXT,
  page              TEXT,
  privacy_consent   INTEGER NOT NULL,
  marketing_consent INTEGER NOT NULL,
  consent_version   TEXT NOT NULL,
  created_at        TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_signup_events_email ON signup_events(email);
