-- The owner's publishing desk (src/social.js): the linked networks, the posts, and what happened to each post on each network.
CREATE TABLE IF NOT EXISTS social_links (
  app TEXT PRIMARY KEY,               -- meta | threads | linkedin | youtube
  client_id TEXT NOT NULL,
  secret TEXT NOT NULL,               -- AES-GCM, as are the tokens
  tokens TEXT,
  names TEXT,                         -- JSON: { network: the account's name }
  expires_at TEXT,
  linked_at TEXT
);
CREATE TABLE IF NOT EXISTS social_states (state TEXT PRIMARY KEY, app TEXT NOT NULL, until TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS social_posts (
  id TEXT PRIMARY KEY,
  title TEXT NOT NULL DEFAULT '',
  text TEXT NOT NULL,
  media TEXT,                         -- <id>.jpg | <id>.mp4 in R2 under social/
  publish_at TEXT NOT NULL,
  created_at TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS social_targets (
  post_id TEXT NOT NULL REFERENCES social_posts(id) ON DELETE CASCADE,
  network TEXT NOT NULL,
  status TEXT NOT NULL,               -- waiting | sending | processing | manual | sent | failed
  remote TEXT,                        -- the container while it is processed, then the post's id
  link TEXT,
  error TEXT,
  updated_at TEXT NOT NULL,
  PRIMARY KEY (post_id, network)
);
CREATE INDEX IF NOT EXISTS idx_social_posts_at ON social_posts(publish_at DESC);
CREATE INDEX IF NOT EXISTS idx_social_targets_status ON social_targets(status);
