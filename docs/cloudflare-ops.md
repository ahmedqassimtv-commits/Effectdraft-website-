# Cloudflare ops — current state and owner steps

Updated 2026-12-22 to match reality (web app addresses). Nothing here changes design or
removes anything. Secrets go only through `wrangler secret put` or
GitHub Secrets — never in the repo.

## 1) Automatic deploy — live and proven

The workflows are pasted, the secrets are set, and automatic deploy
works:

- `.github/workflows/deploy.yml` — every push to `main`: `npm ci` →
  `npm run build` → `node --check src/worker.js` → `wrangler deploy`.
  One run at a time (`concurrency: deploy-main`, queued, never
  cancelled mid-deploy), so the 17 Dec overlapping-build `dist` race
  cannot repeat.
- `.github/workflows/pr-check.yml` — every PR: build + `node --check`
  only, no deploy.
- Secrets `CLOUDFLARE_API_TOKEN` (Workers Scripts / D1 / Workers R2
  Storage Edit only, this account only) and `CLOUDFLARE_ACCOUNT_ID`
  are set in GitHub repository Secrets.
- `package-lock.json` is committed, so `npm ci` and the npm cache work.
- Actions are upgraded to v7 (`actions/checkout@v7`,
  `actions/setup-node@v7`, `actions/setup-python@v7`); the Node 20
  deprecated warning is gone.
- Proven runs: deploy #2 succeeded (first automatic deploy from
  `main`), and deploy #4 succeeded after the v7 upgrade. Any merge to
  `main` now publishes by itself.
- The repository is **Public** by the owner's decision: the included
  GitHub Actions minutes for private repos ran out for the month, and
  Actions is free for public repos, so deploys never wait on billing.

Note: Workers Builds auto-deploy was already connected before this
workflow existed. Keep only one deploy path long-term to avoid races:
the GitHub workflow (it builds and checks first), and disconnect
Workers Builds in Cloudflare → Workers & Pages → effectdraft-site →
Settings → Builds.

## 2) D1 migrations

Checked 2026-12-21: `wrangler d1 migrations list effectdraft-db --remote`
→ "No migrations to apply!" — all 17 migrations (0001–0017) are applied
to the real database. Nothing pending.

## 3) Payments — cancelled, site is free with an account

Owner decision 2026-12-21: **EffectDraft is completely free; the only
condition is signing in.** `FREE = true` in `src/worker.js` (PR #27,
merged). There is no payment and no checkout:
`checkout.effectdraft.com` redirects to `/plans/`, and `/plans/` says
"Free. Every app." with no prices.

All Paddle items are closed: no Paddle secrets, no sandbox, no appeal,
and the earlier "lawyer before payments" question is moot because
there are no payments. The payment code was not removed by this ops
work; the free-with-account conversion was done in its own PR.

## 4) Downloads / R2 (launch time)

Bucket `effectdraft-downloads` is bound as `DOWNLOADS`. At launch, with
real installers only (never fake files):

```bash
scripts/upload-release.sh 1.0 EffectDraftSuite-win.exe EffectDraftSuite-mac.dmg
```

It refuses missing/empty files, uploads each installer to
`releases/<version>/…`, computes SHA-256 per file, and writes
`releases/latest.json` in the format `src/worker.js` reads. New
versions then ship by upload only, no redeploy.

## 5) Security rules (owner activates, optional)

Rate limiting text is ready; activation is the owner's choice, as a
second layer over the in-code limits. Cloudflare dashboard →
effectdraft.com → Security → WAF → Rate limiting rules → Create rule
(free plan allows one rule):

- Name: `api-auth`
- If incoming requests match: URI Path starts with `/api/auth/`
- Rate: 20 requests per 1 minute, per IP
- Action: Block, duration 10 minutes

(The earlier draft also covered `/api/billing/`; with payments
cancelled that part is no longer needed. An older rule from 17 Dec
already covers `/api/auth/` and the waitlist.)

Bot Fight Mode: verified ON via API (`fight_mode: true`) on
2026-12-21, and a test POST reached the Worker (HTTP 400 from the app,
no bot challenge), so normal sign-in and API paths are not blocked.

Crons: `0 9 * * *` and `*/5 * * * *` are in `wrangler.jsonc`, and
`/api/status` shows site/account/downloads/email up with `checked_at`
within the last 5 minutes — the 5-minute status cron is filling
`status_checks`.

## 6) DNSSEC — closed

Done and verified 2026-12-21: the DS record is published at Northwest
(key tag 2371, algorithm 13, digest type 2, matching Cloudflare), and
independent resolvers (Google and Cloudflare DoH) return it with
`AD=true`, so validation succeeds. Nothing is pending with the owner.
(Note: `dig` from some sandboxes returns REFUSED and can look empty;
that is the sandbox resolver, not the record.)

## 7) Merged PRs and live pages

Merged to `main` on 2026-12-21 with the owner's approval and live:

- PR #24 — honest status content; `/suite/` shows "Included with
  every EffectDraft plan · opens at launch".
- PR #26 — web account interface (Home / Apps / Files / Create /
  Discover under `account.effectdraft.com`, `effectdraft.com/create`).
- PR #27 — free with an account (`FREE = true`), payment and checkout
  removed from the user path, `checkout.effectdraft.com` → `/plans/`.

Web app addresses (22 Dec 2026, PRs #40–#43, owner-approved merges):
each web program has one fixed address served by the same Worker via
`custom_domain` routes in `wrangler.jsonc` and `APP_HOSTS` in
`src/worker.js` — `pdf.effectdraft.com` (PDFDraft),
`ai.effectdraft.com` (Draft AI), `quick.effectdraft.com`
(QuickDraft, editor at `/editor`), `foto.effectdraft.com`
(FotoDraft); Arabic under `/ar`. Signed-out visitors sign in and
return to the same program (fixed allowlist names only, never a free
URL). Site links point at these addresses; the old paths keep
working with no redirect. `www.effectdraft.com` 301-redirects to
the apex with path and query kept.

## Appendix: workflow files (as live on main)

These are already on `main`; kept here as the reference copy. The
Muse GitHub App has no `workflows` permission (403 on push, verified
2026-12-21), so workflow edits are pasted by the owner in his browser.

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
      - uses: actions/checkout@v7
      - uses: actions/setup-node@v7
        with:
          node-version: 22
          cache: npm
      - uses: actions/setup-python@v7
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
      - uses: actions/checkout@v7
      - uses: actions/setup-node@v7
        with:
          node-version: 22
          cache: npm
      - uses: actions/setup-python@v7
        with:
          python-version: "3.12"
      - run: npm ci
      - run: npm run build
      - run: node --check src/worker.js
```
