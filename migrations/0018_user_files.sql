-- Per-user cloud storage (owner decision 2026-12-21): metadata in D1,
-- bytes in R2 under users/<user_id>/<file_id>/... (DOWNLOADS bucket, or a
-- dedicated CLOUD bucket if that binding is added before launch).
-- Quota (500 MB/user, 100 MB/file) is enforced in src/worker.js; the row is
-- inserted atomically against the quota before the R2 upload starts, so the
-- row itself is the quota reservation. updated_at tracks rename/star/replace.
CREATE TABLE IF NOT EXISTS user_files (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  size INTEGER NOT NULL CHECK (size >= 0),
  mime TEXT NOT NULL,
  r2_key TEXT NOT NULL UNIQUE,
  starred INTEGER NOT NULL DEFAULT 0 CHECK (starred IN (0, 1)),
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_user_files_user ON user_files(user_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_user_files_user_starred ON user_files(user_id, starred, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_user_files_user_mime ON user_files(user_id, mime, created_at DESC);
