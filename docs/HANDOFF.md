# Assembler — state and open threads

What is going on now. The working rules are in `/CLAUDE.md`, the file map in `ARCHITECTURE.md`.

## Branches
- **v2** — working branch. **main** — the team build (auto-update); 2.5.1 since 2026-12-22 (Val's OK). Roll back: tag
  `backup/main-2.2.48`.
- **v3** — retired since 2.3.0; the push script still sends it, nothing is developed there.
- Backups of the pre-merge state: tags `backup/v2-2.2.48`, `backup/v3-pre-merge`, `backup/main-2.2.48`
  and `../assembler_backups/` (a full git bundle + zips).

## Plan (agreed with Val 2026-12-22)
1. ✅ **2.5.1** — safe parallel cache, verified auto-update, CLAUDE.md. In main.
2. **NEXT: 2.6.0 render queue** (Val runs it in a new chat on High effort) — every row is its own job: status, cancel, retry, the file appears when it is ready; Val keeps
   editing meanwhile. How many at once: measure on Val's Mac (VideoToolbox). `/api/batch_assemble` does the whole pack in
   one request today; `OP_TIMES` / `CONCAT_STATS` in `compose.py` are global and will mix up between parallel jobs.
3. **2.7 Rows = parallel editing** — select several rows, change headline / style / music / body / disclaimer together,
   with a preview of what will change.
4. **2.8 Macro = pack control** — draft → checked → ready, languages, warnings, «render only what changed».
5. Then variants: hooks × headlines × bodies as rows.

## UI / UX ideas from Val (2026-12-22): do them right after 2.6.0
1. **Titles: align to the centre.** A quick way to put a title / headline back in the middle of the frame.
2. **Double-click any slider = its default value.** For every setting, one shared handler, not one per slider. Includes sliders
   built in JS (title cards). Undo and the preset «changed» mark must work as after a normal drag.
3. **Logo finale plays the background.** When the logo clicks reach the final melody (`sfxLogo`, the 6th click in a row now;
   Val expects the 4th–5th), the app background plays a light animation in the brand colours (red / blue / green of the logo
   bars). Short, doesn't cover the video, respects reduced motion, works with sounds off too.

## Open threads
- **New .app needed** for the 2.5.1 updater fix: `packaging/update.py` is baked into the .app, `main` alone doesn't deliver it.
- **Headlines**: moves on the ▤ track have no Cmd+Z yet. Disclaimer text is a placeholder: wording from Legal Desk.
- **Sounds** (2.5.0): not checked by ear by Claude; Val listens for volume and annoyance.
- **Settings clean-up**: the ⚙ window is a long mix; split into cards like the Style tab.
- Preview freeze after a Kinetic «Custom» change: not reproduced; since 2.2.46 a bad frame is logged
  («⚠ Preview frame error: …»). Ask Val for the log text if it shows up.
- Kinetic captions in Rows: check on a real pack.
- Kinetic word wider than the frame: the line / block shrinks. Option: let the word break onto its own line.
- `server/app.py` (4 500 lines) could be split by area, after the queue.
- Later: Typewriter / Decode effects; Clip / Pack / Board naming and coloured assets; localizations nested under originals
  in Rows; Gemini judge; ADAPT tab.
