-- Community forum (community.effectdraft.com), owner decision 2026-12-20.
-- Questions/answers per app, votes, reports, moderation bans.
-- The cross-subdomain handoff token reuses email_tokens
-- (kind='community-handoff', hashed, single-use, 5 minutes); no new token table.
CREATE TABLE IF NOT EXISTS forum_threads (
  id TEXT PRIMARY KEY,
  app TEXT NOT NULL,
  author_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  body TEXT NOT NULL,
  lang TEXT NOT NULL DEFAULT 'en',
  status TEXT NOT NULL DEFAULT 'open',        -- open | answered | closed
  accepted_post_id TEXT,
  hidden_at TEXT,
  hidden_by TEXT REFERENCES users(id),
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  last_post_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_forum_threads_app ON forum_threads(app, last_post_at DESC);
CREATE INDEX IF NOT EXISTS idx_forum_threads_author ON forum_threads(author_id, created_at DESC);

CREATE TABLE IF NOT EXISTS forum_posts (
  id TEXT PRIMARY KEY,
  thread_id TEXT NOT NULL REFERENCES forum_threads(id) ON DELETE CASCADE,
  author_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  body TEXT NOT NULL,
  hidden_at TEXT,
  hidden_by TEXT REFERENCES users(id),
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_forum_posts_thread ON forum_posts(thread_id, created_at);
CREATE INDEX IF NOT EXISTS idx_forum_posts_author ON forum_posts(author_id, created_at DESC);

CREATE TABLE IF NOT EXISTS forum_votes (
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  target_type TEXT NOT NULL,                  -- thread | post
  target_id TEXT NOT NULL,
  value INTEGER NOT NULL,                     -- 1 | -1
  created_at TEXT NOT NULL,
  PRIMARY KEY (user_id, target_type, target_id)
);
CREATE INDEX IF NOT EXISTS idx_forum_votes_target ON forum_votes(target_type, target_id);

CREATE TABLE IF NOT EXISTS forum_reports (
  id TEXT PRIMARY KEY,
  reporter_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  target_type TEXT NOT NULL,                  -- thread | post
  target_id TEXT NOT NULL,
  reason TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'open',        -- open | resolved
  created_at TEXT NOT NULL,
  resolved_by TEXT REFERENCES users(id),
  resolved_at TEXT
);
CREATE INDEX IF NOT EXISTS idx_forum_reports_status ON forum_reports(status, created_at DESC);

CREATE TABLE IF NOT EXISTS forum_bans (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  banned_by TEXT NOT NULL REFERENCES users(id),
  reason TEXT NOT NULL,
  expires_at TEXT,                            -- NULL = permanent
  created_at TEXT NOT NULL,
  lifted_by TEXT REFERENCES users(id),
  lifted_at TEXT
);
CREATE INDEX IF NOT EXISTS idx_forum_bans_user ON forum_bans(user_id, lifted_at, expires_at);
