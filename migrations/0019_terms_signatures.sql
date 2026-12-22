-- The agreement a person signs at their first sign-in (owner decision 2026-12-22): which version of the terms, when,
-- and either the drawn signature (JSON strokes, never an image file) or the name they typed. Deleted with the account.
CREATE TABLE IF NOT EXISTS terms_signatures (
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  version TEXT NOT NULL,
  signed_name TEXT,
  signature TEXT,
  lang TEXT NOT NULL DEFAULT 'en',
  signed_at TEXT NOT NULL,
  PRIMARY KEY (user_id, version),
  CHECK (signed_name IS NOT NULL OR signature IS NOT NULL)
);
