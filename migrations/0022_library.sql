-- What people give to Draft Fonts and AssetDraft (owner, 23 Dec 2026). Nothing is public until the owner has looked at it.
-- The files are in R2 under library/<id>/<n>; n 0 to 17 are the files themselves, 90 the cover, 91 the small preview.
CREATE TABLE IF NOT EXISTS library_items (
  id TEXT PRIMARY KEY,
  kind TEXT NOT NULL CHECK (kind IN ('font', 'asset')),
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  meta TEXT NOT NULL,                         -- JSON, cleaned by src/library.js
  status TEXT NOT NULL DEFAULT 'draft',       -- draft|pending|approved|rejected
  note TEXT NOT NULL DEFAULT '',              -- what the owner said when it was not accepted
  downloads INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_library_status ON library_items(kind, status, updated_at DESC);
CREATE INDEX IF NOT EXISTS idx_library_user ON library_items(user_id, created_at DESC);
CREATE TABLE IF NOT EXISTS library_files (
  item_id TEXT NOT NULL REFERENCES library_items(id) ON DELETE CASCADE,
  n INTEGER NOT NULL,
  name TEXT NOT NULL,
  mime TEXT NOT NULL,
  size INTEGER NOT NULL,
  PRIMARY KEY (item_id, n)
);
