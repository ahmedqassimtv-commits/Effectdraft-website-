# The three places (owner, 22 Dec 2026)

| Address | What it is |
| --- | --- |
| `effectdraft.com` | The website: what EffectDraft makes, plans, help |
| `effectdraft.com/home/` | EffectDraft Suite on the web: Home, Apps, Files, Benefits. Sign-in lands here when no page was asked for |
| `account.effectdraft.com` | The account and nothing else: overview, plan, profile, sign-in and security, privacy, preferences |

The web apps keep their own addresses (`ai.`, `quick.`, `foto.`, `pdf.`, `fonts.`). Old links to Home, Apps, Files and Benefits
under `account.` are redirected. Every place links to the others: the rail and the avatar menu in the apps have Account, and the
account's header has Home. The desktop app that installs the others is named **EffectDraft Suite** everywhere.

## Motion inside the Suite (`/home/`, `/create/`)

- Only `transform` and `opacity` move. A size, a shadow or a gradient that changes makes the browser lay out or paint again on every frame.
- The hero's colour is a layer of its own (`.eds-main::before`) that scrolls with the page.
- The opening's drawing (SVG with `<animate>`) is paused when it goes out of sight; left running it cost a layout on every frame. `tools/parts_check.py` checks it.
- `assets/speculation.json` (written by `src3/protect.py`, sent as the `Speculation-Rules` header) gets the page ready when a link is pointed at, in Chrome and Edge.
