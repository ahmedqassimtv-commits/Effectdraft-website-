-- Owner broadcast emails (important updates / opted-in news).
-- A broadcast row is claimed before sending; deliveries are unique per
-- broadcast+email so a retry with the same broadcast id cannot resend.
CREATE TABLE IF NOT EXISTS broadcasts (
  id TEXT PRIMARY KEY,
  audience TEXT NOT NULL,             -- test | opted_in | all_users
  subject_ar TEXT NOT NULL,
  subject_en TEXT NOT NULL,
  title_ar TEXT NOT NULL,
  title_en TEXT NOT NULL,
  message_ar TEXT NOT NULL,
  message_en TEXT NOT NULL,
  cta_label_ar TEXT,
  cta_label_en TEXT,
  cta_url TEXT,
  status TEXT NOT NULL,               -- sending | sent | partial | failed
  recipient_count INTEGER NOT NULL DEFAULT 0,
  sent_count INTEGER NOT NULL DEFAULT 0,
  failed_count INTEGER NOT NULL DEFAULT 0,
  created_by TEXT NOT NULL,
  created_at TEXT NOT NULL,
  sent_at TEXT
);
CREATE TABLE IF NOT EXISTS broadcast_deliveries (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  broadcast_id TEXT NOT NULL REFERENCES broadcasts(id) ON DELETE CASCADE,
  user_id TEXT,
  email TEXT NOT NULL,
  lang TEXT NOT NULL DEFAULT 'en',
  status TEXT NOT NULL,               -- sent | failed
  error TEXT,
  sent_at TEXT NOT NULL,
  UNIQUE(broadcast_id, email)
);
CREATE INDEX IF NOT EXISTS idx_broadcasts_created ON broadcasts(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_broadcast_deliveries_broadcast ON broadcast_deliveries(broadcast_id, status);
