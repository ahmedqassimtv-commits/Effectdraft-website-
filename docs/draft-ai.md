# Draft AI (OpenRouter free models)

The Draft AI app (`ai.effectdraft.com`) and the box on Home talk only to our own Worker; the OpenRouter key never
reaches the browser or the repo.

| File | What |
| --- | --- |
| `src/ai.js` | The server: models, conversation checks, streaming, the daily count. Knows nothing about sessions |
| `src3/assets/js/ai-core.js` | Shared by the app and Home: send and read a stream, Markdown to safe HTML, read pictures, PDFs and text files, error texts |
| `src3/assets/js/ai-studio.js` | The app: conversations, History, Collections. Kept in the browser (IndexedDB `ed-ai`) |
| `src3/assets/js/draft-ai.js` | The box on Home |
| `tools/ai_check.mjs`, `tools/ai_page_check.py` | The checks: the server in the Workers runtime, and the pages in a real browser. A pretend OpenRouter keeps the real one's rules |

## Secret

`OPENROUTER_API_KEY` is a **Worker secret** on `effectdraft-site` (Production). Never commit or print a value. Without
it the models route answers `configured: false` and the page says so.

## Routes (verified, unbanned account)

`GET /api/ai/models` → `{ configured, models: [{id,label,color,note,noteAr,vision}], default, limits, dailyLimit, remainingToday, resetsAt, sharedOut }`. The owner also gets `account: { limit, remaining }`: what is left today on the OpenRouter account for all users.

`POST /api/ai/chat` with `{ messages: [{role, content, image?}], model, avoid?, length?, tone?, language?, stream: true }` answers with server-sent events: `wait`, `thinking`, `switch`, `start {model,label,fellBack}`, `text {t}`, then `end {cut, remainingToday}` or `fail {error, retryAfter}`. Without `stream` it answers with one JSON (`{prompt}` alone still works, for pages opened before the update).

Errors: `401 signin`, `403 unverified`, `400 invalid|prompt_required|prompt_too_long|image_invalid`, `429 locked|daily_limit`, `503 ai_not_configured|ai_unavailable`; and as `fail`: `ai_busy`, `ai_unavailable`, `ai_shared_limit`, `ai_setup` (wrong key or no credit on the account).

## What broke the first version, and the rules that follow

1. **At most 3 models in a request.** OpenRouter answers 400 "'models' array must have 3 items or fewer" to more. The first version always sent 7, so every message failed once and then walked the models one by one.
2. **Every request counts, even a failed one,** against the account's shared allowance (50 a day until $10 of credits was ever bought, then 1,000; 20 a minute). So at most two requests per message.
3. **Auto is our own order.** OpenRouter's `openrouter/free` also picks models that only rank, score or call tools.
4. **Room to think.** Models that think first used up 1,500 tokens and answered with nothing. It is 8,000 now.
5. **Say the real reason.** Every failure used to read "every model is busy", even an ended session.

Free models come and go: OpenRouter's public list is read once an hour, models that left are neither offered nor asked,
and if fewer than three of ours are there the best of the rest fill in.

## Daily limit

**20 answers a user a day**, taken atomically in `rate_limits` (`draftai:<user>:<UTC date>`); an answer that never came,
or was stopped before its first word, is given back. 12 messages a minute, 60 tries a day. The owner has no daily limit.

## Privacy

The prompt goes to OpenRouter and the model provider that answers, under
their terms; free providers may log it. The privacy policy and terms say
this, and the box must never receive passwords or keys.

## Fresh information (22 Dec 2026)

A free model knows nothing after its training ended. `src/web.js` decides whether a question needs the web (news, releases,
prices, who holds a post, or a search asked for), sends the typed question alone to Tavily and hands the dated results to the
model as reference text. It works without a key for light use; `wrangler secret put TAVILY_API_KEY` gives 1,000 searches a
month on Tavily's free plan. A search that fails or takes over 6 seconds never stops the answer.

Auto asks OpenRouter for the quickest endpoint of its three models, and asks the next three as well when none has written after
6 seconds; the first to write is kept. A second request is spent only then.
