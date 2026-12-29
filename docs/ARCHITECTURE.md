# Assembler — architecture

How the app is put together today, so changes can be planned against a map instead of an
11 000-line file.

## 1. Processes

```
Browser page (web/)  ──HTTP──▶  FastAPI server (server/app.py)  ──▶  engine/*.py  ──▶  ffmpeg / Pillow
                                         │                               │
                                         └── session folder per upload ◀─┘   (~/.assembler/sessions/<file_id>/)
```

* **Preview = render.** The server owns caption layout (`/api/layout`) and can render the exact frame
  (`/api/preview_frame`); the browser canvas draws the same layout for live playback.
* External services: ElevenLabs (Scribe, voices, music, stems), WaveSpeed (Seedance), Sync Lab,
  HeyGen, Jira, ADAM (read-only). Keys: `~/.assembler/config.json` (never in the repo).

## 2. The web app

| File | What |
|---|---|
| `web/index.html` | markup only (~800 lines) |
| `web/css/app.css` | all styles (was the inline `<style>`) |
| `web/js/NN_*.js` | the code, split by area (below) |
| `web/i18n_ua.js` | EN → UA pairs for hints and titles |

**Load model.** The server serves `/app.js` = every `web/js/*.js` joined **in file-name order**
(`server/app.py: _app_js`). That keeps the exact semantics of the old single inline script: one
global scope, function declarations hoisted across all files. So a file may call a function from a
later file. The `NN_` prefix is the order; keep it when adding a file. Tests read the same files via
`tests/_webcode.js`.

| File | Area |
|---|---|
| `00_core.js` | globals, `$`, status/log, busy bar, settings & keys, song localization (Sound → 🎵) |
| `01_caption_rules.js` | caption grouping (mirror of `engine/subtitles.py`, incl. the phrase wrap `phraseWrap` = `_phrase_wrap`), per-phrase presets |
| `25_hier.js` | ◧ style hierarchy: kinds of change per caption (`capChanges`, coloured stripes on cards / the Captions lane), dots on a caption's own fields in Style (`chgMarkStyle`, click = as all captions) |
| `26_kinfly.js` | ▸ Style → ⚡ Kinetic: each `.kgrp` section is one summary line (`kfSummary`); a click moves its rows into a panel to the right of Style (`.kfly`, back on close; in place on a narrow window) |
| `27_simple.js` | ◎ the Simple Style panel: draws from the real controls and writes them with `spSet`; no state of its own |
| `28_update.js` | ⬆ the Update button next to the version (`/api/update`) |
| `02_kinetic.js` | 🎵 Kinetic (lyrics) layout + drawing, Avoid faces, Translate captions |
| `03_video_jira.js` | loading clips, the pack (`editPack`), Jira import, Projects strip |
| `04_trim_titles.js` | trim bar, audio scrub, ✓ exact preview, Titles overlays |
| `05_style.js` | Safe zones, fonts, presets, ✦ Accent, palette |
| `06_text_tools.js` | Words view, timing tools, 🎙 re-voice, ✂ cut segment |
| `07_gen_parts.js` | Seedance, ⧉ New part, Apply-to scope, Sentences, 📅 Dates, sentence style |
| `08_captions_tab.js` | Captions tab (captions as on screen, multi-select, kinetic per caption) |
| `09_music_projects.js` | ♪ Hook music, auto cuts / body boundary, 📁 project save / open |
| `10_timeline.js` | audio lanes (mix), timeline step 1, context menus, Captions lane, Export menu, voices |
| `11_render_locs.js` | ratio, transcribe, .srt, render, localize (dub), language variants, filmstrip |
| `12_assemble.js` | Library + Assemble board, hook tiles, music tracks, audio timeline |
| `13_shell.js` | rail navigation, timeline zoom, the right inspector (tabs), tutorial, UI i18n |
| `14_board.js` | board pickers, ☰ Rows, row editor, ▣ Render page (`renderBatchStage`), 🅰 ADAM tab |
| `12_queue.js` | 🎬 render queue: sends rows, shows job states on the board and in the dock, «N at once» |
| `12_rows.js` | ☰ a row = a free sequence of parts (`rowSeq` and its writers) |
| `15_init.js` | overlays (stickers), `init()` |
| `16_headlines.js` | ▤ headline looks (Pills / Bars / Condensed / Disclaimer), mirror of `subtitles.render_headline_look`; 2.17: a look per line (`t.lines`), text / plate colour; 2.19: lines moved / tilted, `titleMotion` = engine `title_motion` |
| `16_sound.js` | ♪ UI sounds |
| `17_hl_lane.js` | ▤ Headlines track on the timeline |
| `18_bulk.js` | ☰ several rows at once: the selection and what a change does to a row. `bulkRun(h, change)` edits a row, `bulkPlan` runs the same on a copy (notes, «changed or not»). `rowToEdit` passes a board change to the clip open in Edit (else its autosave writes the old look back) |
| `19_rowpanel.js` | ▐ the panel on the right of Rows: ticked rows · the creative in the centre (`rp.scope`) · the whole pack. The ONLY place that adds / changes parts of a row: a click on a block, ＋, the headline or the captions leads here (`rpGo`). Changes land at once: `rpDo` (a click), `rpLive` (typing / sliders: one undo step), `rpShared` (body / packshot of the pack), `rpPart` (one part of one row), `rpCascade` (blocks land one by one with notes) |
| `20_drum.js` | ◎ the drum (2.9): one creative in the centre = the row whose editor is open (`rowEd`), the others small and dim; wheel, ↑ / ↓, click. `drLayout` centres it after every redraw. `reTitleDraw`: titles on the editor's picture, drawn by Edit's own code, so they never wait for the server |
| `21_layers.js` | ▤ titles and captions as layers on the timeline of Rows: `rlLayers` / `rlHTML` draw them, `rlKey` = Q / W / C / Delete on the selected one, drag of edges. Order on the timeline (2.11): titles, captions, picture, music. `rlMarks` = scene cuts (marks and magnets), `reAdds` = the ＋ buttons for what the creative has not got Times = `title.in/out`, `h.cap_in/cap_out`, the same fields as in Edit |
| `22_music.js` | ♪ the music of a row (2.11): waves (`muLoad`, `muDraw`), the list with ▶ in the panel (`muCards`), playing along in the editor (`muSync`). `h.row.music = {name, lib, at, in, out?, dur, vol, duck, fi?, fo?}` → recipe `fade_in / fade_out` → `compose.mix_tracks` |
| `24_title_tpl.js` | ☆ title templates (save / put on a clip / Macro blocks) and the title from the first sentence of the speech |
| `23_table.js` | ▤ Macro, the table (2.12; called Pack until 2.14): cards (`renderTableStage` redraws only the changed ones and keeps their pictures), the tray (`tbPiles`), hand / selection / frame (`tbWire`), `tbPutOn` / `tbPutAll` → `bulkApply`, variants = children (`h.varOf` = uid of the original; `tbVary`, `tbRoot`, `tbDiff` = the tabs, `tbNo` = 3A; `tbFollow` before every redraw: a variant follows the original in every key of `FW` that isn't in `h.vown`), `tbRemove`, 🖌 setup of one creative for others (`tbLike`), languages as a stack (`tbLeads`), render state (`tbStatus`). No data of its own. Tests: `test_table.js` |

## 3. Data model (client)

All state is plain objects in globals; a project save (`projState()` in `09_music_projects.js`)
serializes them.

**A clip in the pack — `editPack[i]`** (made by `makePackHook`):

```
{ name, clip, videoUrl, lang,           // clip = file name in the session
  words: [{word, start, end, …}],       // transcript (captions are built from it)
  origWords,                            // the recogniser's words (for ↺ timings)
  ctrl, style,                          // UI controls / engine style of its captions
  titles, titlesOn, capsOff,
  trim: [in, out], cuts: [t…], splits: [t…], body,      // scene cuts (auto), own splits (C), hook|body boundary
  mix: { base, baseUrl, orig:{vol,mute}, music, sfx:[], out },   // audio lanes, never baked
  uid,                                  // stable id (set when something links to it)
  part: { of: uid, n, range:[a,b], from },      // ⧉ a part of a project
  locOf: uid, songOf, songFrom, speechOf,       // 🌍 a localization made here, and of what
  jira: { key, loc, asset, burned_in, … },      // came from Jira (loc = language version)
  row: { seq:[{role, ref, key, dflt}],          // ☰ Rows (v3): this creative's parts, in ANY order (web/js/12_rows.js)
         body:[…], pack,                         //   mirror of seq for older builds / the older form of a row
         music, cut:{ key: [[in, out, speed?]…] } } }   // music = a layer; cut = trims per part (by its key)
```

* **Projects strip** groups `editPack` by `packGroups()`: a project, then its Jira languages, parts
  and localizations (`locOf`). `editPack` itself stays flat.
* `variants[lang]` — the open clip's language versions in Edit (older single-clip path).
* `hooks` — the Assemble board's hooks (same objects as `editPack` when they are pack clips).
* `bodyParts`, `bodyEdits`, `musicTracks`, `creativeNames`, `cardCfg`, `partFit` — board-level state. `partFit`: vertical Library parts in a
  wide project, "card" (the whole picture on a background, look from `partLook`) or "crop"; `partPayload()` sends it as `card.parts`; `card.only = "parts"` = the
  hooks are no cards. `cardCfg` = the card of the hooks (Edit).
* `_hm.tracks` — generated hook-music takes per clip.

**Assemble recipe** (what the server renders): `buildRecipes()` → `{segments:[{type: session|library,
ref, trim, speed, fade_in, words, style, …}], music, card}` → `/api/queue/add` (one job per creative) →
`_assemble_creative` → `engine/compose.assemble_recipe`. `/api/batch_assemble` (one long request) is left for 🔗 Merge hooks.
`batchFinals` in the browser is always derived from the queue: the newest finished job of each creative.

## 4. Server and engine

* `server/app.py` — every endpoint (one file, grouped by comments). The Sub_ profile
  (`CS_PROFILE=sub`) allows only the caption endpoints (`SUB_API`).
* `engine/compose.py` — assembly, mixing, card layout, fast cuts. `subtitles.py` / `lyrics.py` —
  caption and kinetic layout + PNG rendering. `capfix.py` — ✨ Improve captions: an LLM re-checks the caption / line breaks (2.24.0). `songloc.py` / `songmatch.py` — song localization and
  same-song matching. Others are one service each (`adam.py`, `jira.py`, `heygen.py`, …).

## 5. Render queue

`engine/render_queue.py`: jobs `queued → running → done / error / cancelled`, a few at once, each in its own thread. In memory:
a page reload keeps it, a server restart doesn't.

* A job renders to `output/.rendering/<id>.mp4`; the finished file replaces `output/batch_<name>.mp4` in one step, and only if the
  job wasn't cancelled.
* Cancel = `ffmpeg_utils.CancelToken`: kills the running ffmpeg, raises `Cancelled` (a BaseException, so «except Exception →
  slow fallback» code doesn't catch it). Every ffmpeg call of a render must go through `ff.run`; long Python loops call
  `ff.check_cancelled()`.
* Times and join counters are per job: `compose.own_stats()`. In `compose.py` write `_ops()` / `_joins()`, not the globals.
* `sig` = a signature of the recipe made in the browser: the same row sent twice isn't restarted, and a file older than its row is
  marked «changed since».

## 6. Render cache

`~/.assembler/cache`: `norm_*` (a clip in the target format), `hook_*` (a hook with everything burned in), `card_*` (a clip
framed as a card), `fade_*` (the clip before the packshot + the packshot faded in over its end; one per pack). All go through `compose._cache_make(out, make)`: one lock per file, a unique temp name, then
an atomic rename. So any number of renders may run at once. `prune_cache()` runs at server start (30 days / 20 GB).

What is next: `docs/HANDOFF.md` → Plan.
