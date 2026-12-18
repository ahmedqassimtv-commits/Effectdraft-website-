-- No fixed 30-day period: actual granted/Paddle period length in days.
-- Trial remains exactly 7 days (plan_period_days=7 while trialing).
ALTER TABLE users ADD COLUMN plan_period_days INTEGER;
