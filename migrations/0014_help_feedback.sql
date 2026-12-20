-- Help center article feedback (SUBDOMAINS.md 3.1)
CREATE TABLE IF NOT EXISTS help_feedback (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  article TEXT NOT NULL,
  lang TEXT NOT NULL,
  helpful INTEGER NOT NULL,
  created_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_help_feedback_article ON help_feedback(article, created_at);
