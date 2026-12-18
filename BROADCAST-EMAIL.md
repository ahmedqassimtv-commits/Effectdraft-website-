# EffectDraft broadcast email (owner console)

Live in the owner console: https://effectdraft.com/admin/ → «إرسال تحديث مهم».

## How it works

- Compose subject, title and message in Arabic and English. Each recipient
  gets their account/waitlist language, with the site identity: logo,
  gradient bar, dark card, «تحديث مهم / Important update» badge and a pill
  button. The CTA link must be on an `effectdraft.com` domain.
- **Test (default):** sends only to the owner account
  (`effectdraft@gmail.com`). Use «ابعت تجربة ليّا بس» first, always.
- **Opted-in news:** registered users who turned news on plus waitlist
  people. Every email carries an unsubscribe link (token rotated per send)
  and a `List-Unsubscribe` header. Marketing/news goes here only.
- **All verified users:** verified, non-banned account holders (owner
  excluded). Reserved for genuinely important service updates about the
  account, subscription, security or app access — the owner must tick the
  «important service update» box. The footer explains why they received it
  and links to account news settings.

## Safety

- Owner-only endpoint `POST /api/admin/broadcast`; anyone else gets 404,
  same as the rest of the admin console.
- A real send needs choosing the audience and typing «إرسال» in the
  confirmation dialog; the server also requires `confirm:true`, and
  all-users additionally requires `important:true`.
- Each broadcast id is claimed in D1 (`broadcasts` +
  `broadcast_deliveries`, migration `0013_broadcasts.sql`) before sending,
  so the same id can never be sent twice. Sends go in small batches with a
  pause to respect Resend rate limits; cap is 500 recipients per broadcast.
- Rate limits: 10 test sends/hour, 3 real sends/hour per audience.
- History (audience, sent/failed counts, time) shows in the console.
- A test message is never sent to real users — test audience is the owner
  only, by construction on the server.

## Verified 2026-12-18

- Migration `0013_broadcasts.sql` applied to live D1; audience counts at
  deploy time: all verified users 2, opted-in 5, broadcasts 0.
- Deployed version `c84e8df2-4fa1-4a11-b7f9-eb3127249f52` after a clean
  full build (frontend + worker together, checkout subdomain included).
- Live checks: home/checkout/privacy (EN+AR) 200; `/admin/`,
  `/api/admin/overview` and unauthenticated `POST /api/admin/broadcast`
  all 404.
- No test email was sent by the agent: sending requires the owner's own
  signed-in console session, so the owner presses «ابعت تجربة ليّا بس».
  Preview: `broadcast-email.png` / `broadcast-email.html`.
