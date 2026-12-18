-- Owner ban/unban: a banned account cannot sign in or use the site.
-- ban_reason is shown to the user (sign-in message + email) and in the admin console.
ALTER TABLE users ADD COLUMN banned_at TEXT;
ALTER TABLE users ADD COLUMN ban_reason TEXT;
