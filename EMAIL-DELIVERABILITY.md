# EffectDraft email deliverability / notifications (2026-12-18)

## Diagnosis (live Gmail evidence, ahmedqassimtv@gmail.com)
- Authentication all PASS: DKIM `header.i=@effectdraft.com` (resend selector),
  SPF pass via `rsend.effectdraft.com`, DMARC pass (p=quarantine).
- DNS: DKIM TXT `resend._domainkey`, Resend Forge CNAMEs `send`/`rsend`,
  DMARC `_dmarc` p=reject; sp=reject; fo=1 + rua support@ (2026-12-18), SPF -all, BIMI record present,
  root SPF is Northwest mailbox only (correct — Resend SPF lives on the
  return-path subdomain, do not add amazonses include to root).
- Categories in Gmail: sign-in alert = CATEGORY_PERSONAL (Primary) + IMPORTANT;
  welcome + billing = CATEGORY_UPDATES + IMPORTANT.
- Gmail app notifications by default fire for Primary / high-priority only,
  so Updates mail arrives silently. That is why site mail seemed to have
  no notification while other mail did. No sender can force a notification
  or Primary placement; it is Gmail's classification + the user's settings.

## Fixes deployed (version 5760b37e)
- Waitlist/news email now carries RFC 8058 one-click unsubscribe headers
  (`List-Unsubscribe` + `List-Unsubscribe-Post`), same as broadcast.
  Transactional mail (codes, sign-in, billing, ban) deliberately has none.
- `/api/waitlist/unsubscribe` accepts POST one-click (form data, no Origin)
  with the same signed-token check; verified live (invalid token -> 400
  token, not 415).
- Resend tags per category for monitoring.
- TLS-RPT record added: `_smtp._tls` TXT
  `v=TLSRPTv1; rua=mailto:support@effectdraft.com`.

## To get notifications for every EffectDraft email (user-side, one time)
1. Gmail app > Settings > ahmedqassimtv@gmail.com > Notifications > All, or
2. Desktop filter: https://mail.google.com/mail/u/0/#settings/filters
   Create filter from `email@effectdraft.com` -> Always mark important,
   Categorize as Primary, Never send to Spam. Adding the sender to Google
   Contacts also helps Primary placement over time.
