ALTER TABLE users ADD COLUMN paddle_customer_id TEXT;
ALTER TABLE users ADD COLUMN paddle_subscription_id TEXT;
CREATE TABLE IF NOT EXISTS paddle_events (id TEXT PRIMARY KEY, type TEXT, created_at TEXT);
