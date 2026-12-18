-- Security log for signups/logins, shown only in the admin dashboard.
-- Parsed device/browser + IP + coarse location; retained 90 days (pruned on insert).
CREATE TABLE IF NOT EXISTS auth_events (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  kind TEXT NOT NULL,             -- signup | signin | verify
  method TEXT,                    -- email | google | apple | microsoft
  ip TEXT,
  device_type TEXT,               -- Mobile | Tablet | Desktop
  device TEXT,                    -- e.g. SM-S918B, iPhone, Windows PC
  os TEXT,
  browser TEXT,
  country TEXT,
  city TEXT,
  created_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_auth_events_user ON auth_events(user_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_auth_events_created ON auth_events(created_at DESC);
