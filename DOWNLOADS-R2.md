# EffectDraft downloads — cloud storage (R2)

## Decision
Cloudflare **R2** is the right store: private bucket, zero egress fees, served
through the existing Worker so only signed-in users with an active subscription
can download, straight from Cloudflare's edge (fast, resumable via Range).
Free tier: 10 GB-month storage, 1M writes, 10M reads/month, egress always $0.
Beyond that: $0.015/GB-month storage, egress still $0.

Alternatives rejected:
- GitHub Releases: free and fast, but public links — anyone could download
  without subscribing; breaks the subscription gate.
- Workers Static Assets / KV: 25 MB per-file limit, too small for installers.
- Backblaze B2 / Supabase: extra account, egress caps/fees, slower path than
  the Cloudflare edge the site already runs on.

## Status (2026-12-18)
R2 enabled by Ahmed. Bucket `effectdraft-downloads` created (Standard,
private, no public r2.dev), bound as `DOWNLOADS` in `wrangler.jsonc`,
deployed version `7eee1774`. Remote put/get/delete healthcheck verified;
unauthenticated download redirects to sign-in. Remaining: upload real
installers + `releases/latest.json` at launch (no fake files).

## Upload steps
1. Binding is live in `wrangler.jsonc`:
   `"r2_buckets": [{ "binding": "DOWNLOADS", "bucket_name": "effectdraft-downloads" }]`
2. Upload installers (versioned keys):
   ```
   wrangler r2 object put effectdraft-downloads/releases/<version>/EffectDraftSuite-win.exe --file <path> --remote
   wrangler r2 object put effectdraft-downloads/releases/<version>/EffectDraftSuite-mac.dmg --file <path> --remote
   ```
3. Point latest at them — upload `releases/latest.json`:
   ```json
   {"win":{"key":"releases/<version>/EffectDraftSuite-win.exe","filename":"EffectDraftSuite-win.exe","version":"<version>","sha256":"<hex>"},
    "mac":{"key":"releases/<version>/EffectDraftSuite-mac.dmg","filename":"EffectDraftSuite-mac.dmg","version":"<version>","sha256":"<hex>"}}
   ```
   New versions then ship by uploading files + latest.json only, no redeploy.
4. Full clean build + `wrangler deploy`, verify a subscribed test account
   downloads (200/206 range, attachment filename) and a non-subscriber gets 403.

## Already live in code
- `GET/HEAD /api/download/mac|win` and `https://get.effectdraft.com/mac|win`
  → sign-in + active-subscription gate → streams the file as an attachment
  (Content-Length, ETag, Accept-Ranges/resume, version + SHA-256 headers).
- Until the bucket exists it returns 503 `not_yet` ("Downloads open at launch")
  after the subscription check — no fake files.
- Downloads are logged once per download in `downloads_log`.

## Sizing >20 GB
R2 has no size cap: first 10 GB free, then $0.015/GB-month, egress $0.
20 GB ≈ $0.15/mo, 50 GB ≈ $0.60/mo, 100 GB ≈ $1.35/mo, 500 GB ≈ $7.35/mo.
No free private alternative beats that at >20 GB with a subscription gate
(GitHub Releases is free but public; Oracle Always Free object storage is
20 GB and needs a card + a second cloud). Keep only the latest 2 versions
per program in the bucket to stay near-free.

## Adobe-like method (Creative Cloud model)
Adobe does not ship one huge installer from the website: you download a small
manager app, sign in, and it installs/updates each program from the cloud.
EffectDraft equivalent, in order:
1. Now: website Download button → direct installer from R2 (this flow).
2. Next: small EffectDraft Manager (C++, reuses licensing/) — sign in once,
   reads `releases/latest.json`, downloads each program with resume (Range),
   verifies SHA-256, installs, and shows Update when the manifest version
   changes. Subscription expiry stops installs/updates, same gate as web.
3. Later: per-file/delta updates (only changed files) once programs are big.
