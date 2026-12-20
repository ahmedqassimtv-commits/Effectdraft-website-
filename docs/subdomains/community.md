# community.effectdraft.com — real forum (owner decision 2026-12-20)

Implemented per SUBDOMAINS.md §3.6 after the owner's decision to build the
real community now (the earlier waitlist page is replaced).

## What exists

- Sections: General + one per app (all 19). Arabic (`/ar/…`) and English.
- Questions, answers, accepted answer (question author or moderator),
  up/down votes (never on your own content), search, latest/top sorting.
- Reports, moderator hide/unhide, close/reopen, forum bans (timed or
  permanent, reason required), banned-word list, link limit, rate limits.
- The owner (`effectdraft@gmail.com`, Google-linked, `isOwnerUser`) is the
  first moderator: open-reports panel, hide/close/ban controls in the UI.
  The owner can never be forum-banned.
- Posting requires a verified account. Guests can read.
- Tables (migration `0016_forum.sql`): `forum_threads`, `forum_posts`,
  `forum_votes`, `forum_reports`, `forum_bans`, all tied to `users`.

## Cross-subdomain sign-in design (smallest added surface)

Existing sign-in, passwords, sessions and cookies are untouched. Two
endpoints are added:

1. `GET account.effectdraft.com/api/community/handoff?lang=&return=`
   Requires the normal signed-in, verified account. Mints a **single-use,
   5-minute** token stored **hashed** in the existing `email_tokens` table
   (`kind='community-handoff'`) and returns an auto-submitting POST form to
   the community callback, so the token never appears in a URL, browser
   history or logs. `return` is validated to a community-local path only.
   Rate-limited per account. If signed out, it redirects to the account
   sign-in with `next=community` (an allowlisted enum in `auth.js`, never a
   raw URL); after email or Google sign-in the user comes back here.
2. `POST community.effectdraft.com/api/community/callback`
   Origin must be `account.effectdraft.com` when present. Consumes the token
   exactly once (even on later failure), re-checks the account is verified
   and not banned, then sets the normal session cookie via the existing
   `loginCookies` and redirects to the validated local `return` path.

Forum write endpoints additionally require a same-host `Origin`
(tighter than the site-wide `*.effectdraft.com` gate), on top of the
`SameSite=Lax` session cookie.

## Moderation notes

- Banned words live in `BANNED_WORDS` in `src/worker.js` (English + Arabic,
  matched on normalized text). A hit rejects the post; nothing is stored.
- Hidden threads/posts are invisible to everyone except their author and
  the moderator.
- Account-level bans (owner console) still kill the session everywhere;
  forum bans only stop community posting/voting/reporting.
