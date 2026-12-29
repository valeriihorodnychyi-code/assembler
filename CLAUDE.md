# Assembler

FastAPI server + web UI for captions, kinetic captions and pack assembly of ad creatives. **Sub_** is the
captions-only profile of the same code (`CS_PROFILE=sub`). Owner: Val, Welltech motion lead. The team runs it
as a macOS .app that updates itself from `main`.

Read when you need it: `docs/HANDOFF.md` (current state, open threads), `docs/ARCHITECTURE.md` (file map, data
model), top of `CHANGELOG.md` (latest releases), `design/IDEAS.md` (backlog).

## Hard limits
- Commit, but do not push: Val pushes with `Push all branches.command`.
- Work on `v2`. Move `main` only when Val asks: it goes straight to the team's machines.
- The repo is public. `config.json`, `packaging/preconfig.json` and `packaging/publish_key.json` (signs the team's updates) hold real keys: don't open, print or commit
  them. Personal keys are in `~/.assembler/config.json`.
- `Heroes/` stays out of the repo. User data goes to a trash folder, it is not deleted for good.
- The built .app has keys inside: team only.
- ADAM is read-only unless Val explicitly OKs a write.
- Claims / legal → Legal Desk. Credentials / security → IT. Infrastructure → CTO.

## Keep going or stop
Keep going when the next step needs nothing from Val. Stop and ask before anything that can't be undone, costs
credits (ElevenLabs, WaveSpeed, HeyGen, Sync), reaches the team, or changes how old projects open.

## Language
- Talk to Val in Ukrainian, short and plain. Answer a numbered list with the same numbers.
- UI text is English; every new title / hint gets a pair in `web/i18n_ua.js`.

## Two rules of the code
- **Preview = render.** A visual change goes into both the Python engine and the JS preview.
- **Encoded files that are reused go through `compose._cache_make`.** It is what makes parallel renders safe.

## Done means
1. `version.json`: version + a sentence in `notes`. `CHANGELOG.md`: one line on top of Releases, in user words.
2. All green, one file at a time (the whole suite can time out):
   `for t in tests/test_*.py; do python3 -m pytest -q $t; done` and `for t in tests/test_*.js; do node $t; done`
3. UI change: open it in headless Playwright (`python3 -m uvicorn server.app:app --port 8765`) and look at a screenshot.
4. `docs/HANDOFF.md` → Open threads is still true.
5. Commit on `v2`: `x.y.z · short summary`. Tell Val what changed, what to test, and what was not checked.

A change in `packaging/` or `requirements.txt` does not reach the team by auto-update: it needs a new .app.
