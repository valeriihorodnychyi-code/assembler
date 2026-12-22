---
paths:
  - "web/**"
---
# Web code
- `web/js/NN_*.js` are joined in file-name order into one global scope and served as `/app.js`. A new file needs a
  prefix; a new top-level name must not exist in another file.
- `web/index.html` is markup only, styles go to `web/css/app.css`.
- Kinetic and headline drawing mirror `engine/lyrics.py` and `engine/subtitles.py`: same numbers on both sides.
- A preset font is written with its folder (`Figtree/Figtree-Bold.ttf`): the browser loads that exact path.
- Row parts are read with `rowSeq(h)` and changed with `rowItemSet / Add / Del / Move`, not by hand.
- State that must survive a reload goes into `projState()` / `projOpen()`; old projects must still open.
