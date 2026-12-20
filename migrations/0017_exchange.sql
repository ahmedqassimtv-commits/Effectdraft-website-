-- Exchange (exchange.effectdraft.com), owner decision 2026-12-20.
-- Add-on store structure only: no payment provider is configured, so there
-- are no prices in use yet. price_* columns exist for the future checkout
-- and stay NULL until the owner settles a payment provider.
-- Submissions are metadata only (no file upload) and stay 'pending' until
-- the owner approves them; only 'approved' listings are public.
CREATE TABLE IF NOT EXISTS exchange_listings (
  id TEXT PRIMARY KEY,
  slug TEXT NOT NULL UNIQUE,
  developer_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  tagline TEXT NOT NULL DEFAULT '',
  description TEXT NOT NULL,
  category TEXT NOT NULL,                     -- effects|templates|presets|panels|scripts|assets
  app TEXT NOT NULL,                          -- app slug or 'all'
  version TEXT NOT NULL DEFAULT '',
  website TEXT NOT NULL DEFAULT '',
  status TEXT NOT NULL DEFAULT 'pending',     -- pending|approved|rejected|hidden
  price_amount_cents INTEGER,                 -- NULL until payments open
  price_currency TEXT,                        -- NULL until payments open
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  reviewed_by TEXT REFERENCES users(id),
  reviewed_at TEXT
);
CREATE INDEX IF NOT EXISTS idx_exchange_listings_status ON exchange_listings(status, category, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_exchange_listings_developer ON exchange_listings(developer_id, created_at DESC);
