# Assembler — architecture (v3, step 0)

How the app is put together today, so changes can be planned against a map instead of an
11 000-line file. Step 0 changed **where the code lives**, not what it does.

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
| `01_caption_rules.js` | caption grouping (mirror of `engine/subtitles.py`), per-phrase presets |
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
| `14_board.js` | board pickers, ☰ Rows, row editor, Matrix / Macro, 🅰 ADAM tab |
| `15_init.js` | overlays (stickers), `init()` |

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
  row: { body:[…], pack, music, cut:{…} } }     // ☰ Rows: this creative's own assembly
```

* **Projects strip** groups `editPack` by `packGroups()`: a project, then its Jira languages, parts
  and localizations (`locOf`). `editPack` itself stays flat.
* `variants[lang]` — the open clip's language versions in Edit (older single-clip path).
* `hooks` — the Assemble board's hooks (same objects as `editPack` when they are pack clips).
* `bodyParts`, `bodyEdits`, `musicTracks`, `creativeNames`, `cardCfg` — board-level state.
* `_hm.tracks` — generated hook-music takes per clip.

**Assemble recipe** (what the server renders): `buildRecipes()` → `{segments:[{type: session|library,
ref, trim, speed, fade_in, words, style, …}], music, card}` → `/api/batch_assemble` →
`engine/compose.assemble_recipe`.

## 4. Server and engine

* `server/app.py` — every endpoint (one file, grouped by comments). The Sub_ profile
  (`CS_PROFILE=sub`) allows only the caption endpoints (`SUB_API`).
* `engine/compose.py` — assembly, mixing, card layout, fast cuts. `subtitles.py` / `lyrics.py` —
  caption and kinetic layout + PNG rendering. `songloc.py` / `songmatch.py` — song localization and
  same-song matching. Others are one service each (`adam.py`, `jira.py`, `heygen.py`, …).

## 5. Next steps (v3)

1. **Row = a free sequence of parts with roles** (hook / body / packshot / any), instead of the fixed
   hook + body[] + pack. Old projects migrate on open. This is what the Clip / Pack / Board naming
   and the coloured assets on the Board build on.
2. Only then: split `server/app.py` by area the same way, and move the web code to real modules
   if it still pays off.

Rule for every step: v3 merges into v2/main only after Val has tested it.
