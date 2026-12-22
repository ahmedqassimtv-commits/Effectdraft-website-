# Sign-in and security

`src/signin.js` holds everything here; `src/worker.js` calls it. Tables: migration `0020_sign_in_security.sql`.
Until 0020 is applied the new parts answer `not_ready` and the old sign-in goes on working.

| What | How |
| --- | --- |
| Passkeys | WebAuthn through `@simplewebauthn/server` (MIT). RP ID `effectdraft.com`, the site's own https addresses only, user verification required. Only public keys are stored. |
| Second step | Password, then a passkey. Ten recovery codes, stored hashed, each works once. With it on, a password alone does not confirm a sensitive change and does not activate a desktop app (the app opens the browser). |
| Confirm it is you | Adding or removing a passkey, the second step, new codes and deleting the account need proof from the last ten minutes, for that session only. |
| Sign-up | The name and password wait in `pending_signups` with an HttpOnly cookie. The emailed code only works in that browser, so nobody can prepare an account on someone else's address. No email service, no sign-up. |
| Google / Microsoft | A proved address cancels any unconfirmed password started on it. Microsoft needs its verified-domain claim. |
| Passwords | PBKDF2-SHA256, 600,000 rounds. New ones are checked against known leaks (first five letters of the SHA-1 only). |
| Sessions | Hashed tokens; the account page lists device, browser and place, and signs any of them out. "Keep me signed in" off: ends with the browser, one day at most. |
| Alerts | An email only for a device, system, browser or country the account has not used in 90 days. |

Checks: `tools/signin_check.mjs`, `tools/signin_page_check.py` (real pages with Chrome's virtual authenticator), `tools/worker_check.mjs` (the whole server).

Apply the tables: `npx wrangler d1 migrations apply effectdraft-db --remote`.
