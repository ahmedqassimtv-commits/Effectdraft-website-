# One press downloads the app: how the website and EffectDraft Suite share it

1. The button on FilmDraft Pro's page asks for `https://effectdraft.com/api/download/win?app=filmdraft-pro`. The person stays on the page.
2. The server sends the Suite installer named `EffectDraftSuite-win--filmdraft-pro.exe`. The bytes are the same for everybody, so the
   file's signature stays whole; only the name says which app was asked for. A browser may add ` (1)` after it.
3. Suite reads the app from its own installer's name, installs itself, then installs that app without asking again.

**Done on the website:** 1 and 2, and the note with the three steps. The buttons say "soon" until `releases/latest.json` in the downloads
bucket has a file, then change by themselves: `{ "win": { "key": "…", "filename": "…", "version": "…", "sha256": "…" }, "apps": ["filmdraft-pro"] }`.

**Not built yet:** 3. The desktop EffectDraft Suite does not exist yet; its installer must take the text between `--` and the end of the
name (without ` (n)` and `.exe`), accept it only if it is one of the 19 app names, and start that install.
