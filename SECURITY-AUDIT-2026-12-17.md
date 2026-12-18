# EffectDraft security audit — 2026-12-17

Scope: live headers (effectdraft.com), Worker API (src/worker.js), auth/session, email/DNS posture as previously verified.

## Good
- HTTPS everywhere, HSTS 2 years includeSubDomains preload header (not submitted to preload list).
- CSP: default-src 'self', script-src 'self', object-src 'none', frame-ancestors 'none', base-uri/form-action 'self', upgrade-insecure-requests.
- X-Frame-Options DENY, X-Content-Type-Options nosniff, Referrer-Policy strict-origin-when-cross-origin, Permissions-Policy locks camera/mic/geo/payment/usb, COOP/CORP same-origin.
- Passwords: PBKDF2-HMAC-SHA256, 100k iterations (Workers cap), per-user salt; never stored/logged plain.
- Sessions: 32-byte random token, stored SHA-256 hashed in D1, cookie __Host-ed_session HttpOnly Secure SameSite=Lax Path=/, 30 days; new session per login; password change revokes others.
- CSRF: JSON POST + Origin host check + SameSite=Lax. SQL: prepared statements only.
- Rate limits + lockout on signup/signin/verify/resend/forgot/waitlist; non-revealing auth errors.
- /api/* Cache-Control no-store; account pages noindex/no-store.
- Secrets only in Worker secrets (Resend, Google OAuth), none in code/repo.
- Email: SPF + DKIM (Resend verified), DMARC p=quarantine, BIMI record present (Gmail display needs paid VMC).
- Avatar upload: session+Origin protected, image types only, 400KB cap, resized client-side.
- Google OAuth: state cookie HttpOnly, code exchange server-side.

## Done 2026-12-17 evening (version 3ea7479e)
- Draft Fonts previews self-hosted: all 50 families (542 woff2 subsets, ~19 MB) under
  assets/fonts/preview/ + assets/css/font-previews/<slug>.css (src3/selfhost_preview_fonts.py
  regenerates them). fonts.js/home.js load local CSS only; CSP dropped fonts.googleapis.com
  and fonts.gstatic.com — style-src/font-src are now 'self' only. Verified live.
- Headers: added X-Permitted-Cross-Domain-Policies: none, Origin-Agent-Cluster: ?1,
  Permissions-Policy extended (browsing-topics/display-capture/serial/bluetooth).
  API JSON responses now carry X-Content-Type-Options: nosniff + Referrer-Policy: no-referrer.

## Risks / to do
2. No Turnstile yet on signup/forgot/waitlist (needs owner keys) — rate limits only.
3. Google OAuth consent screen still in testing mode: only listed test users can sign in until published.
4. DNSSEC DS record still pending at Northwest registrar.
5. Privacy/Terms are drafts pending legal review before launch (PDPL/GDPR).
6. R2 downloads not enabled; download endpoint auth-gated and logs, returns not-yet.
7. ed_in flag cookie is readable by design (only a boolean, no data); cached name/avatar in localStorage for instant render — cleared on sign-out, no tokens stored client-side.
8. Microsoft/Apple sign-in not configured (Microsoft cancelled by owner; Apple needs paid developer program).

## Verdict
No critical findings. Main launch blockers: publish Google consent, legal review, Turnstile keys, DNSSEC DS.

## Turnstile 2026-12-17 evening
- Widget created via Cloudflare API for effectdraft.com (managed), secret stored as Worker secret TURNSTILE_SECRET.
- Code wired: signup/forgot/waitlist verify server-side; frontend renders widget; CSP allows challenges.cloudflare.com.
- Deploy pending: concurrent build race corrupted dist during protect.py; do not deploy until a clean build succeeds.
- DNSSEC DS (add at Northwest): key tag 2371, algorithm 13, digest type 2, digest A1E4E7E102DEDAC222B4AC3FD5225E03A3DC376ACA6E22F989C7859E74AF08EC. Status pending.

## Hardening update 2026-12-18 (version 20e54a91)
- Worker-generated pages (/admin, its hidden 404, /activate) and all JSON API
  responses now carry the full header set: HSTS preload, CSP (inline-only for
  those pages, 'none' for API), X-Frame-Options DENY, Permissions-Policy locked
  (payment=() there), COOP/CORP same-origin, nosniff, no-referrer.
- Passwords: PBKDF2-HMAC-SHA256 raised 100k -> 600k (OWASP) via chained
  100k deriveBits rounds (Workers per-call cap); old hashes verify identically
  and are transparently rehashed on successful sign-in/activation.
  Verified live with a temp account: 100k hash upgraded to pbkdf2$600000,
  wrong password still 401, temp account deleted (remaining 0).
- OAuth id_token claims pinned: iss (Google/Apple exact, Microsoft tenant
  pattern), aud == our client id, exp in future, email_verified required
  (Google/Apple) before linking by email.
- Account-lockout DoS softened: tight limit is per email+IP (8/15min),
  per-account cap raised to 40/15min (signin + verify-code).
- Email: DMARC p=quarantine -> p=reject; sp=reject; fo=1 (rua kept),
  SPF ~all -> -all. Verified propagated via Google DNS. Resend DKIM +
  relaxed alignment still passes; Northwest postal include kept in SPF.
- Remaining by design/owner: Google 2FA on owner account (Ahmed), static
  CSP payment=* for future checkout iframe, session cookie on
  .effectdraft.com (needed across subdomains, SameSite=Lax + Origin CSRF),
  payment provider + installers deferred until programs are ready.
