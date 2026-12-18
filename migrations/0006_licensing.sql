-- Activation / licensing for the C++ desktop apps.
CREATE TABLE IF NOT EXISTS devices (
  id TEXT PRIMARY KEY,               -- uuid of this activation row
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  device_hash TEXT NOT NULL,         -- sha256(client-generated device uuid)
  name TEXT, platform TEXT, app_id TEXT, app_version TEXT,
  refresh_hash TEXT,                 -- sha256(rotating refresh token), null when revoked
  created_at TEXT NOT NULL, last_seen_at TEXT NOT NULL, revoked_at TEXT
);
CREATE UNIQUE INDEX IF NOT EXISTS idx_devices_user_device ON devices(user_id, device_hash);
CREATE INDEX IF NOT EXISTS idx_devices_user ON devices(user_id, revoked_at);
CREATE TABLE IF NOT EXISTS device_codes (
  code_hash TEXT PRIMARY KEY,        -- sha256(short user code, e.g. ABCD-2345)
  device_code_hash TEXT NOT NULL,    -- sha256(long secret the app polls with)
  device_hash TEXT NOT NULL, name TEXT, platform TEXT, app_id TEXT, app_version TEXT,
  user_id TEXT,                     -- set when the user approves in the browser
  created_at TEXT NOT NULL, expires_at TEXT NOT NULL, used_at TEXT
);
