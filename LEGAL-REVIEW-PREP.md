# Legal review prep — EffectDraft (for Ahmed's lawyer)

Prepared 2026-12-18. This is a briefing pack, not legal advice. The live
pages are drafts and say so ("Draft under legal review") until a lawyer
signs off; remove that line only after review.

## What exists today (EN + AR)

- Terms: https://effectdraft.com/terms/ and /ar/terms/
- Privacy: https://effectdraft.com/privacy/ and /ar/privacy/
- Refund Policy: https://effectdraft.com/refund/ and /ar/refund/
- Source of truth in code: `TERMS`, `PRIVACY`, `REFUND` in `src3/build.py`.

## Facts the lawyer should work from

- Operator: Ahmed Mahrous Hussein Mahdi, sole proprietor, Egypt.
  Support: support@effectdraft.com. No company number.
- Product: subscription to first-party creative software (19 apps under
  construction, not yet downloadable). Standard $3/month, Pro $7/month.
- Draft AI is an assistant feature inside the apps (generative fill, scene
  search, captions). Plans do not sell standalone AI-model access and do
  not include a third-party marketplace (stated in Terms since 2026-12-18).
  A future "Marketplace" (stock photos/video/music/plugins) is mentioned
  on marketing pages — lawyer + payment provider must decide how/if that
  is sold before it launches.
- Trial: Standard only, 7 days, verified account + explicit confirmation +
  payment method via Paddle Checkout; auto-charges $3/month after day 7
  unless cancelled. One trial per account.
- Cancellation is immediate and final by design: access/downloads/
  activation stop at once, remaining days (incl. trial) are lost, no
  resume. **This is the highest-risk clause** — check it against EU/UK
  consumer withdrawal rights and Egyptian consumer law; the Refund Policy
  already preserves statutory rights, but the "remaining days are gone"
  rule needs explicit sign-off.
- Refunds: requests within 14 days of a charge reviewed case by case;
  statutory EU/UK 14-day withdrawal preserved; access ends on refund.
- Payments: Paddle as merchant of record (application rejected
  2026-12-18 over AI/marketplace classification; appeal sent). If Paddle
  stays rejected, Terms/Privacy/Refund must name the replacement provider
  before any payment goes live.
- Accounts: email+password or Google; age floor stated as 13 (16 where
  law requires). Device activation limit 2. Ban with stated reason.
- Data: account, waitlist, download log, security log (IP/browser/device/
  approx. city, 90 days, admin-only), avatar. Processors: Cloudflare,
  Resend (email), Paddle, Google (optional sign-in). Egypt PDPL 151/2020
  and GDPR referenced. Data export + account deletion in-product.
- Marketing email: waitlist/news only with signup + unsubscribe;
  "important update" service emails to verified users are separate.
- Fonts: Draft Fonts families under each family's licence; font files may
  not be redistributed. Each app will ship its own licence/EULA — not yet
  written; lawyer should draft the app licence before installers ship.
- Marketing claims to verify before launch: "100 GB cloud files",
  monthly Draft AI credits, app feature lists, screenshots of unreleased
  apps, "licensed in a click" stock claim.

## Questions for the lawyer

1. Immediate-final cancellation + lost remaining days: enforceable for
   EU/UK/EG consumers, or must access run to period end / pro-rata refund?
2. Trial auto-charge: is the confirmation popup + email reminder flow
   (3 days and 1 day before) sufficient consent under EU/UK/US rules?
3. Age floor 13/16 and parental consent wording.
4. Governing law Egypt + consumer-protection carve-out: keep or change?
5. Liability cap / "as is" wording for a paid consumer subscription.
6. AI features: disclosure that outputs may be generated, ownership of
   outputs, and any sub-processor that will process user files for
   Draft AI once it runs (none named yet — must be added before launch).
7. Marketplace/stock/plugins and font licensing: what licences and
   seller terms are needed if third-party content is ever sold?
8. Sole-proprietor exposure in Egypt for a global subscription product;
   is a company needed before charging?
9. Arabic texts are translations of the English; which language governs
   if they differ? (Currently unstated — decide and add.)

## After sign-off

- Update the three pages (EN+AR) in `src3/build.py`, bump "Last updated",
  remove "Draft under legal review", rebuild + deploy, and email account
  holders about important changes (Terms already promise this).

## Owner decision 2026-12-18
Ahmed decided: no lawyer; finalize the pages as-is and replace Paddle.
Done same day: draft line removed, legal pages no longer name Paddle
(generic "payment provider shown at checkout"), mandatory consumer
rights preserved alongside immediate-final cancellation, duplicate/
unauthorised/never-activated charges refunded in full, AI-output
responsibility, 12-month liability cap, English-governs clause,
privacy legal bases/international transfers/billing-record retention.
Deployed version b3be0477; all six legal URLs verified 200 live with
no draft line and no Paddle mention. Plans/checkout pages still name
Paddle in billing code until the replacement provider is chosen.
