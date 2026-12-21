# Draft AI (OpenRouter free models)

Owner decision 2026-12-21. The prompt box on Home
(`account.effectdraft.com/home/`, `src3/assets/js/draft-ai.js`) talks only to
our own Worker; the OpenRouter key never reaches the browser or the repo.

## Secret

- `OPENROUTER_API_KEY` is a **Worker secret** on `effectdraft-site`
  (Production), set in the Cloudflare dashboard / `wrangler secret put`.
  Never commit a value, never print one in a report or log.
- Without the secret, `GET /api/ai/models` answers `configured: false` and
  `POST /api/ai/chat` answers `503 ai_not_configured`; the page says so
  plainly instead of pretending.

## Routes (verified, unbanned account; owner bypasses only the verified check)

| Route | What |
| --- | --- |
| `GET /api/ai/models` | `{ configured, models: [{id,label,note,noteAr}], default, dailyLimit, usedToday, remainingToday, resetsAt }` |
| `POST /api/ai/chat` | `{ prompt (≤ 6000 chars), model? }` → `{ ok, text, model, requestedModel, fellBack, dailyLimit, usedToday, remainingToday, resetsAt }` |

Errors: `401 signin`, `403 unverified`, `400 prompt_required|prompt_too_long`,
`429 locked` (burst) / `429 daily_limit`, `502 ai_busy|ai_unavailable`,
`503 ai_not_configured`. A failed generation refunds the day's slot.

## Models and automatic switching

The six best-known free models plus OpenRouter's free router
(`openrouter/free`, shown as **Auto**), each tied in the picker to the
EffectDraft app it serves best, in that app's colour — the picker is chips
inside the Draft AI box (with starters for FilmDraft, your files, FotoDraft
and PDFDraft), not a detached list:

| Model | App in the picker | For |
| --- | --- | --- |
| Nemotron 3 Ultra 550B | FilmDraft Pro | Scripts and story |
| Nemotron 3.5 Super VL | PDFDraft | Your documents and files |
| Gemma 4 31B | FotoDraft | Arabic captions and text |
| Nemotron 3.5 Lightning | QuickDraft | Fast ideas and titles |
| Flint 1.1 | InterfaceDraft | Code and interfaces |
| GLM 5.3 | DocumentDraft | Notes and summaries |

The list is `AI_MODELS` in `src/worker.js`; free models rotate upstream, so
expect to edit it.

Every request sends the chosen model first and the rest of the chain after it
in OpenRouter's `models` array: if the chosen model is rate-limited, busy or
gone, OpenRouter switches to the next free model in the same request. The
response names the model that actually answered (`fellBack: true` when it is
not the pick), and the page shows that. If the chain request itself fails
(one rotated id can do that), the Worker walks the models one by one until
one answers. Model ids were checked against OpenRouter's live catalogue on
2026-12-21 (Flint had already moved v1.0 → v1.1).

## Daily limit

**20 answers per user per day**, reserved atomically in `rate_limits` under a
UTC-dated key (`draftai:<user_id>:<YYYY-MM-DD>`), so it renews by itself at
midnight UTC (`resetsAt` in every response). The owner is not day-limited.
Burst guard: 6/minute per user (30 for the owner). Prompt text and answers
are **not stored** by us — only the counter (deleted within a few days).

Upstream reality: OpenRouter's free tier is also capped per OpenRouter
account — 20 requests/minute and 50/day until $10 of credits was ever bought
on the account, then 1,000/day. That cap is shared by all users; the
per-user limit and the model fallback do not remove it. If Draft AI starts
answering `ai_busy` for everyone, that account cap is the first suspect.

## Privacy

The prompt goes to OpenRouter and the model provider that answers, under
their terms; free providers may log it. The privacy policy and terms say
this, and the box must never receive passwords or keys.
