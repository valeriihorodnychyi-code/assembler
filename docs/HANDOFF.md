# Assembler — handoff for a new chat

Read this first in a new session (together with `docs/ARCHITECTURE.md` and the top of `CHANGELOG.md`).
It holds the working rules and the state of the project, so nothing is lost between chats.

## Who / what
- Val (Welltech motion lead) builds **Assembler**: FastAPI server + web UI for captions, kinetic captions and
  assembly of ad creatives. **Sub_** = a captions-only profile of the same code (`CS_PROFILE=sub`).
- Val tests and sends feedback in Ukrainian (often with screenshots). Reply in **Ukrainian**.
- Repo: `captions_studio` (this folder). Public GitHub: `valeriihorodnychyi-code/assembler`.

## Branches (since 2.3.0 — v3 is merged into v2)
- **v2** — the working branch. All new work goes here.
- **main** — what the team gets: the .app auto-updates from `main`. Move it only when Val says
  (`git branch -f main v2`, or `git merge --ff-only v2` when main is checked out).
- **v3** — retired (kept equal to v2). No more porting between v2 and v3.
- Backups of the pre-merge state: tags `backup/v2-2.2.48`, `backup/v3-pre-merge`, `backup/main-2.2.48`
  and `../assembler_backups/` (a full git bundle + zips of v2 and v3).

## Rules (keep)
- **I commit, Val pushes.** Never push. Val pushes with `Push all branches.command` (one click, needs a
  GitHub fine-grained token once — Contents: Read and write on `assembler`).
- **No secrets in the repo** (it is public). `config.json` and `packaging/preconfig.json` are gitignored and
  hold real keys — never print them. Personal keys live in `~/.assembler/config.json`.
- `Heroes/` never goes back into the repo. Never delete user data for good.
- Don't distribute the .app outside the team (keys are baked in).
- **ADAM: read-only.** No ADAM write calls without Val's explicit OK.
- UI labels and hints in **English**; every new title / hint gets a UA pair in `web/i18n_ua.js`.
- Org: claims / legal → Legal Desk; credentials / security → IT; infrastructure → CTO.
- Web content only through the web tools.

## How the code works (short)
- **Preview = render.** The browser canvas mirrors the Python engine (Pillow + ffmpeg). The server owns
  the layout (`/api/layout`); `/api/preview_frame` returns the engine's exact caption frame (✓ exact,
  Rows thumbnails, row editor).
- Web: `web/index.html` = markup; `web/css/app.css`; code in `web/js/NN_*.js`, served joined as `/app.js`.
  Tests read the code through `tests/_webcode.js`.
- Rows: `web/js/12_rows.js` — `h.row.seq` is a free order of hook / body / packshot parts; `rowSeq` reads it.
- Kinetic (lyrics) engine: `engine/lyrics.py` (layout + `render_png`), plain captions `engine/subtitles.py`,
  compositing `engine/compose.py`.

## Every change
1. Work on **v2**. 2. Bump `version.json` (version + a line in notes) and add a line on top of `CHANGELOG.md`.
3. Tests: every `tests/test_*.py` one by one (`python3 -m pytest -q tests/x.py`) and `node tests/*.js`
   (`test_ui_refs.js` has an old known failure: addEventListener, dub_, layout). Browser check with Playwright
   when the UI changed. 4. Commit on v2. 5. main only when Val asks.

## Open threads
- **Settings clean-up** (Val, 2.3.2): the ⚙ window is a long mix — split into separate cards / zones like the Style tab.
- **Double-tap a word on the frame** = cycle its role A⁺ → A → a (proposed to Val, waiting for his OK).
- **Headlines** (next big topic): plate presets (white line / colour accent line / smaller sub-line),
  upper-case with outline, key word in another colour; Pulse / Glow / Flicker can come back here
  (the engine still renders them).
- Preview freeze after a Kinetic «Custom» change — not reproduced; since 2.2.46 a bad frame is skipped and
  logged («⚠ Preview frame error: …»). Ask Val for the log text if it shows up.
- Kinetic captions in Rows — check on a real pack.
- Kinetic word bigger than the frame width: the line / block shrinks to fit (frame / Safe). Option: let a grown
  word break onto its own line.
- Later: Typewriter with cursor and Decode effects; Clip / Pack / Board naming and coloured assets;
  localizations nested under originals in Rows; Gemini judge; ADAPT tab.
