# EffectDraft monthly billing (Paddle)

Plans: **Standard $3/month**, **Pro $7/month** (USD, monthly recurring).
Ready and deployed. No fake payment: checkout returns 503 until Paddle
keys/prices exist (`/api/billing/status` shows `configured:false`).

## Owner setup in Paddle (sandbox first, then live)
1. Create the Paddle account (Egypt is supported as a seller country) and
   submit the website for approval: effectdraft.com
   (Paddle > My account > Settings > Website approval).
2. Catalog > Products: create "EffectDraft Standard" and "EffectDraft Pro",
   each with a monthly recurring price: Standard **$3**, Pro **$7**.
   Copy the two price IDs (`pri_...`). Then create a second monthly price on
   the **Standard product only** for the trial: same $3 amount, `trial_period`
   7 days (`{interval:'day',frequency:7}`), payment method required (do NOT set
   `requires_payment_method:false`). **Pro has no free trial** — do not create
   a Pro trial price. Copy the one Standard trial price ID too.
3. Checkout > Checkout settings: set the **default payment link** to
   `https://checkout.effectdraft.com/` (the dedicated checkout page loads
   Paddle.js and opens checkout automatically from the `_ptxn` payment link;
   Arabic transactions use `https://checkout.effectdraft.com/ar/`).
4. Developer tools > Authentication: create an API key and a client-side
   token. Developer tools > Notifications: add a destination
   `https://effectdraft.com/api/billing/webhook` subscribed to
   `subscription.*` and `transaction.completed` + `transaction.payment_failed`;
   copy its secret key (`pdl_ntfset_...`).
5. Set Worker secrets (never commit values):
   `PADDLE_API_KEY`, `PADDLE_WEBHOOK_SECRET`, `PADDLE_CLIENT_TOKEN`,
   `PADDLE_PRICE_STANDARD`, `PADDLE_PRICE_PRO`,
   `PADDLE_TRIAL_PRICE_STANDARD` (Standard-only trial; no Pro trial price)
   Example: `npx wrangler secret put PADDLE_API_KEY`
   For sandbox testing also set var `PADDLE_ENVIRONMENT=sandbox`
   (sandbox keys/prices/client token), then remove it for live.
6. Enable the customer portal in Paddle (cancel / update payment method).

## Flow
Plans -> Subscribe monthly -> server creates a Paddle transaction with
`custom_data {user_id, plan}` and `checkout.url` on
`https://checkout.effectdraft.com/` (Arabic: `/ar/`) -> Paddle Checkout
overlay on the checkout subdomain (old `/plans/?_ptxn=...` links redirect
there with the transaction preserved) ->
signed webhook activates the subscription -> downloads/activation open ->
monthly renewal (`transaction.completed`, origin `subscription_recurring`)
extends it -> failed payment = `past_due` + email -> cancel/pause/expiry
stops programs + revokes devices + email.
Account page: Manage billing opens the Paddle customer portal
(`POST /customers/{id}/portal-sessions`).

Webhook signatures are verified (HMAC-SHA256 over `ts:rawBody`,
`Paddle-Signature` header) and events are deduplicated in `paddle_events`.

## Adobe-style trial / grace / cancel (2026-12-18)
- **Free trial requires Visa/payment method via Paddle — no instant trial.**
  7 days, once per account. Flow: signed-in + verified account → explicit
  confirmation popup (account, Standard plan, "no charge during the 7 days,
  then $3/month automatically unless you cancel") → `POST /api/billing/trial
  {plan:"standard", confirm:true}` (any other plan → `400 trial_standard_only`) only creates a Paddle Checkout
  transaction on the trial price and returns its URL; it never activates
  anything. **Activation only after confirmation:** Paddle Checkout collects
  the Visa/payment method, and only Paddle's signed webhook
  (`subscription.created/activated`, status `trialing`) turns the trial on
  (downloads + device activation on 2 devices). No charge during the trial;
  Paddle charges the Standard $3 monthly price when it ends unless cancelled. Unverified
  → `403 unverified`; missing confirmation → `400 confirm_required`; second
  trial → `409 trial_used`; Paddle/Standard trial price not set → `503
  billing_not_configured` (no fake activation).
- **Grace:** `past_due` keeps programs/downloads/activation working for 7 days after period end
  (`subscription.inGrace`, `graceEndsAt`), then expires. License tokens cap at access end.
- **Cancel: site-themed popup, immediate, no return.** Account page shows an
  `ac-dlg` popup in the site theme warning that cancellation takes effect
  right now, remaining subscription/trial days are gone, downloads/activation
  stop, devices are signed out, and there is no resume. Only its explicit
  confirm button posts `POST /api/billing/cancel {confirm:true}` (missing
  confirmation → `400`). Server cancels in Paddle with
  `effective_from:'immediately'`, sets `plan_status='cancelled'` with expiry
  = now, ends any trial at now (trial days gone, trial cannot be reused),
  and revokes devices. `POST /api/billing/resume` always returns
  `409 no_resume`; there is no resume button. A scheduled cancel arriving
  from the Paddle portal webhook is converted to immediate as well.
  To use EffectDraft again the user subscribes again from /plans/.
- **Renewal:** Paddle webhooks update period end/status; `trialing` is preserved as its own
  status and auto-converts to paid at trial end unless cancelled.
- UI: trial button on the Standard plan card only (none on Pro) + Visa
  wording EN/AR; account trial section stacks full-width on mobile; account Plan card shows
  trial/grace/cancelled state with Start trial / Cancel buttons (no Resume).
  Terms + Refund Policy state the Visa trial and immediate-final cancel.
  Migration `0010_trial.sql`.

## Admin-adjustable days + owner management-only (2026-12-18)
- **No fixed 30-day period.** `subscription.periodDays` is the trial's exact
  7 days while trialing; otherwise it is the actual granted days
  (`users.plan_period_days`, migration `0012_plan_period_days.sql`) or the
  real Paddle billing-period length from the webhook. Account/admin show
  "days left" (trial: "X of 7 trial days"), never "of 30".
- **Owner console day controls** (per user, plan Standard $3 / Pro $7 still
  selectable): a days number input (default 7) + **منح الأيام** (`grant`,
  exact days; 0 cancels immediately), **تعديل الأيام (+/-)** (`adjust`,
  signed: positive adds, negative removes, reaching zero cancels immediately
  and revokes devices; a running trial stays capped at 7 days), and
  **إلغاء الأيام** (`revoke`). **تجربة 7 أيام فقط** (`trial`) is fixed at
  7 days and is not adjustable upward.
- **Owner is management-only, not a normal account:** the owner menu
  (desktop + mobile) has only **Owner console** + Sign out — no Account and
  no Downloads menu items; opening the account/downloads page as owner
  redirects to `/admin/`, which also has its own sign-out button.

## Update 2026-12-18 — legacy 30-day grant, account/downloads separation
- The pre-existing manual Standard grant on ahmedqassimtv@gmail.com was a legacy
  30-day grant (`plan_period_days` was NULL). It was converted to exactly
  7 days remaining with `plan_period_days=7`; the owner can increase, decrease,
  or cancel those days from the admin console. Trial remains 7 days only.
- Cached owner state is no longer trusted in the browser: normal users are not
  redirected from account/downloads to the hidden admin page after switching
  accounts, and server `/api/me` state always wins for menus/billing visibility.
- Legacy downloads paths (including nested paths) redirect to
  get.effectdraft.com instead of returning 404. Admin user rows explicitly
  label the owner as management-only and everyone else as a normal user.
- Admin tables render as labeled cards on mobile instead of squeezed columns.
- Trial visibility: new/old verified accounts that never had a trial or
  subscription see the 7-day trial; unverified accounts see it with a
  verify-first gate. After any trial/subscription cancellation or expiry the
  trial button disappears (plans, home, account) and only paid Subscribe
  shows; the trial endpoint returns 409 trial_used. Owner reset-trial can
  make it visible again for an inactive account.
- Downloads/activation open during trial and paid subscription, and close
  immediately on cancel (verified live: download HEAD 503 not-yet while open
  because installers are not uploaded yet, 403 after cancel).
- Trial emails: start email on Paddle confirmation and on owner-granted
  trial (7 days left stated), plus scheduled reminders at 3 days and 1 day
  left via Worker cron `0 9 * * *` UTC, deduped in billing_events. Billing
  and ban emails use the same site identity shell and email logo as the
  account email templates; sender is EffectDraft <email@effectdraft.com>.

## Update 2026-12-18 — trial is Standard-only
- The 7-day free trial exists on **Standard ($3) only**. Pro ($7) has no trial
  button, no trial price, and is paid from day one.
- Enforced everywhere: plans page renders the trial button only on Standard;
  `startTrial` refuses any non-Standard plan; `POST /api/billing/trial` with
  `plan:"pro"` (or anything but Standard) returns `400 trial_standard_only`;
  the owner console trial grant always grants Standard; a `trialing` Paddle
  subscription for Pro is cancelled immediately by the webhook and never
  activates (`trial_pro_rejected` billing event); a stored non-Standard
  `trialing` row reads as expired/inactive. `/api/billing/status` reports
  `trialPlan:"standard"` and `trialConfigured:false` for Pro.
- Only one trial price secret is needed: `PADDLE_TRIAL_PRICE_STANDARD`.
- Standard card order: trial button first, paid button below it labelled
  plainly "Subscribe paid" / «اشترك مدفوع» on the plans page (when the
  trial is gone the paid button stays, pushed to the card bottom). Only
  the **Pro** card carries "Subscribe paid — all features" /
  «اشترك مدفوع — كل المميزات» on plans; that same full label also stays
  under the trial button in the account page trial row.
- Account page trial/cancellation row: dedicated `ac-trial-row` layout —
  label, state text, full-width action button and message stack vertically
  on mobile instead of squeezing into the generic account row.
- Welcome emails: paid activation sends "Welcome to EffectDraft
  Standard/Pro" and trial start sends "Welcome — your Standard trial
  started" (AR/EN, site identity + logo, plan/price/end-or-renewal date,
  downloads + 2-device activation details, Download CTA to
  get.effectdraft.com). Sent on Paddle webhook activation/trial, on
  trial→paid conversion, and on owner-console grant/trial (admin wording:
  no Paddle/Visa or auto-charge claim). Deduped per period end in
  billing_events (`*_email`) so conversion webhooks never double-send.

## Update 2026-12-18 — checkout subdomain
- Payment now appears on **checkout.effectdraft.com** (Arabic:
  checkout.effectdraft.com/ar/), a dedicated noindex checkout page in the
  site theme with Standard/Pro cards and a Paddle status card.
- Server-created paid and Standard-trial transactions set Paddle
  `checkout.url` to the checkout subdomain; any legacy payment link that
  lands on effectdraft.com/plans/?_ptxn=... redirects to the checkout
  subdomain with the query preserved, where Paddle.js opens the overlay.
  Closing the overlay shows a reopen button for the same transaction.
- Owner action in Paddle: Checkout settings > default payment link =
  `https://checkout.effectdraft.com/`. If Paddle domain approval is
  per-hostname, checkout.effectdraft.com must be included/approved there
  before live checkout can open; until Paddle approval + keys/prices are
  set, billing still returns 503 and no fake payment is shown.

## Update 2026-12-18 — application rejected, appeal sent, wording clarified
- Paddle rejected the domain/account review: classified effectdraft.com as
  Creative/Other Generative AI + Digital Content/Marketplaces, which its
  Acceptable Use Policy does not support. Seller ID 507692; domain shows
  "Not approved" (only Resubmit/Remove in dashboard, no appeal form).
- Appeal sent 2026-12-18 from ahmedqassimtv@gmail.com: reply on the
  rejection thread (to no-reply@paddle.com) and a direct email to
  sellers@paddle.com. Argument: first-party creative software subscription;
  Draft AI is an assistant inside the apps, not a generative-AI marketplace
  or standalone model access; no third-party AI content sold.
- Site wording clarified the same day (truthful, nothing hidden): home
  plans lead now states Standard $3/month / Pro $7/month for "our own
  creative software" (stale "Prices are announced at launch" removed);
  Terms gained a "What you are buying" section stating plans are a
  first-party software subscription, Draft AI is an in-app assistant, and
  plans include no standalone AI-model access and no third-party
  marketplace; app-directory Draft AI line now reads "An assistant inside
  the apps…". Generative-fill feature naming and Marketplace marketing
  mentions were deliberately NOT scrubbed — if a stock/plugin marketplace
  is ever sold, it needs its own provider/category decision first.
- Until Paddle reverses or another merchant of record is chosen, billing
  stays `configured:false` and checkout/trial return 503. Do not resubmit
  the domain for review without Ahmed's decision.
