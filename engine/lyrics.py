"""🎵 Lyrics mode (SUNO creatives): kinetic, non-linear captions sung word by word.

A song is cut into BLOCKS (a sung phrase). Inside a block every word gets a ROLE:
  hero  — 1–2 key words, huge and coloured ("7-minute", "Summer"),
  mid   — the next important words, medium,
  small — the glue ("and", "to", "isn't"), small and white.
Consecutive words of one role share a line, lines are stacked tight and aligned left /
right / stairs / zigzag, and the block sits somewhere in a zone of the frame. Words
appear exactly when sung (typewriter) and stay until the block changes.

Everything the designer changes lives ON THE WORDS, so undo / save / projects keep it:
  w["lrole"]  = "hero" | "mid" | "small"   — the word's role (overrides the auto pick)
  w["lseed"]  = int   (first word of a block) — 🎲 another composition for that block
  w["lpos"]   = {"dx", "dy"} px (first word of a block) — the block moved
  w["lline"]  = {"dx", "dy"} px (first word of a line) — the line moved
  w["lnx"]    = px — the word slid along its line (its rail)
  w["lny"]    = px — the word lifted off its line (Cmd+drag: one word anywhere)
  w["brk"]    = "soft" → a new block after this word, "nl" → a new line after it
  w["paint"]  = a 🎭 character colour

The layout is computed HERE once (server) — the preview just draws the placed words, and
the render draws the very same ones, so what you see is what you get.
Coordinates: x = px from the frame CENTRE (1080-wide reference), y = px from the block
centre, block centre = yc × frame height. A 1:1 / 16:9 render scales px by scale_factor.
"""
import math
import re
import zlib
try:
    import random
except ImportError:      # a frozen .app without the stdlib module — a tiny seeded PRNG is all we need
    class _R:
        def __init__(self, seed=0):
            self.s = (int(seed) & 0xFFFFFFFF) or 1
        def random(self):
            self.s = (1103515245 * self.s + 12345) & 0x7FFFFFFF
            return self.s / 0x7FFFFFFF
        def randrange(self, n):
            return int(self.random() * n) % max(1, n)
        def choice(self, seq):
            return seq[self.randrange(len(seq))]
    class random:            # noqa: N801 — same surface as the module
        Random = _R

from PIL import Image, ImageDraw, ImageFont, ImageFilter

from . import styles as st

REF_W = 1080
SMALL_WORDS = set("""a an the to of in on at for and or but with by as is are was were be been am
isn't aren't wasn't don't doesn't didn't can't won't my your our his her their this that these those it its
i i'm i've i'll we we're we've you you're you'll you've he she they so just how can could would will from
until till than then if when what who all up out into over no not do does did has have had me us them""".split())

LOOKS = {
    # the WalkFit blue / yellow serif look (example 1)
    "serif_bold": {
        "base": 150, "scales": {"small": 0.40, "mid": 0.58, "hero": 1.0},
        "fonts": {"small": "PlayfairDisplay-ExtraBold.ttf", "mid": "PlayfairDisplay-ExtraBold.ttf",
                  "hero": "PlayfairDisplay-ExtraBold.ttf"},
        "colors": {"small": [255, 255, 255, 255], "mid": [247, 201, 72, 255],
                   "hero": [[74, 163, 255, 255], [247, 201, 72, 255]]},
        "shadow": {"enabled": True, "blur": 7, "dx": 4, "dy": 6, "color": [0, 0, 0, 150]},
        "stroke": {"width": 0, "color": [0, 0, 0, 255]},
        "align": "auto",
    },
    # white serif + pink script heroes (example 2)
    "serif_script": {
        "base": 135, "scales": {"small": 0.34, "mid": 0.6, "hero": 1.0},
        "fonts": {"small": "PlayfairDisplay-ExtraBold.ttf", "mid": "PlayfairDisplay-ExtraBold.ttf",
                  "hero": "DancingScript-Bold.ttf"},
        "colors": {"small": [255, 255, 255, 255], "mid": [255, 255, 255, 255],
                   "hero": [[255, 95, 184, 255]]},
        "shadow": {"enabled": True, "blur": 6, "dx": 2, "dy": 4, "color": [0, 0, 0, 140]},
        "stroke": {"width": 0, "color": [0, 0, 0, 255]},
        "align": "zigzag",
    },
    # loud modern sans
    "bold_sans": {
        "base": 160, "scales": {"small": 0.36, "mid": 0.6, "hero": 1.0},
        "fonts": {"small": "Poppins-Bold.ttf", "mid": "Poppins-Bold.ttf", "hero": "Anton-Regular.ttf"},
        "colors": {"small": [255, 255, 255, 255], "mid": [255, 255, 255, 255],
                   "hero": [[255, 212, 0, 255], [255, 90, 44, 255]]},
        "shadow": {"enabled": True, "blur": 0, "dx": 5, "dy": 6, "color": [0, 0, 0, 200]},
        "stroke": {"width": 0, "color": [0, 0, 0, 255]},
        "align": "center",
    },
}

DEFAULT = {"enabled": False, "look": "serif_bold", "zone": [0.3, 0.62], "max_width": 0.84,
           "pause": 0.6, "max_words": 16, "seed": 0, "line_gap": 0.06,
           "cut_split": False}   # a sung line usually runs OVER the scene cuts; True = cut blocks at cuts


def config(style):
    """The lyrics block of a style with look defaults filled in."""
    raw = dict((style or {}).get("lyrics") or {})
    look = LOOKS.get(raw.get("look") or "serif_bold", LOOKS["serif_bold"])
    cfg = st._deep_merge(DEFAULT, look)
    return st._deep_merge(cfg, raw)


_FONTS = {}


def _font(name, size):
    size = max(8, int(round(size)))
    k = (name, size)
    if k not in _FONTS:
        p = st.resolve_font(name)
        try:
            _FONTS[k] = ImageFont.truetype(p, size) if p else ImageFont.load_default(size)
        except Exception:
            _FONTS[k] = ImageFont.load_default(size)
    return _FONTS[k]


MONTHS = set("january february march april may june july august september october november december "
             "jan feb mar apr jun jul aug sep sept oct nov dec".split())
UNITS = set("minutes minute mins min days day weeks week months month lbs lb pounds kg kilos sizes size steps "
            "hours hour seconds sec reps times percent %".split())

SCRIPT_HINTS = ("script", "pacifico", "caveat", "vibes", "allura", "satisfy", "sacramento", "brush", "hand")


def _is_script(font_name):
    n = str(font_name or "").lower()
    return any(h in n for h in SCRIPT_HINTS)


def _clean(w):
    return re.sub(r"[^\w'’\-]", "", (w or "").lower())


def auto_roles(words):
    cl = [_clean(w.get("word") or w.get("text")) for w in words]
    n = len(words)
    roles = ["small"] * n
    content = [i for i, c in enumerate(cl) if c and c not in SMALL_WORDS]
    if not content:
        content = list(range(n))
    heroes = {i for i in content if any(ch.isdigit() for ch in cl[i])}
    heroes.add(content[-1])                                   # the phrase lands on its last word
    # a number takes its partner with it: "7 minutes", "180 lbs", "November 1", "August 25"
    for i in sorted(h for h in heroes if any(ch.isdigit() for ch in cl[h])):
        for j in (i - 1, i + 1):
            if 0 <= j < n and (cl[j] in MONTHS or (j == i + 1 and cl[j] in UNITS)):
                heroes.add(j)
    if len(heroes) < 2 and len(content) > 2:
        heroes.add(max((i for i in content if i not in heroes), key=lambda i: len(cl[i])))
    rest = sorted((i for i in content if i not in heroes), key=lambda i: -len(cl[i]))[:2]
    for i in heroes:
        roles[i] = "hero"
    for i in rest:
        roles[i] = "mid"
    return roles


def split_blocks(words, cfg, cuts=None):
    """Sung phrases: break after brk=soft, a sentence end, a pause, a scene cut or max words."""
    blocks, cur = [], []
    cl = sorted(float(c) for c in (cuts or []))
    for k, w in enumerate(words):
        cur.append(w)
        nx = words[k + 1] if k + 1 < len(words) else None
        if nx is None:
            break
        t = str(w.get("word") or w.get("text") or "")
        gap = float(nx["start"]) - float(w["end"])
        cut = bool(cfg.get("cut_split")) and any(float(w["start"]) < c <= float(nx["start"]) for c in cl)
        if (w.get("brk") == "soft" or cut or gap > float(cfg["pause"]) or len(cur) >= int(cfg["max_words"])
                or (re.search(r"[.!?…]['\"»”]?$", t) and len(cur) >= 3) or nx.get("brk") == "block"):
            if w.get("brk") != "join":
                blocks.append(cur)
                cur = []
    if cur:
        blocks.append(cur)
    return blocks


def _aligns(kind, n, rnd):
    if kind == "auto":
        kind = rnd.choice(["left", "stairs", "zigzag", "left", "center", "right"])
    if kind == "zigzag":
        start = rnd.choice([0, 1])
        return [["left", "right"][(i + start) % 2] for i in range(n)]
    if kind == "stairs":
        return ["left" if i < n / 2 else "right" for i in range(n)]
    return [kind] * n


def layout_block(block, cfg, palette=None, block_index=0):
    """Place every word of one block. Returns {yc, words:[{text, x, y, size, font, color}]}."""
    n = len(block)
    from .subtitles import _clean_display
    _punct = cfg.get("_punct", False)
    _T = lambda w: _clean_display(str(w.get("word") or w.get("text") or ""), _punct)   # the style's Punctuation (Off / ?! / All)
    seed = block[0].get("lseed")
    seed = int(seed) if seed is not None else (zlib.crc32(f"{float(block[0]['start']):.2f}".encode()) + int(cfg.get("seed") or 0))
    rnd = random.Random(seed)
    roles = auto_roles(block)
    for i, w in enumerate(block):
        if w.get("lrole") in ("hero", "mid", "small"):
            roles[i] = w["lrole"]
    base = float(cfg["base"])
    maxw = REF_W * float(cfg["max_width"])
    ACC = cfg.get("_acc") or {}

    def _acc(w):   # ✦ the word's accent (True / "a1" → Accent 1, "a2"… → the others), or None
        a = w.get("accent")
        if not a:
            return None
        return ACC.get("a1" if (a is True or str(a) not in ACC) else str(a))

    def _wlook(i, r, size):
        """(font, size, text, tracking) of word i inside a line of role r at `size` — an accent can
        bring its own font, scale, case and letter spacing; the word keeps its place in the line."""
        w = block[i]
        t, fn, sz, trk = _T(w), cfg["fonts"][r], size, 0.0
        a = _acc(w)
        if a:
            if a.get("font_name"):
                fn = a["font_name"]
            sz = size * max(0.5, min(2.0, float(a.get("scale", 1.0) or 1.0)))
            cs = a.get("case") or ""
            t = t.upper() if cs == "uppercase" else (t.lower() if cs == "lowercase" else t)
            trk = float(a.get("tracking", 0) or 0) * (sz / max(1.0, base))
        return fn, sz, t, trk

    def _wlen(i, r, size):
        fn, sz, t, trk = _wlook(i, r, size)
        return _font(fn, sz).getlength(t) + trk * len(t)

    # lines: words of one role share a line; a hero starts its own line; brk=nl forces a break
    lines = []
    for i, (w, r) in enumerate(zip(block, roles)):
        txt = _T(w)
        size = base * float(cfg["scales"][r])
        f = _font(cfg["fonts"][r], size)
        if lines:
            L = lines[-1]
            trial = L["w"] + max(f.getlength(" "), size * 0.22) + _wlen(i, r, size)
            prev_nl = block[i - 1].get("brk") == "nl"
            if L["role"] == r and not prev_nl and (r != "hero" or trial <= maxw * 0.7) and trial <= maxw:
                L["items"].append(i)
                L["w"] = trial
                continue
        lines.append({"role": r, "items": [i], "w": _wlen(i, r, size), "size": size})
    # shrink a line that is still too wide
    for L in lines:
        if L["w"] > maxw:
            k = maxw / L["w"]
            L["size"] *= k
            L["w"] *= k
    aligns = _aligns(cfg.get("align") or "auto", len(lines), rnd)
    bw = max(L["w"] for L in lines)
    bx = -bw / 2
    # where every line starts — then the PATTERN rule: a short line of glue words ("I", "and my")
    # reads INTO the next line, so it hangs over that line's start (or, at the very end of a
    # block, under the previous line's end) instead of flying off to the other side alone
    for li, L in enumerate(lines):
        al = aligns[li]
        L["lx"] = bx if al == "left" else (bx + bw - L["w"] if al == "right" else -L["w"] / 2)
    for li, L in enumerate(lines):
        if L["role"] != "small" or aligns[li] == "center" or L["w"] > bw * 0.6:
            continue
        if li + 1 < len(lines):
            L["lx"] = lines[li + 1]["lx"]
        elif li > 0:
            P = lines[li - 1]
            L["lx"] = P["lx"] + P["w"] - L["w"]
    pal = {str(p.get("id")): p for p in (palette or []) if isinstance(p, dict) and p.get("id")}
    hero_cols = cfg["colors"]["hero"]
    if hero_cols and not isinstance(hero_cols[0], (list, tuple)):
        hero_cols = [hero_cols]
    hc = rnd.randrange(len(hero_cols)) if len(hero_cols) > 1 else 0
    placed, y = [], 0.0
    prev_b = None
    for li, L in enumerate(lines):
        r = L["role"]
        fname = cfg["fonts"][r]
        f = _font(fname, L["size"])
        txt = " ".join(_T(block[i]) for i in L["items"])
        l, t, rr, b = f.getbbox(txt, anchor="ls")
        for i in L["items"]:   # an accent can be taller (own font / scale / plate) — the line makes room
            if _acc(block[i]):
                fn2, sz2, t2, _k = _wlook(i, r, L["size"])
                _l, _t, _r, _b = _font(fn2, sz2).getbbox(t2, anchor="ls")
                pl = (_acc(block[i]).get("plate") or {})
                pad = float(pl.get("pad_y", 6)) if pl.get("enabled") else 0.0
                t, b = min(t, _t - pad), max(b, _b + pad)
        y = 0.0 if prev_b is None else y + prev_b + float(cfg["line_gap"]) * L["size"] + (-t)
        if prev_b is None:
            top0 = t
        prev_b = b
        lx = L["lx"]
        # ✋ the designer's moves: a LINE (its first word keeps {dx, dy}) and a WORD along its line (dx)
        lo = block[L["items"][0]].get("lline") or {}
        lx += float(lo.get("dx") or 0)
        ly = float(lo.get("dy") or 0)
        if r == "hero":
            col = hero_cols[hc % len(hero_cols)]
            hc += 1
        else:
            col = cfg["colors"][r]
        x = lx
        script = r == "hero" and _is_script(fname)
        for i in L["items"]:
            w = block[i]
            wt = _T(w)
            c = col
            wf = fname
            if script and any(ch.isdigit() for ch in wt):      # "November 1": the 1 in the serif, white
                wf, c = cfg["fonts"]["mid"], cfg["colors"]["mid"]
            p = pal.get(str(w.get("paint"))) if w.get("paint") else None
            if p and p.get("color"):
                c = p["color"]
            a = _acc(w)
            sz, wlen, extra = L["size"], None, {}
            if a:   # ✦ accent: its own look, same place in the line
                fn2, sz, wt, trk = _wlook(i, r, L["size"])
                wf, c = fn2, (a.get("color") or c)
                st_, sh_, pl_ = a.get("stroke") or {}, a.get("shadow") or {}, a.get("plate") or {}
                extra = {"acc": 1, "trk": round(trk, 2), "italic": bool(a.get("italic")),
                         "astroke": ({"width": float(st_.get("width", 6)), "color": list(st_.get("color") or [0, 0, 0, 255])} if st_.get("mode") == "own"
                                     else ({"width": 0} if st_.get("mode") == "none" else None)),
                         "noshadow": sh_.get("mode") == "none",
                         "plate": ({"color": list(pl_.get("color") or [255, 255, 255, 255]), "pad_x": float(pl_.get("pad_x", 14)),
                                    "pad_y": float(pl_.get("pad_y", 6)), "radius": float(pl_.get("border_radius", 10))} if pl_.get("enabled") else None)}
                wlen = _font(wf, sz).getlength(wt) + trk * len(wt)
            rec = {"i": i, "text": wt, "x": round(x + float(w.get("lnx") or 0), 1), "y": round(y + ly + float(w.get("lny") or 0), 1),
                   "size": round(sz, 1), "font": wf, "color": list(c), "role": r, "ln": li, "lf": L["items"][0]}
            rec.update(extra)
            placed.append(rec)
            _f = _font(wf, L["size"]) if wf != fname else f
            if wlen is None:
                wlen = _f.getlength(wt)
            x += wlen + max(f.getlength(" "), L["size"] * 0.22)   # script fonts have hair-thin spaces
        L["base"] = y
    bottom = y + (prev_b or 0)
    mid = (top0 + bottom) / 2
    pos = block[0].get("lpos") or {}
    for p in placed:
        p["y"] = round(p["y"] - mid + float(pos.get("dy") or 0), 1)
        p["x"] = round(p["x"] + float(pos.get("dx") or 0), 1)
    z0, z1 = cfg["zone"]
    yc = float(z0) + (float(z1) - float(z0)) * rnd.random()
    return {"yc": round(yc, 4), "words": placed,
            "shadow": cfg.get("shadow") or {}, "stroke": cfg.get("stroke") or {}}


def build_lyric_events(words, style, cuts=None):
    """Karaoke-like events: one per sung word, all words of the block placed, the first k shown."""
    cfg = config(style)
    cfg["_punct"] = style.get("punctuation", False)
    _acc = {"a1": st._deep_merge(st.DEFAULT_STYLE["accent"], style.get("accent") or {})}
    for a in (style.get("accents") or []):
        if isinstance(a, dict) and a.get("id") and a.get("id") != "a1":
            _acc[str(a["id"])] = st._deep_merge(st.DEFAULT_STYLE["accent"], a)
    cfg["_acc"] = _acc
    ws = [w for w in words if str(w.get("word") or w.get("text") or "").strip()]
    blocks = split_blocks(ws, cfg, cuts)
    palette = style.get("palette") if style.get("palette_on") is not False else []
    cl = sorted(float(c) for c in (cuts or []))
    events = []
    for bi, block in enumerate(blocks):
        lay = layout_block(block, cfg, palette, bi)
        nxt = blocks[bi + 1][0] if bi + 1 < len(blocks) else None
        last_end = float(block[-1]["end"])
        if nxt is not None:
            gap = float(nxt["start"]) - last_end
            bend = float(nxt["start"]) if gap <= 1.5 else last_end + 0.4
        else:
            bend = last_end + 0.4
        if cfg.get("cut_split"):
            for c in cl:
                if float(block[0]["start"]) < c < bend:
                    bend = c
                    break
        # ⇥ the end set by hand on the timeline wins over pauses and cuts (only the next block limits it)
        ce = block[-1].get("cend")
        if ce is not None:
            hi = float(nxt["start"]) if nxt is not None else float(ce)
            bend = max(float(block[-1]["start"]) + 0.04, min(float(ce), hi))
        from .subtitles import _clean_display as _cd
        lines = [[{"text": _cd(str(w.get("word") or w.get("text") or ""), cfg["_punct"]), "start": float(w["start"]), "end": float(w["end"]),
                   "accent": (w.get("accent") or False), "paint": w.get("paint") or None} for w in block]]
        for k, w in enumerate(block):
            s = float(w["start"])
            e = float(block[k + 1]["start"]) if k + 1 < len(block) else bend
            if e <= s:
                e = s + 0.04
            ev = {"start": s, "end": e, "lines": lines, "active_word_index": k, "lyric": lay}
            events.append(ev)
        if events and bi == len(blocks) - 1 and ce is None:
            events[-1]["_nat_end"] = last_end     # only the region's LAST block is re-bridged by build_timeline
    return events


def _draw_word(d, xy, text, font, trk, **kw):
    if not trk:
        d.text(xy, text, font=font, anchor="ls", **kw)
        return
    x, y = xy
    for ch in text:
        d.text((x, y), ch, font=font, anchor="ls", **kw)
        x += font.getlength(ch) + trk


ITALIC_K = 0.21   # = subtitles.ACCENT_ITALIC (the preview uses the same slant)


def render_png(event, filename, width, height, style_cfg, scale_factor=1.0, word_filter=None, **_):
    """Draw the placed words that are already sung (idx ≤ active) — plates, shadow, stroke, fill.
    ✦ accent words: own plate, stroke, italic, letter spacing; «no shadow» skips the shadow."""
    lay = event.get("lyric") or {}
    act = int(event.get("active_word_index", 0) or 0)
    s = float(scale_factor or 1.0)
    cx, cy = width / 2.0, float(lay.get("yc", 0.45)) * height
    txt = Image.new("RGBA", (width, height), (0, 0, 0, 0))       # words that cast the block shadow
    txt_ns = Image.new("RGBA", (width, height), (0, 0, 0, 0))    # accent words with «no shadow»
    plates = Image.new("RGBA", (width, height), (0, 0, 0, 0))
    pd = ImageDraw.Draw(plates)
    sk = lay.get("stroke") or {}
    vis = []
    for p in lay.get("words", []):
        i = int(p["i"])
        if i > act:
            continue
        if word_filter is not None and not word_filter(i, i == act):
            continue
        vis.append(p)
    for p in vis:
        f = _font(p["font"], float(p["size"]) * s)
        x, y = cx + float(p["x"]) * s, cy + float(p["y"]) * s
        trk = float(p.get("trk") or 0) * s
        ast = p.get("astroke")
        sw = int(round(float((ast if ast is not None else sk).get("width") or 0) * s))
        sc = tuple((ast if ast is not None else sk).get("color") or (0, 0, 0, 255))
        if p.get("plate"):
            P = p["plate"]
            l_, t_, r_, b_ = f.getbbox(p["text"], anchor="ls")
            wlen = f.getlength(p["text"]) + trk * max(0, len(p["text"]) - 1)
            xr = (-t_) * ITALIC_K * 0.5 if p.get("italic") else 0
            rect = [x + min(0, l_) - P["pad_x"] * s, y + t_ - P["pad_y"] * s, x + wlen + xr + P["pad_x"] * s, y + b_ + P["pad_y"] * s]
            rad = int(P["radius"] * s)
            (pd.rounded_rectangle(rect, radius=rad, fill=tuple(P["color"])) if rad > 0 else pd.rectangle(rect, fill=tuple(P["color"])))
        target = txt_ns if p.get("noshadow") else txt
        if p.get("italic"):
            one = Image.new("RGBA", (width, height), (0, 0, 0, 0))
            _draw_word(ImageDraw.Draw(one), (x, y), p["text"], f, trk, fill=tuple(p["color"]), stroke_width=sw, stroke_fill=sc)
            one = one.transform(one.size, Image.AFFINE, (1, ITALIC_K, -ITALIC_K * y, 0, 1, 0), resample=Image.BICUBIC)
            target.alpha_composite(one)
        else:
            _draw_word(ImageDraw.Draw(target), (x, y), p["text"], f, trk, fill=tuple(p["color"]), stroke_width=sw, stroke_fill=sc)
    out = Image.new("RGBA", (width, height), (0, 0, 0, 0))
    out.alpha_composite(plates)
    sh = lay.get("shadow") or {}
    if sh.get("enabled") and vis:
        a = txt.getchannel("A")
        col = sh.get("color") or [0, 0, 0, 150]
        layer = Image.new("RGBA", (width, height), tuple(col[:3]) + (0,))
        layer.putalpha(a.point(lambda v, _k=(col[3] if len(col) > 3 else 150) / 255.0: int(v * _k)))
        dx, dy = int(round(float(sh.get("dx") or 0) * s)), int(round(float(sh.get("dy") or 0) * s))
        shifted = Image.new("RGBA", (width, height), (0, 0, 0, 0))
        shifted.paste(layer, (dx, dy))
        b = float(sh.get("blur") or 0) * s
        if b > 0.3:
            shifted = shifted.filter(ImageFilter.GaussianBlur(b))
        out.alpha_composite(shifted)
    out.alpha_composite(txt)
    out.alpha_composite(txt_ns)
    out.save(filename)
    return filename

def apply_song_text(words, text):
    """The Suno lyrics fix misheard words and their LINES become the blocks.

    Singing is misheard far more than speech, so this trusts the lyrics more than the
    Jira aligner does: where the recogniser and the text disagree on a short stretch, the
    text wins and the stretch's timing is shared out over the text's words. Ad-libs the text
    doesn't have stay as heard. A text that doesn't match at all (< 40 %) changes nothing.
    Section tags like [Verse] / [Chorus] are skipped. Returns (words, fixes, n_blocks)."""
    import difflib
    from . import jira
    lines = []
    for ln in str(text or "").splitlines():
        ln = ln.strip()
        if not ln or (ln.startswith("[") and ln.endswith("]")) or (ln.startswith("(") and ln.endswith(")")):
            continue
        lines.append(ln.split())
    flat = [t for l in lines for t in l]
    if not words or not flat:
        return list(words or []), [], 0
    key = "word" if "word" in words[0] else "text"
    heard = [jira._norm(w.get(key, "")) for w in words]
    told = [jira._norm(t) for t in flat]
    sm = difflib.SequenceMatcher(a=heard, b=told, autojunk=False)
    if sm.ratio() < 0.4:
        return [dict(w) for w in words], [], 0
    ends, k = set(), 0
    for l in lines:
        k += len(l)
        ends.add(k - 1)
    out, fixes = [], []
    for op, i1, i2, j1, j2 in sm.get_opcodes():
        src = [dict(w) for w in words[i1:i2]]
        if op == "equal" or (op == "replace" and (i2 - i1) == (j2 - j1)):
            for d, w in enumerate(src):
                new = flat[j1 + d]
                if w.get(key) != new:
                    if op == "replace":
                        fixes.append({"from": w.get(key), "to": new})
                    w[key] = new
                w["_j"] = j1 + d
                out.append(w)
        elif op == "replace" and (i2 - i1) <= 4 and (j2 - j1) <= 4:
            a, b = float(src[0]["start"]), float(src[-1]["end"])
            step = (b - a) / (j2 - j1)
            fixes.append({"from": " ".join(str(w.get(key)) for w in src), "to": " ".join(flat[j1:j2])})
            for d in range(j2 - j1):
                w = dict(src[0])
                w.pop("brk", None)
                w.update({key: flat[j1 + d], "start": round(a + d * step, 3), "end": round(a + (d + 1) * step, 3), "_j": j1 + d})
                out.append(w)
        else:   # an ad-lib the text doesn't have, or a long mismatch: keep what was heard
            out.extend(src)
    n = 0
    for q, w in enumerate(out):
        j = w.pop("_j", None)
        if j in ends and q < len(out) - 1 and w.get("brk") not in ("nl", "join"):
            w["brk"] = "soft"
            n += 1
    return out, fixes, n + 1
