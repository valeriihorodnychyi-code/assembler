# Assembler — state and open threads

What is going on now. The working rules are in `/CLAUDE.md`, the file map in `ARCHITECTURE.md`.

## Branches
- **v2** — working branch. **main** — the team build (auto-update); 2.36.2 since 2026-12-29 (Val's OK). Roll back: tags
  `backup/main-2.25.4`, `backup/main-2.14.2`, `backup/main-2.6.4`.
- **v3** — retired since 2.3.0; the push script still sends it, nothing is developed there.
- Backups of the pre-merge state: tags `backup/v2-2.2.48`, `backup/v3-pre-merge`, `backup/main-2.2.48`
  and `../assembler_backups/` (a full git bundle + zips).

## Plan (agreed with Val 2026-12-22)
1. ✅ **2.5.1** — safe parallel cache, verified auto-update, CLAUDE.md. In main.
2. ✅ **2.6.0 render queue** (+ 2.6.1: exports in Rows) — in main. How it works: `ARCHITECTURE.md` §5.
   2.6.2: packshot fade cached. 2.6.3: Val's three UI ideas.
3. ✅ **2.7 Rows = parallel editing** — on v2, waits for Val's test: select rows, change headline / disclaimer / style / music /
   body / packshot together, every row before → after first (`web/js/18_bulk.js`). **NOW: Val tests, then we polish Rows (2.7.x).
   2.8 starts only when he says Rows is done (2026-12-23).**
   **Next big step, being planned with Val (2026-12-23), don't build it before the plan is agreed:** a table for the whole pack. Every
   creative = its frame + its blocks (body, packshot, music, look); take a block and draw it over several creatives; click a block =
   select everyone who uses it; «add a variant» = a copy with another block; a panel on the right (big preview, headline, render)
   instead of the bottom bar and the «Change rows» window. NO toy-brick look: the concept only. Names agreed: **Clip · Creative · Pack**
   (Edit · Rows · the table instead of Macro); Matrix goes away once the table does all it does. Prototype: claude.ai artifact
   «Assembler table concept».
   Val's answers (2026-12-23): a video pack = usually 5 creatives; Google = the same + 2 resizes each; main locs ES FR DE IT PT (+ EN),
   so up to 5 × 6 × 3 = 90 files. Locs = a stack under the original. Changes from the panel land at once (⌘Z), no Apply. A tidy grid that
   can be dragged and grouped, not free placement.
   Goal (Val, 2026-12-23): a fully working table by **3.0**, with Assembler's own look, but function first; he loves the way blocks land
   with a rising sound, keep it everywhere. Steps, each useful alone: ✅ (1) right panel in Rows, replaced the bottom bar + «Change rows»
   (2.8.0). Val tested it: loves the landing with sound, whole pack by default is fine; the preview in the panel was slow and useless → 2.9.0:
   ◎ the drum (his idea: Creative = ONE creative in focus, the others around it, blurred; Pack = the whole picture), the picture lives in the
   centre, the panel is only functions, one place to add a body, ⚡ Kinetic on / off for many, right-click a headline → Titles. Val likes it.
   2.10.0: smaller centre + ⌘-wheel, map on the left, spring, layers on the timeline, visual Headline. 2.11.0 (his 8 remarks): the board
   redraws only the rows that changed (`renderRowsStage` keeps `el._rows`), no second scheme over the open creative, cuts on the timeline,
   glow, parts fold up instead of falling, ♪ music with waves, fades and Q / W. Waits for his test.
   Val's answers (2026-12-23): Library drawer → into the panel: yes. THREE places, not four: **Creative · Pack · Render**, Render takes
   over from Matrix (names, time per part, queue, Save, ADAM). First finish the table and the pack; transitions made by the engine and one
   design for Edit and Rows come after.
   ✅ (2) ▤ Pack, the table (2.12.0), everything from the prototype that Val loved: select → a click puts it on all of them; nothing
   selected → the block is in the hand, click or draw over creatives; a click on a block = everyone who has it; frame selection;
   Replace / ＋ Variant; double-click = ◎ Creative. More than the prototype: drag to reorder, languages as a stack, search in the tray,
   right-click menu, render state on every card. Macro is gone, the views are called ▤ Pack · ◎ Creative · ▦ Matrix. Waits for his test.
   2.12.1 (his remarks on 2.11): tabs in one fixed place (`asmTabs`), double-click on a picture = that moment in Edit, a hook used as a
   body is a body (replaced and animated like one), two bodies: ＋ on a picture, numbers, ✕; in Pack «＋ Second body» or Shift.
   2.13.0 (his feedback on Pack: «like a game», variants are «імба»): ＋ Variant works for one action, then the new variants are selected and
   Replace is on; Space switches. Variants stand on a mat with the original, coloured tabs say what differs. 🖌 the setup of one creative on
   others. ▣ Render replaced Matrix: names, parts, state, «only new and changed», archive, Finished Work; merge moved to Pack (right-click).
   2.14.0: names by Val: ◎ Micro · ▤ Macro · ▣ Render (in the code still `rows`, `pack`, `render`). Variants are real children: they follow
   the original in everything they don't differ in (`tbFollow`, `h.vown`). He will see in real work whether that is useful: ask him.
   Removing: Delete on the selected, ✕ on a card, «Variants · N»; an original that goes leaves its first variant as the original.
   2.14.2 (2026-12-23) is in `main` by Val's word: the team tests Micro / Macro / Render now (before that main was 2.6.4, tag
   `backup/main-2.6.4`). He is going to work with 16:9 videos: expect remarks.
   2.15.0 (his idea): vertical Library parts in a 16:9 / 1:1 project are a card on a blurred background (`partFit`, `partPayload`,
   engine `card.only == "parts"`); the look is `cardCfg`. A saved wide project without `partFit` opens as «crop». Val tried 2.15 on real 16:9: good.
   2.16.0 is in `main` by Val's word (2026-12-23; before it 2.14.2, tag `backup/main-2.14.2`).
   2.16.0 (his ask): the parts have their own look, `partLook` (default: full height, no corners, no shadow), payload `card.parts`; `cardCfg` is the
   hook's card only. A project saved before with the card on keeps one look for all.
   **NEXT** (3) Library into the panel (search, add, languages; then the left drawer goes); (4) formats in the stack. For (4): today a
   project has ONE `ratio` (global), the queue keys a job by the row's name, so the same row in two formats would replace each other; the
   engine itself does 9:16 / 1:1 / 16:9 (no 4:5). The inbox folder is only in ◎ Micro.
4. **Pack control on the table** (was «2.8 Macro») — draft → checked → ready, languages, warnings, «render only what changed».
5. Then variants: hooks × headlines × bodies as rows.
6. **Assembler for any LLM (Val, 2026-12-26: «варто, якнайшвидше»).** Why: a producer (Alena Davydchik) made 5 «same visual, new text»
   variants of WF_135316 with Claude + Assembler in ~30 min each (WCP-34136…34140, «no motion work»). Volume, Jira WF video Var, last 30 days
   (counted 2026-12-26, December = date-heavy): 1668 Var, of them 395 `Variable = date-change` + 46 `communication` ≈ 409 text-only
   (~25 %, ~95 a week). Plan: stay an app for now, a thin MCP over the same `/api` (read + frame first; then edit + render; paid steps
   only with a confirmation and the price; keys never leave the app; a log of what the LLM did); later, when many people use it, the
   engine headless in the cloud. Open: who gets the keyed app (IT), a style picker / bridge for people who only talk to Claude.
   **Waiting for Val (2026-12-26):** Alena wrote that Slava (key engineer) and Alex (CEO) plan agents instead of freelancers for date /
   text updates, and Assembler could be the base. Idea: Val brings Slava a one-page doc — (1) the numbers above, (2) Alena's case
   (WCP-34136…34140), (3) what Assembler already does (revoice with timing, captions as the original, presets, preview = render, naming,
   ADAM), (4) how an agent plugs in (MCP over `/api` now, headless engine in the cloud later), (5) roles: engineering = hosting, keys,
   access, monitoring; MD team = owners of the styles, quality rules and the check of what agents ship, (6) open questions: cloud (CTO),
   keys (IT), who pays the credits. Val comes back with the go and the language (UA / EN) — don't write it before that.
   Style picker for chat-only people, agreed as the first MCP piece: one image = their own frame with 6–9 numbered presets («take 3»);
   later «like this creative» (style from a reference) and a bridge both ways (an «Open in Assembler» link · a «⧉ For Claude» code).

## Open threads
- **2.25.0 hierarchy (Val 2026-12-28, step 1):** ALL captions (Style) → THIS caption (`phraseStyles` record = preset name + diff over
  the base, `phraseCtrl`) → a WORD (accent / marker / fx). `25_hier.js` shows it: stripes per kind of change (Kinetic purple, Title
  yellow, Own style blue, Own animation green, Own place orange, Words red; `chgKindOf` by key) on caption cards and the Captions
  lane, tooltip = the fields; while `_sentEdit` edits a caption, each own field gets a dot (click = `chgResetField`, as all captions)
  and closed sections show dots on their header. Next: the Kinetic panel as summaries + a flyout on the right (agreed idea);
  Val's «Block out doesn't work on a custom Kinetic caption»: the engine gets the right out (checked); the likely cause is a caption
  made from a preset — the preset's In / Out override all captions. 2.25.4 shows those values too (dots, stripes, tooltip).
- **2.23.0 phrase wrap (Val 2026-12-28):** auto captions are cut by phrases, the way Val cuts them by hand: `subtitles._phrase_wrap`
  (= `phraseWrap` in 01_caption_rules.js, `tests/test_phrase_wrap.js` checks they match) picks captions and their lines together by
  cost: a break after a comma / a breath ≥ 0.1 s is free, before «and / but / if…» (strong) 0.5, before «to / is…» (weak) 1,
  elsewhere 3; a line ending on «I / you're / his…» (no_end) or a strong word +4; a word alone on a line +5, the sentence's last
  word alone +12; a line may run Max chars + 6 (over_cost 3 per char). Lists and costs live in `caption_rules.json → phrase_wrap`
  (`on:false` = the old greedy fill; `/api/caption_rules` returns the merged defaults). Measured on Val's body (session
  ffccd6df112d, his SRT kept outside the repo in ~/w/capt): caption breaks 66 → 79 %, line breaks 49 → 61 % like his edit.
  2.23.2 (Val: «Today is day / one» — he hears ONE phrase): pauses lead. A gap ≥ breath 0.2 s = a free line break, ≥ caption_pause
  0.3 s = a new caption (a line break across it +3, a caption break without it +1.5); words said across a pause don't share a line;
  a word said alone between pauses («Never,», «gone.») is not an orphan. Ordinary 0.02–0.15 s gaps between words cut nothing.
  Measured again: caption breaks 80 %, line breaks 59 %.
  2.23.4: phrasal verbs (`phrase_wrap.phrasal`, «give out», every verb form via `_pw_phrasal`, +15 for a break between them;
  `/api/caption_rules` sends the expanded `_phrasal_pairs` to the browser). Next (Val agreed 2026-12-28, «гарна ідея»): an LLM
  pass that only re-checks the breaks the rules can't judge (grammar, no pause) — and works for other languages, where we have
  only commas / pauses / length. Cost ≈ $0.002 (Haiku 5.5) – $0.04 (Sonnet 5.6) per 3.5-min body; needs an Anthropic API key
  (IT). Without the LLM the captions stay as the rules make them.
  2.24.0 ✨ Improve (Captions view, `#capsAiBtn` → `capsImprove` → `/api/captions/improve` → `engine/capfix.py`): the rules'
  layout + the pauses go to WaveSpeed Any LLM (the same key, ~$0.01 per block of ~220 words, blocks cut at sentence ends);
  the answer must give back every word unchanged and no line > Max chars + 8, else that block stays. It is written as the
  designer's breaks (soft / nl, the words of a line glued), so preview = render and Cmd+Z undoes it. Not yet run against the
  real LLM (credits): Val's first click is the real test.
  2.24.1: «seven min» found — local caption_rules.json files seeded by 1.9.24–2.0.0 kept text_rules min_number 2 (1–9 stay words)
  and the «local wins» merge never let the shipped 1 through. `_apply_caption_rules_path` now moves 2 → 1 once (`_migrated`).
  Val's test 2026-12-28: the ✨ LLM (gemini-2.5-flash) returned the rules' layout unchanged on a 1.5-min drama.
  Done: «seven min» (text rules not applied), the cause is not found — both transcribe paths clean.
- **Disclaimer (and headlines) show only over the hook**, not over the body and the packshot: titles are burned into the hook. Decide with
  Val / Legal Desk whether the disclaimer has to stay for the whole creative; then it becomes a layer over the finished cut.
- **2.7, not covered**: a mixed-language selection gets one text (no translation); «only the first title changes» when a row has several.
- **Caption = title, 2.20.0 (step 1 of Val's idea below):** right-click a caption → «▤ Title · this caption» puts `w.title` (id) on its
  words: engine `build_events` / lyrics `split_blocks` make it ONE event with every word (`title` on the event, `/api/layout` passes it),
  `compose._title_style` = no karaoke / word animation (In / Out stay); the preview does the same (`drawCaptions`, ev.title). It opens
  «✎ this caption's style» right away. Right-click a word of a plain caption on the paused frame = accent 1 → 2 → … → none (`_capHit`).
  2.20.1: several selected captions → one title (`capTitleMany`, one phrase record over the whole range); a title is not cut at scene
  cuts nor capped at 1.5 s, and a tall one is kept 6 % inside the frame (engine `render_subtitle_png` = `drawCaptions`).
  2.20.2: a title's lines by the real width (`compose._title_wrap`, 86 % of the frame, ↵ still breaks), not «Max chars»; a pool of
  ≥ 2 selected captions shows tabs ⚡ Kinetic · ▤ Title · 🎨 Own style left of the Text panel (`capPoolPaint`, `capStyleMany`).
  2.20.3: a title's words keep one region in `build_timeline` (majority wins), the timeline edge drag moves the caption's own
  phrase record with it, and `recFor(create)` widens a near match — dragging a title's left edge no longer splits off its first word.
- **2.22.17 (Val's first real task):** Macro → Style → «Aa Captions On / Off» for the selected rows (`BULK.style` c.caps → h.capsOff;
  2.22.15 made the render respect it). The Render board has the creative's name as an input before and after the render (`h.outName`);
  `deliverName(h)` = that name (or the clip's) + «_nSub» when the video goes out without captions (`hookHasCaps`), used by
  `creativeName` for the zip / posters / Finished Work. The recipe name stays the clip's: it is the render queue's key.
  «BODY_UP» = the creative into ADAM in parts (Val 2026-12-27). Example WCP-34014: Creative Parts «Hook_23578, Body_23292,
  Body_23545», the creative has _nSub + the final. Val: parts go without captions, but look into WITH ours (custom, not ADAM's
  auto-subs); packshots are all in ADAM already (add_cta, no packshot part). ADAM connector facts: submit_creative
  subtitles_burned_in=true keeps our captions (no auto-subs); a hook / body can hold several files (start_creative_part_upload with
  its part_id, each file Sub or nSub); numbers are reserved only on the final «yes»; set_creative_parts writes the order to Jira.
  Plan (not built, waiting for Val's go): Assembler renders per creative the hook and each body apart (nSub, optionally Sub);
  Claude uploads through the ADAM connector after showing every field; the first run on Adam_Stage.
- **Fonts without the letters, 2.22.14:** 28 of the 53 bundled fonts have no Cyrillic (Poppins = the default, Figtree,
  Bebas, Anton, Lato, Dancing Script, Space Grotesk, Syne, DM Serif, Instrument Serif, Abril, Archivo Black, Bungee, Permanent Marker,
  Shrikhand, Francois One). `styles.font_covers` / `font_for_text` (no new library: a missing letter = the font's .notdef bitmap) +
  `FONT_FALLBACK` (nearest font of the same feel that has them); `compose._fit_fonts` swaps the region's font, accents, karaoke line
  and Kinetic's three, and puts the change on the events (`e["fonts"]` → /api/layout → `drawCaptions` ev.fonts); old titles swap in
  `headline_layout` / `render_headline_png` (their canvas preview still uses the browser's own fallback).
- **Style → ▤ Title, 2.22.8 (Val: «тайтл – це тайтл, титри – це титри»):** a section like ⚡ Kinetic (`#grpTitleSt`,
  `renderTitleGroup`): editing a caption-title → the «Title - …» presets (cards show the font pair) + «Aa Caption again»; captions
  selected → «▤ Title · this caption / these N as one»; nothing → how to start. `isTitlePreset` keeps them out of the caption preset
  list and out of `presetNames()` (caption menus, Rows, the table). The old title in Extras stays until free text + Macro templates move.
  Animation in presets (agreed 2026-12-26): smooth, as performance ads do; 12 / 8 fps stays a manual choice (word effects, Kinetic).
- **Apple style + Frame rate, 2.27.0 / 2.28.0:** `animation.type="apple"`: a word floats up when it is SAID (a title: one after another from its start):
  `subtitles.apple_plan / apple_state`, `compose._apple_segs` = JS `appleSpan / appleAt`. Kinetic: `anim_word_state("apple")` on the word being said. `animation.fps` (0 = smooth) is for
  plain captions and titles; Kinetic keeps `lyrics.fps`.
- **Updates through Google Drive, 2.30.0:** `engine/selfupdate.py` (look / stage / swap_ready), `engine/ed25519.py`, `web/js/28_update.js`, `GET / POST /api/update`.
  Val sends a version with `Publish update to the team.command` (`tools/publish_update.py`: code of `main` → `Assembler Library/_update`, signed). The private key
  `packaging/publish_key.json` is git-ignored: never open, print or commit it. New release order: move `main` → Val pushes → Val publishes. The old GitHub update
  in the .app (`packaging/update.py`) fails quietly once the repository is private.
- **Simple panel, 2.29.0:** `web/js/27_simple.js` (`#spTop`, `#spBox` in the Style pane, `.ipane.spon` hides the old groups; since 2.36.3 every start opens in Simple, the choice is not remembered). It has no state
  of its own: `spSet(id, value)` writes the real controls and fires input / change. Pictures of presets come from `/api/preview_frame`.
  2.31.0: `spAct()` = what is ON for the text you work on, `spMode()` = the tab you look at (`sp.view`): Kinetic / Title change nothing until a click on a look; the Captions tab turns
  Kinetic off. `spSplit` = where a title's second font starts (`spSplitBest` picks it when a preset is put on), `spVidCols` = band colours from the frame.
- **Pen circle picks a word with time, 2.36.2:** `auto_accent: key` + `motion2: circle` → `lyrics.circle_word` (needs 1 s till the caption leaves), copy in `tools/cp_gallery/layout.js`. A word marked by hand wins.
- **Typewriter and cuts, 2.36.0:** animation type `typing` (letter by letter, plain captions, titles and Kinetic; the old `type` = Word by word): `subtitles.typed_state` = `typedState` (web/js/30_typing.js), the render passes `anim={"typed": letters per word, "cursor"}`;
- **A hung copy, 2.37.1:** `engine/portguard.py` at the start of `server.app.main()` (and a copy of it in `packaging/launcher.py`, needs a new .app): a live copy on the port → open it, a hung one of ours → close it, another program → leave it. `kill -USR1` writes the threads to `~/.assembler/hang.txt` (`hang_last.txt` after the next start). By hand: `Unfreeze Assembler.command`, which leaves `_assembler_hang.txt` next to the repo folder: read it to find why it hung. 2026-12-30 → 2027-01-02: the .app (3 days open, the Mac slept) stood IDLE in the event loop and answered nothing; the cause is not proven (256 open files in the .app is a guess, now 4096). 2.37.2: `portguard.watch` restarts a server that does not answer and leaves `~/.assembler/hang_last.txt`.
- **Difference, 2.37.0:** style field `blend` = `all` / `key` (control `blendMode`), a Kinetic look has it in `LOOKS[...]["blend"]` = `LYR_LOOKS[...].blend`. The letters are drawn in a marker colour, taken out into a mask (`engine/blend.py` `split_track`) and the video is turned over under it in the same ffmpeg pass (`graph`); the preview does the same on the canvas (`web/js/31_blend.js` `blDraw`). The letter keeps the opposite colour (GAIN = stronger), only its brightness is pushed to LIGHT / DARK (2.37.3: Val did not want it white / black). The numbers (STEP, FINE, GAIN, LIGHT, DARK, M, T) are in both files, change both. Where there is no video (preset pictures, `exact`, captions on alpha) the letters are white; `exact` is skipped for it in Edit. Chat Bubble never has it.
  `animation.cursor: false` hides the cursor. Torn labels stay whole. `style.cut_finish` (control `cutFinish`): a last word said less than 0.5 s before a scene cut keeps the caption over the cut (`subtitles.over_cut`, 0.7 s, never over the next caption) and it fades (`soft_out` / `ev.soft`).
  On for new packs; a project saved before has no key → off (`writeControls`), so its render does not change until someone switches it on.
- **«Assembler mini» (was «Mini Assembler»), the fitting room for CPs (its colours, logo and rainbow come from `web/css/app.css`; artifact `38ae11c7-2791-4025-85c0-ba8fbb58dee3`, since 2026-12-29, was a gallery of loops):** the CP types their own lines, puts a frame of their creative (or one of 9 winner frames) under them, changes fonts, colours, motion, size, plays once or in a loop, picks styles and copies a short note for the designer (names + what was changed + a link that opens the style). It writes nothing anywhere: no Jira, no upload. UA / EN switch (`en.js`). Kinetic has its own slower tempo (55%). Two modes: Play and Freeze (one whole caption, turned by hand). Before / after compares with the library look, the place excluded. Drag over words to accent several. Two taps on the chosen card at the top open the gallery over the page. The page scrolls by its own code (`glide`) and a caption is dragged by an invisible box (`#grab`): the browser's smooth scroll and a late `preventDefault` both failed on Val's phone, do not go back to them. The page draws with the preview's own JS (cut out of `web/js`), the kinetic / chat layout is a port. **Source and how to rebuild: `tools/cp_gallery/build.py`.** Changed `drawCaptions`, `drawLyric`, `buildEvents`, `lyrics.py`, `chat.py` or a preset → rebuild, look at it, update the artifact (keep `w/*.jpg` and `gifenc.js`, they are only there). Not in it: voice, transcription, video render. Checked against the engine: 116 kinetic layouts, same lines and sizes, within 7 px of 1920. Simple font pairs are grouped as «Варіанти» there; the same grouping in the app's own galleries waits for Val's yes. `tools/style_gallery.py` still makes loops (mp4) if a presentation needs them.
- **NEW tag, 2.35.0:** a style JSON with `"added": "YYYY-MM-DD"` (Kinetic: `spNew` in 27_simple.js, looks with `anim`) is first in its gallery with a green NEW for 60 days. Give every new preset this key. Old presets got their own fonts (Val: variety); the by-name Kinetic LOOKS were not touched, old projects would change.
- **Chat bubble, 2.34.0:** `engine/chat.py` + `web/js/29_chat.js` (same `chat_state` / `chatState`, compared by `tests/test_chat.py`). On when `plate.shape == "bubble"`: `plate.color` / `text_color` = the other person, `plate.color2` /
  `line2_color` = the speaker, `plate.side` "" (a dialogue, starts left) / start-right / left / right (one caption: its own style region). `chat.tag` at the end of `build_timeline` puts `event["chat"]` = {me, dots, prev, leave}; two `speaker`s in the words → a side each (2.35.0: who speaks first = the starting side),
  else the side changes after a sentence end. The first event of a caption starts up to 0.4 s before its first word when there is a pause (typing dots). No karaoke, In / Out or word animation there; paused and `exact` show the whole message.
- **Kinetic lockups, 2.33.0 (same library):** six LOOKS made by `lyrics._lockup` with `short` (blocks of up to 5 words, `_short_blocks`: costs by glue words, numbers, pauses) and one key
  word a block (`lockup_roles`; `GLUE`, `NUMS`). Their entrances are letter by letter: `GLYPH_ANIMS` trail / stack / blur / lockup / wipe / reflect, `glyph_len` + `glyph_state` (engine) = `glyphLen` + `glyphState`
  (02_kinetic.js, compared by `tests/test_lockups.py`); `_glyph_layer`, `_mirror_layer`, `halo`. The look brings its entrance (`lyrLookApply`), leaving it takes the entrance off. In plain captions these types fall back to rise.
  `wrap_mode: "one"` = one word on screen (Simple: Lines, 1 word), caption In `snap` = hard cut + push .86 to 1, preset Word Box. Next from the library: pills and outline fill.
- **New looks, 2.32.0 (from AI Video Library, `docs/CREDITS.md`):** `auto_accent` key / all (`lyrics.key_words`, set in `build_timeline`; words marked by hand win), `text_align` left
  (`line_x` = `LX`), `line2_color`, look `circle` (`fx_circle`, `circle_points`, `accent.pen`; `event.cap_end` closes the loop in time; `circle_state` = when the render needs a new frame),
  `plate.shape` tape + `color2` (each line drawn alone and turned: `event._tape` = `_tapePass`). Next from there: chat bubble, pills, outline fill, letter blur.
- **A caption is one thing, 2.31.0:** a title pins `lyrOn:false` in its own style (`titlePin`), Kinetic takes the title mark off (`titleOff`). 2.31.3: a title always goes WITH its look (`titleUndo` / `titleBare`): mark, second font, own style. Titles of old projects are touched only
  when Kinetic is turned on. **A title's band:** `plate.shape` rect / soft / slant, `plate.part` all / first / second (font): `subtitles._draw_bands` = drawCaptions (`SOFT_BAND`).
- **Mixed formats, 2.28.0:** `rowFmt(h)` (12_assemble.js): clips of different formats in a project → each video in its clip's own format; one format → the
  project's `ratio`. `compose.pillar_width` decides fill or blurred sides by the clip's proportions. Centred captions in 1:1 / 16:9 use the whole frame
  (`caption_column` = `capColumn`), the scrim always spans it. Editor layout: `--par`, `body.pack2` set in `fitVideo`.
- **Saving a preset, 2.31.0 (Val: only on purpose, no pop-up):** `presetSaveMenu` (05_style.js) from ＋ Save / 💾 Save preset…: new / into this one / Update for everyone (`IS_MAINTAINER`, `POST /api/styles/official`; a ★ copy with
  the same name moves to `~/.assembler/styles_trash`).
- **Presets tidied, 2.22.2:** every caption preset in `styles/` (and its copy in `BUILTIN_STYLES`) has margin_bottom 750 and a font_size
  that gives a 60 px capital H, so switching presets does not jump in height or size; «Title - …» presets have their own sizes and margin_bottom 620 (2.31.0; was 1250, on the face).
- **Karaoke by line, 2.22.0 (Val's favourite style, his reference WF_14960):** `karaoke.scope = "line"` + `karaoke.font_name`: the
  line that holds the active word is drawn by the accent pass under the key `_kl` (engine `render_subtitle_png` `_kl_ids`, preview
  `drawCaptions` `KL`), so it gets its own font and widths and stays centred; a real accent word keeps its own look; titles skip it.
  UI: Style → Karaoke → Highlight word / line + Line font (`karaokeScope`, `karaokeFont`). Preset `styles/Line Bold.json`.
  2.21.1: `_title_wrap` never splits glued words (`brk "glue"`, Shift+Backspace = `capJoinLine`, which also turns a stray `soft` inside a title into glue).
  2.21.0 · two-font titles: accent case `typed` (Aa = as typed; `build_events` keeps `otext`, `/api/layout` passes it, `drawCaptions`
  aCase uses it); `_title_wrap` measures each word in its accent's font / scale / case / tracking and moves one word down instead of a
  lone last word; Alt + right-click a word on the frame = accent for its whole line (`_capHit.pos[].li`); presets named «Title - …» in
  `styles/` are the ▤ Titles group of the Style rail, first while `_sentEdit` is a caption-title. Decided with Val: free moving stays
  Kinetic's; the Title tab's tools move into Style step by step (2.22 align + motion, 2.23 free text + Macro templates, then decide
  whether the Title tab goes).
  Not yet: Macro «first sentence = title» for many creatives, carrying the mark to dubbed languages, a long edge past the next caption.
- **The idea (Val, 2026-12-24): a caption becomes the title.** 2.17–2.19 titles are «raw»
  for him (accents only by *stars*, no shadow in looks, the panel / frame / text split). Plan agreed in words: right-click a caption →
  «Title»: all its words at once, its own place, styled with the Style tab (phrase style / preset), edges stretch past the speech,
  click a word = accent (as Kinetic's right-click), own text allowed. Open questions: does editing the title's text change the captions
  of those words; carrying the mark to dubbed languages; the disclaimer stays an old title; old titles / templates / Motion stay, maybe
  hidden for new projects; in Macro the template = a caption preset + «first sentence = title».
- **Titles on the frame, 2.19.0** (Val: «the same keys as Kinetic, no new menus»): `wireTitleDrag` (04): drag = title, Shift = line
  (`lines[i].dx/dy`), S = line size (`k`), S + Alt = title size, R = line tilt (`rot`), R + Alt = title tilt; double-click / right-click
  (16_headlines) = role down / up, on A⁺ right-click = its plate. ⌘Z: these snapshots carry `titles` (`txtSnap(label,true)`). Motion:
  `t.mIn / mOut / mD` → `motion` {in,out,d}; engine `title_motion` + `title_parts` + `title_frame`, the render gets a concat track
  (`compose._title_track`), 'exact' the same frame; an old `fade` without motion keeps the old ffmpeg fade. The text shadow of a look
  now lies over the plates (was under them: only lines with their own plate looked different).
- **Title templates, 2.18.0** (`24_title_tpl.js`): ☆ on a title card → `/api/title_templates` (~/.assembler/title_templates.json, this Mac,
  every project, not the shared styles folder). Edit: ☆ Templates row + «＋ Title from the speech». Macro: templates are «☆ name» blocks in the
  Headline pile; the chip next to «Headline» = `ttplMode`: «text of the creative» (its own h.titles headline, else its first sentence →
  the title while it is said and `h.cap_in` after it) or «the template's». A hook without own titles only shows the open clip's: not its text.
- **Titles, 2.17.0** (Val, the season of text overlays): a look has `t.ink`, `t.plateC`; a line (paragraph index) has `t.lines[i]` =
  {font, k, color, plate, caseMode} → engine `hl.lines`; `t.lalign` → `line_align` (the old `align` still does nothing when x is set —
  kept so old titles don't move). Plain titles have no line looks: to style parts, use a look. Edit: Q / W (`edTrimSide`), C / Q / W on a
  selected title (`hlSplitAt`, `hlEdgeAt`; `_hlSel` survives the ruler / transport). Not done: an icon row for the plain «More styling».
- **Captions bake, 2.15.1**: Val came back with a 10-min render (two Luxe hooks of ~30 s: a move on every word + tilt 5°). 75 % was Pillow turning
  the whole frame for every word; now only the part with the word (`lyrics._affine / _turn / _blur`, checked pixel for pixel on his project):
  ~1.0 s → ~0.1 s per picture in the VM. Not done: plain captions with an italic moving accent still slant the whole frame (`subtitles.py`,
  `lay.transform`); drawing frames in several processes.
- **How many renders at once**: 2 by default. Val's Mac, 5 creatives of ~4 min with a cached body: 13.2 s at 2 at once (22.8 / min).
  Other numbers not tried yet: Assemble → «2 at once ▾» → ⏱ Measure this Mac. Default: `_queue_at_once` (`server/app.py`).
- **Caption language stays per clip** (`capCur`): a pack can go out with mixed languages. Rows shows it («⚡ Kinetic · PT») for live
  captions; for an exported file the language isn't known.
- **2.8 «render only what changed»** can use the queue's `sig` (already computed for every row).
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
