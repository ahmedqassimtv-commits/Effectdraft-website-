# Cloudflare ops — owner steps and prepared rules

Prepared 2026-12-21. Nothing here changes design or removes anything.
Secrets go only through `wrangler secret put` or GitHub Secrets — never in the repo.

## 1) Automatic deploy (owner: create the token once)

The workflows are in `.github/workflows/`:

- `deploy.yml` — every push to `main`: `npm ci` → `npm run build` →
  `node --check src/worker.js` → `wrangler deploy`. One run at a time
  (`concurrency: deploy-main`, queued, never cancelled mid-deploy), so the
  17 Dec overlapping-build `dist` race cannot repeat.
- `pr-check.yml` — every PR: build + `node --check` only, no deploy.

Owner steps (exact):

1. Cloudflare dashboard → My Profile → API Tokens → Create Token → Custom token.
   Permissions, nothing more:
   - Account · Workers Scripts · Edit
   - Account · D1 · Edit
   - Account · Workers R2 Storage · Edit
   Account resources: include only this account. No zone/DNS permissions.
2. GitHub repo `Effectdraft-website-` → Settings → Secrets and variables →
   Actions → New repository secret:
   - `CLOUDFLARE_API_TOKEN` = the token from step 1
   - `CLOUDFLARE_ACCOUNT_ID` = the account ID shown on the Cloudflare
     dashboard Workers overview page
3. Merge the PR that adds the workflows, then push anything to `main` (or
   re-run the workflow) and confirm the `deploy` run is green and
   https://effectdraft.com still answers.

Until the two secrets exist, `deploy.yml` will fail at the deploy step only;
build and check still run. Workers Builds auto-deploy (already connected)
keeps working meanwhile — once the GitHub workflow is proven green, disable
one of the two deploy paths so they never race: keep the GitHub workflow
(it builds and checks first) and disconnect Workers Builds in
Cloudflare → Workers & Pages → effectdraft-site → Settings → Builds.

## 2) D1 migrations

Checked 2026-12-21: `wrangler d1 migrations list effectdraft-db --remote`
→ "No migrations to apply!" — all 17 migrations (0001–0017) are applied to
the real database. Nothing pending, nothing applied by this change.

## 3) Paddle (owner decision, not enabled)

`/api/status` reports `payments: not_enabled`. The Paddle application was
rejected 2026-12-18 and the appeal is still open. No payment is opened by
this change, and no secret is created without values from the owner.

When Paddle accepts, owner sets these secrets (sandbox first), each with
`wrangler secret put <NAME>` from the repo root, never in a file:

- `PADDLE_ENVIRONMENT` = `sandbox`
- `PADDLE_API_KEY`
- `PADDLE_WEBHOOK_SECRET`
- `PADDLE_CLIENT_TOKEN`
- `PADDLE_PRICE_STANDARD`
- `PADDLE_PRICE_PRO`
- `PADDLE_TRIAL_PRICE_STANDARD`

Then test in sandbox, in order: subscribe, trial start, renewal, failed
payment, cancel — confirming each webhook lands in `paddle_events` — and
write the report before any live switch (`PADDLE_ENVIRONMENT=live` + live
keys). Note the open conflict for the owner to decide: the task said do not
open real payments before a lawyer approves the "cancel is immediate and
final" clause, but the owner previously decided "مفيش محامي" (no lawyer).
Real payments stay closed until the owner resolves that either way.

## 4) Downloads / R2 (launch time)

Bucket `effectdraft-downloads` is bound as `DOWNLOADS`. At launch, with real
installers only (never fake files):

```bash
scripts/upload-release.sh 1.0 EffectDraftSuite-win.exe EffectDraftSuite-mac.dmg
```

It refuses missing/empty files, uploads each installer to
`releases/<version>/…`, computes SHA-256 per file, and writes
`releases/latest.json` in the format `src/worker.js` reads. New versions
then ship by upload only, no redeploy.

## 5) Security rules (owner activates in dashboard)

Rate limiting, as a second layer over the in-code limits. Cloudflare
dashboard → effectdraft.com → Security → WAF → Rate limiting rules →
Create rule (free plan allows one rule; combine both paths in one rule):

- Name: `api-auth-billing`
- If incoming requests match: URI Path starts with `/api/auth/`
  OR URI Path starts with `/api/billing/`
- AND URI Path does not equal `/api/billing/webhook`
  (Paddle must never be rate-limited)
- Rate: 20 requests per 1 minute, per IP
- Action: Block, duration 10 minutes

Bot Fight Mode: verified ON via API (`fight_mode: true`) on 2026-12-21,
and a test POST to `/api/billing/webhook` reached the Worker (HTTP 400
from the app, no bot challenge). That proves the path is not blocked for a
plain client; the real Paddle webhook is only proven once sandbox events
arrive (section 3). If a sandbox webhook ever gets a 403/challenge, add a
WAF custom rule: skip Bot Fight Mode when URI Path equals
`/api/billing/webhook`.

Crons: `0 9 * * *` and `*/5 * * * *` are in `wrangler.jsonc`, and
`/api/status` on 2026-12-21 showed `checked_at` within the last 5 minutes
for site/account/downloads/email — the 5-minute status cron is filling
`status_checks`. Payments shows `not_enabled` with no check, as expected.

## 6) DNSSEC (owner, registrar side)

Cloudflare side is `active` (key tag 2371, ECDSAP256SHA256). But
`dig DS effectdraft.com +short` returned empty on 2026-12-21 (also via
8.8.8.8 and 1.1.1.1), so the DS record is not visible at the parent —
the Northwest step is still pending or did not stick, despite the earlier
completion note. Owner: Northwest → domain effectdraft.com → DNSSEC →
add DS record with the values Cloudflare shows under
effectdraft.com → DNS → Settings → DNSSEC (key tag 2371, algorithm 13,
digest type 2, digest shown there). Re-check after a few hours:
`dig DS effectdraft.com +short` must return the record.

## 7) PR #24

Open and clean, not merged as of 2026-12-21; live /suite still shows the
old line. After the owner merges it, the deploy workflow (section 1) or a
manual `npm run deploy` publishes it; then verify https://effectdraft.com/suite/
contains "Included with every EffectDraft plan · opens at launch".

## Appendix: workflow files (owner pastes once)

The Muse GitHub App has no `workflows` permission (403 on push, verified
2026-12-21), so these two files cannot be pushed by the agent. Owner:
GitHub repo → Add file → Create new file → paste each path and content
below on branch `ops/cloudflare-deploy` (or `main` after merging the PR).

### `.github/workflows/deploy.yml`

```yaml
name: deploy

on:
  push:
    branches: [main]

# One deploy at a time: queued runs wait instead of racing on dist/
# (the 17 Dec dist corruption came from overlapping builds).
concurrency:
  group: deploy-main
  cancel-in-progress: false

permissions:
  contents: read

jobs:
  deploy:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - uses: actions/setup-node@v4
        with:
          node-version: 22
          cache: npm
      - uses: actions/setup-python@v5
        with:
          python-version: "3.12"
      - run: npm ci
      - run: npm run build
      - run: node --check src/worker.js
      - name: Deploy to Cloudflare
        run: npx wrangler deploy
        env:
          CLOUDFLARE_API_TOKEN: ${{ secrets.CLOUDFLARE_API_TOKEN }}
          CLOUDFLARE_ACCOUNT_ID: ${{ secrets.CLOUDFLARE_ACCOUNT_ID }}
```

### `.github/workflows/pr-check.yml`

```yaml
name: pr-check

on:
  pull_request:

concurrency:
  group: pr-check-${{ github.event.pull_request.number }}
  cancel-in-progress: true

permissions:
  contents: read

jobs:
  build:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - uses: actions/setup-node@v4
        with:
          node-version: 22
          cache: npm
      - uses: actions/setup-python@v5
        with:
          python-version: "3.12"
      - run: npm ci
      - run: npm run build
      - run: node --check src/worker.js
```
