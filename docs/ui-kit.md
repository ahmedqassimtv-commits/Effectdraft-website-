# The shared kit: controls, motion and films for every page

One place for the parts used across the website, the Suite, the web apps and the account. `src3/assets/css/ui-kit.css` and
`src3/assets/js/ui-kit.js` load on every page, so a new page has all of this without adding anything. Before writing a new
control or a new motion, look here first; when a new one is needed by a second page, it moves here.

## Works by itself: write plain HTML

| Write | You get |
| --- | --- |
| `<input type="checkbox">`, `radio`, `range`, `number`, `search`, `color` | our own drawing in dark and light, right to left too. Nothing is left to the browser's look |
| `<span class="sw"><input type="checkbox"><span></span></span>` | the switch |
| `<select>` | our list under it, with a search field when it is long (phones keep their own wheel) |
| `title="…"` on a sign | our small name over it |
| `hidden` taken off an element with `data-view`, `data-pane`, `data-tabpanel`, `data-ctabk`, `data-tabk`, `data-cat` | it comes in with motion, from the side of the tab that was pressed |
| tabs inside `.pd-nav`, `.edh-tabs`, `.eds-tabs` or `.eds-pills` | the line under them slides to the new one |
| direct children of `main > section > .wrap`; the cards of the Suite | they grow in as they come up and fold away under the header, on the browser's own scroll timeline |
| `class="run-edge"` on a card | an edge of moving colours |
| `<video muted loop playsinline preload="none" poster data-film="x-1.mp4">` | loads and plays only while on the screen; phones get `x-1-phone.mp4` |
| `data-get="win" data-app="filmdraft-pro" data-app-name="FilmDraft Pro"` on a "soon" label | becomes the app's download button the day it is published (`docs/download-with-suite.md`) |

## Called from a script

| Call | For |
| --- | --- |
| `EDUI.confirm(button, { ask, yes, run, after })` | a delete button that asks in its own place, with Undo |
| `EDUI.range(button, from, to)` | two dates from a month |
| `EDUI.color`, `EDUI.list` | the colour picker, a dropdown |
| `EDUI.rise(elements, dx)` | the entrance used by tabs, for a list a script has just drawn |
| `EDUI.films(root)` | after adding a `data-film` video |
| `EDSound('tap' \| 'open' \| 'on' \| 'off' \| 'pop' \| 'send' \| 'done' \| …)` | the quiet sounds; silent when Preferences > Sounds is off |
| `ED.nextUrl(name)` | the page to go to after signing in (names only, never an address) |

React parts (`src3/fx`): the glow, the agreement and the signature pad, through `EDFX()`.

## Films

`src3/film/reel.html` (the website's opening) and `src3/film/ai.html` (Draft AI) draw every frame as a function of time and share
one small library at their top: easing, springs, wipes with the slope of the cut E, icons. `film.py` films them at any size.
A changed film gets a new number in its name, because browsers keep the files for a year.

## Rules

- Only `transform`, `opacity` and `clip-path` move, and nothing moves by itself while a page loads.
- "Reduce motion" (the system's or Preferences') turns all of it off.
- Checks: `tools/parts_check.py`, `tools/ui_geometry.py`.
