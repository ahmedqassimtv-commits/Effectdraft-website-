# The three places (owner, 22 Dec 2026)

| Address | What it is |
| --- | --- |
| `effectdraft.com` | The website: what EffectDraft makes, plans, help |
| `effectdraft.com/home/` | EffectDraft Suite on the web: Home, Apps, Files, Benefits. Sign-in lands here when no page was asked for |
| `account.effectdraft.com` | The account and nothing else: overview, plan, profile, sign-in and security, privacy, preferences |

The web apps keep their own addresses (`ai.`, `quick.`, `foto.`, `pdf.`, `fonts.`). Old links to Home, Apps, Files and Benefits
under `account.` are redirected. The desktop app that installs the others is named **EffectDraft Suite** everywhere.

## One name, one place (owner, 22 Dec 2026, evening)

| Name, wherever it stands | Opens |
| --- | --- |
| EffectDraft (the logo), Website / الموقع | `effectdraft.com` |
| EffectDraft Suite, Open Suite | `effectdraft.com/home/` |
| Draft AI, QuickDraft, FotoDraft, PDFDraft, Draft Fonts | the app itself. The page about it is reached as "About ..." or from All 19 apps, and has an Open button |
| FilmDraft Pro and the other desktop apps | their page |
| Download / التنزيل | `effectdraft.com/suite/`. A desktop app's own page downloads it straight away once it is out (`docs/download-with-suite.md`) |
| Our story and name / قصتنا واسمنا | `effectdraft.com/story/` |
| Your account, and the picture at the top | `account.effectdraft.com` |

- Website header: Apps (menu), Draft AI, Fonts, Plans, Download, Help (menu), search. The menus open on a press, or when a mouse rests on them.
- Search (`find.js`, Ctrl K) covers every page; its list `assets/find-en.json` and `find-ar.json` is written by the build.
- In the Suite and the web apps the website has two ways only (owner, 23 Dec 2026): the logo at the top and the picture menu. The nine dots hide the app strip; the three dots hold Customize and all apps.
- Who may open what: `src/gate.js`. The website, help, blog, community and the sign-in steps are open; the apps, Draft Fonts, Home, Create, Downloads and the account need a signed-in account, decided on the server.
- `tools/links_check.py` fails when a link has no page, or when one of these names leads somewhere else.

## Motion inside the Suite (`/home/`, `/create/`)

- Only `transform` and `opacity` move. A size, a shadow or a gradient that changes makes the browser lay out or paint again on every frame.
- The hero's colour is a layer of its own (`.eds-main::before`) that scrolls with the page.
- The opening's drawing (SVG with `<animate>`) is paused when it goes out of sight; left running it cost a layout on every frame. `tools/parts_check.py` checks it.
- `assets/speculation.json` (written by `src3/protect.py`, sent as the `Speculation-Rules` header) gets the page ready when a link is pointed at, in Chrome and Edge.

## AssetDraft and shared fonts

`effectdraft.com/assetdraft/` is AssetDraft on the web. Fonts and assets that people send go through `src/library.js`
(tables in `migrations/0022_library.sql`, files in R2 under `library/`) and are public only after the owner accepts them at
`/admin/library`. AssetDraft's own collection is made by `src3/stock/make.py`. Check: `node tools/library_check.mjs page`.
