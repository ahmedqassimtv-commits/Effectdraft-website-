-- Sign-in security: where each session is, passkeys, the second step, recovery codes, and sign-ups that wait for
-- their email code. Safe to apply before or after the code that uses it.
ALTER TABLE sessions ADD COLUMN device TEXT;
ALTER TABLE sessions ADD COLUMN browser TEXT;
ALTER TABLE sessions ADD COLUMN os TEXT;
ALTER TABLE sessions ADD COLUMN place TEXT;
ALTER TABLE sessions ADD COLUMN method TEXT;
ALTER TABLE sessions ADD COLUMN last_seen_at TEXT;
ALTER TABLE sessions ADD COLUMN proved_at TEXT;          -- when this session last proved who it is (step-up)
ALTER TABLE users ADD COLUMN two_step INTEGER NOT NULL DEFAULT 0;
CREATE TABLE IF NOT EXISTS passkeys (
  id TEXT PRIMARY KEY,                                   -- credential id, base64url
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  public_key TEXT NOT NULL,                              -- COSE public key, base64url. Nothing here can sign in on its own.
  counter INTEGER NOT NULL DEFAULT 0,
  transports TEXT,
  name TEXT NOT NULL,
  synced INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL,
  last_used_at TEXT
);
CREATE INDEX IF NOT EXISTS idx_passkeys_user ON passkeys(user_id);
CREATE TABLE IF NOT EXISTS auth_challenges (
  ticket_hash TEXT PRIMARY KEY,                          -- of the HttpOnly cookie that belongs to this browser
  kind TEXT NOT NULL,                                    -- signin | step | add | prove
  user_id TEXT REFERENCES users(id) ON DELETE CASCADE,
  challenge TEXT NOT NULL,
  data TEXT,
  expires_at TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS recovery_codes (
  code_hash TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  used_at TEXT
);
CREATE INDEX IF NOT EXISTS idx_recovery_user ON recovery_codes(user_id);
CREATE TABLE IF NOT EXISTS pending_signups (
  secret_hash TEXT PRIMARY KEY,                          -- of the HttpOnly cookie of the browser that signed up
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  password_hash TEXT NOT NULL,
  expires_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_pending_user ON pending_signups(user_id);
