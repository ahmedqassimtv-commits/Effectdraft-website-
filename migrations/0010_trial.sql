-- Adobe-style trial + scheduled cancellation.
ALTER TABLE users ADD COLUMN trial_started_at TEXT;
ALTER TABLE users ADD COLUMN trial_ends_at TEXT;
ALTER TABLE users ADD COLUMN cancel_scheduled_at TEXT;
