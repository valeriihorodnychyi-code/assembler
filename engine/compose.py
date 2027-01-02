"""Render orchestration: subtitles over the hook, optional body concat, multi-format.

This is the de-duplicated successor to magic_en.py / magic_loc.py. The browser only
designs; the actual pixels are produced here by Pillow + ffmpeg, keeping the fast
hardware-encoded path on Mac (see ffmpeg_utils.video_encoder).
"""
import os
import shutil
import tempfile
import hashlib
import subprocess
import threading
import uuid
from PIL import Image, ImageDraw, ImageFilter
import json
import math
from contextlib import contextmanager

from . import ffmpeg_utils as ff
from . import styles as st
from . import lyrics as _LYR
from . import chat as _CHAT
from . import blend as _BL
from .subtitles import build_events, render_subtitle_png, generate_shadow_asset, render_headline_png, title_parts, title_frame, title_motion
from . import lyrics as lyrics_mod
from . import subtitles as subtitles_mod   # compose_anim_frame (Pop / Rise in the render)



def _caption_key(event):
    return tuple((w.get("text"), round(float(w.get("start", 0)), 2)) for l in event.get("lines", []) for w in l)


def _caption_spans(tagged_events):
    """For every event: (caption start, caption end, ends before a gap?) — a caption = consecutive
    karaoke events with the same words, back to back."""
    n = len(tagged_events)
    out = [None] * n
    i = 0
    while i < n:
        j = i
        k = _caption_key(tagged_events[i][0])
        while j + 1 < n and _caption_key(tagged_events[j + 1][0]) == k and \
                abs(float(tagged_events[j + 1][0]["start"]) - float(tagged_events[j][0]["end"])) < 0.02:
            j += 1
        cs, ce = float(tagged_events[i][0]["start"]), float(tagged_events[j][0]["end"])
        gap = j + 1 >= n or float(tagged_events[j + 1][0]["start"]) > ce + 0.01
        for q in range(i, j + 1):
            out[q] = (cs, ce, gap)
        i = j + 1
    return out


class _HoldLayers:
    """📌 2.6.4 · a kinetic block with a held word is drawn in parts, because its words don't leave / arrive together
    (lyrics.io_group). Remembers how every frame of the event was drawn and draws one part of it when asked."""

    def __init__(self, event, sub_dir):
        self.dir, self.how, self.made = sub_dir, {}, {}
        self.groups = sorted({lyrics_mod.io_group(p) for p in (event.get("lyric") or {}).get("words", [])})   # (False, False) = stands still: at the bottom
        self.on = len(self.groups) > 1 or (bool(self.groups) and self.groups[0] != (True, True))

    def draw(self, event, path, *a, **kw):
        render_subtitle_png(event, path, *a, **kw)
        self.how[os.path.basename(path)] = lambda out, g: render_subtitle_png(
            event, out, *a, **kw, pick=lambda p: lyrics_mod.io_group(p) == g, backdrop=g == self.groups[0])

    def join(self, base, word, path, **kw):
        subtitles_mod.compose_anim_frame(base, word, path, **kw)
        b, w = os.path.basename(base), os.path.basename(word)
        self.how[os.path.basename(path)] = lambda out, g: subtitles_mod.compose_anim_frame(self.part(b, g), self.part(w, g), out, **kw)

    def part(self, fn, g):
        key = (fn, g)
        if key not in self.made:
            out = os.path.join(self.dir, f"{fn[:-4]}_g{int(g[0])}{int(g[1])}.png")
            self.how[fn](out, g)
            self.made[key] = out
        return self.made[key]


def _caption_io(segs, ev_start, span, anim, sub_dir, i, scale, fps=0, hold=None):
    """Split the In / Out windows of a caption into 1/30 s frames (🎞 or 1/fps — the kinetic Frame rate) and transform each one."""
    kin, kout = (anim or {}).get("in") or "none", (anim or {}).get("out") or "none"
    if (kin == "none" and kout == "none") or not span:
        return segs
    cs, ce, gap = span
    dio = max(0.05, min(1.0, float((anim or {}).get("io", 0.2) or 0.2)))
    # 2.2.44: Out plays even when the next caption follows right away (it used to need a gap,
    # so back-to-back captions never left — Val: «треба кінцівки відтягувати»)
    win = []
    if kin != "none":
        win.append((cs, min(ce, cs + dio)))
    if kout != "none":
        win.append((max(cs, ce - dio), ce))
    out, t, n = [], ev_start, 0
    for fn, d in segs:
        a, b = t, t + d
        cuts = {a, b}
        for w0, w1 in win:
            if w1 > a and w0 < b:
                if fps and fps > 0:   # 🎞 a step grid from the window's own start (= preview capIO)
                    nst = max(1, int(round((w1 - w0) * fps))); h_ = (w1 - w0) / nst
                    for k in range(nst + 1):
                        x_ = w0 + k * h_
                        if a < x_ < b:
                            cuts.add(x_)
                    continue
                lo, hi = max(a, w0), min(b, w1)
                steps = max(1, int(round((hi - lo) * 30)))
                for k in range(steps + 1):
                    cuts.add(lo + (hi - lo) * k / steps)
        pts = sorted(cuts)
        for x0, x1 in zip(pts, pts[1:]):
            if x1 - x0 < 1e-4:
                continue
            m = (x0 + x1) / 2
            inside = any(w0 <= m < w1 for w0, w1 in win)
            if not inside:
                out.append((fn, x1 - x0))
                continue
            pin = (x1 - cs) / dio if kin != "none" else 1.0
            pout = (ce - x0) / dio if kout != "none" else 1.0
            if hold is not None and hold.on:   # 📌 each part moves on its own, then they are put together
                st_ = [subtitles_mod.caption_io_state(kin if g[0] else "none", kout if g[1] else "none", min(1.0, pin), min(1.0, pout), scale)
                       for g in hold.groups]
                if all(a_ >= 0.999 and abs(s_ - 1) < 0.002 and abs(d_) < 0.5 for a_, s_, d_ in st_):
                    out.append((fn, x1 - x0))
                    continue
                full, fr = None, f"sub_{i}_io{n}.png"
                n += 1
                for g, (a_, s_, d_) in zip(hold.groups, st_):
                    tmp = os.path.join(sub_dir, f"sub_{i}_iog.png")
                    subtitles_mod.transform_caption_png(hold.part(fn, g), tmp, a_, s_, d_)
                    im = Image.open(tmp).convert("RGBA")
                    full = im if full is None else Image.alpha_composite(full, im)
                full.save(os.path.join(sub_dir, fr))
                out.append((fr, x1 - x0))
                continue
            al, sc, dy = subtitles_mod.caption_io_state(kin, kout, min(1.0, pin), min(1.0, pout), scale)
            if al >= 0.999 and abs(sc - 1) < 0.002 and abs(dy) < 0.5:
                out.append((fn, x1 - x0))
                continue
            fr = f"sub_{i}_io{n}.png"
            n += 1
            subtitles_mod.transform_caption_png(os.path.join(sub_dir, fn), os.path.join(sub_dir, fr), al, sc, dy)
            out.append((fr, x1 - x0))
        t = b
    # merge neighbours that show the same file (keeps the concat list short)
    merged = []
    for fn, d in out:
        if merged and merged[-1][0] == fn:
            merged[-1] = (fn, merged[-1][1] + d)
        else:
            merged.append((fn, d))
    return merged

def _tag_sides(tagged):
    """⇄ cap_col «alt»: each on-screen caption (the run of karaoke events with the same words) takes
    the other side from the one before — left, right, left… A phrase can pin its side by its own style."""
    side, last = "right", None
    for e, s_ in tagged:
        if e.get("lyric"):
            continue
        k = _caption_key(e)
        if k != last:
            side = "left" if side == "right" else "right"
            last = k
        e["side"] = side
    return tagged


def _title_wrap(event, style, fmt):
    """▤ 2.20.2 · a title's lines by the real width of its text in the frame, not by «Max chars» (so the other captions keep
    theirs); ↵ (brk "nl") still breaks. The preview gets these lines from /api/layout.
    2.21 · each word is measured in its OWN font (an accent: its font, size, case, letter spacing — a script line is wider
    than the caps above it), and a paragraph does not end on one lonely word when the line above can give it company.
    2.21.1 · glued words (brk "glue", Shift+Backspace in Captions) are never split, even past the width."""
    from .subtitles import load_font
    words = [w for line in event["lines"] for w in line]
    if not words:
        return event["lines"]
    W = (ff.DIMS.get(fmt) or (1080, 1920))[0] if fmt else 1080
    size = int(style.get("font_size", 80))
    f = load_font(st.resolve_font(style.get("font_name")), size)
    accs = {"a1": style.get("accent") or {}}
    for a in (style.get("accents") or []):
        if isinstance(a, dict) and a.get("id") and a.get("id") != "a1":
            accs[str(a["id"])] = dict(accs["a1"], **a)
    fonts = {}

    def wlen(w):
        t, a = str(w.get("text", "")), w.get("accent")
        if not a:
            return f.getlength(t)
        A = accs.get("a1" if a is True else str(a)) or accs["a1"]
        cs = A.get("case") or ""
        t = t.upper() if cs == "uppercase" else (t.lower() if cs == "lowercase" else ((w.get("otext") or t) if cs == "typed" else t))
        sz = max(8, int(size * max(0.3, min(3.0, float(A.get("scale", 1.0) or 1.0)))))
        fn = A.get("font_name") or style.get("font_name")
        k = (fn, sz)
        if k not in fonts:
            fonts[k] = load_font(st.resolve_font(fn) or st.resolve_font(style.get("font_name")), sz)
        return fonts[k].getlength(t) + float(A.get("tracking", 0) or 0) * len(t)

    maxw, sp = W * 0.86, f.getlength(" ")
    paras, cur = [], []
    for w in words:
        cur.append(w)
        if w.get("brk") == "nl":
            paras.append(cur)
            cur = []
    if cur:
        paras.append(cur)
    lines = []
    for para in paras:
        L = [(w, wlen(w)) for w in para]
        pl, cw, row = [], 0.0, []
        for w, ww in L:
            if row and cw + sp + ww > maxw and row[-1][0].get("brk") != "glue":   # 2.21.1: ⤒ Shift+Backspace glued these lines — they stay one
                pl.append(row)
                row, cw = [], 0.0
            cw = ww if not row else cw + sp + ww
            row.append((w, ww))
        if row:
            pl.append(row)
        # no lonely last word: the line above gives it its last word, if that still fits and leaves it 2+ words
        if len(pl) > 1 and len(pl[-1]) == 1 and len(pl[-2]) >= 3 and pl[-2][-2][0].get("brk") != "glue":
            mv = pl[-2][-1]
            if mv[1] + sp + pl[-1][0][1] <= maxw:
                pl[-2] = pl[-2][:-1]
                pl[-1] = [mv] + pl[-1]
        lines.extend([[w for w, _ in r] for r in pl])
    return lines


def _title_style(style):
    """▤ 2.20 · a caption marked as a title: the same style, but nothing word by word (no karaoke, no word animation);
    its In / Out (the caption's appear / leave) stays. = web/js/01_caption_rules.js drawCaptions (ev.title)."""
    s = dict(style)
    s["karaoke"] = dict(style.get("karaoke") or {}, enabled=False)
    s["karaoke_plate"] = dict(style.get("karaoke_plate") or {}, enabled=False)
    _a = style.get("animation") or {}
    s["animation"] = dict(_a, type=_a.get("type") if _a.get("type") in ("apple", "typing") else "none")   # 2.36.0: a title can be typed   # 2.27.0: Apple style runs from the caption's start, so a title has it too
    return s


def _fit_fonts(style, words):
    """🔤 2.22.14 · a font that can't draw the text of this region (Cyrillic in Poppins, Bebas, Figtree…) is swapped for the
    nearest one that can (styles.font_for_text) — the caption's font, its accents, the karaoke line, Kinetic's three. Returns
    (style, {what changed}) — the change goes to the preview with the events (/api/layout «fonts»)."""
    t = " ".join(str(w.get("word") or w.get("text") or "") for w in words)
    t = t + " " + t.upper()
    out, s = {}, style
    f0 = s.get("font_name")
    f1 = st.font_for_text(f0, t)
    if f1 != f0:
        s = dict(s, font_name=f1)
        out["base"] = f1
    acc = s.get("accent") or {}
    if acc.get("font_name"):
        a1 = st.font_for_text(acc["font_name"], t)
        if a1 != acc["font_name"]:
            s = dict(s, accent=dict(acc, font_name=a1))
            out.setdefault("acc", {})["a1"] = a1
    if s.get("accents"):
        new, ch = [], False
        for a in s["accents"]:
            if isinstance(a, dict) and a.get("font_name"):
                a2 = st.font_for_text(a["font_name"], t)
                if a2 != a["font_name"]:
                    a, ch = dict(a, font_name=a2), True
                    out.setdefault("acc", {})[str(a.get("id"))] = a2
            new.append(a)
        if ch:
            s = dict(s, accents=new)
    ka = s.get("karaoke") or {}
    if ka.get("font_name"):
        k1 = st.font_for_text(ka["font_name"], t)
        if k1 != ka["font_name"]:
            s = dict(s, karaoke=dict(ka, font_name=k1))
            out["kl"] = k1
    if (s.get("lyrics") or {}).get("enabled"):
        from . import lyrics as _ly
        fonts = dict((_ly.config(s).get("fonts") or {}))
        fx = {k: st.font_for_text(v, t) for k, v in fonts.items()}
        if fx != fonts:
            s = dict(s, lyrics=dict(s["lyrics"], fonts=fx))
            out["lyr"] = fx
    return s, out


def build_timeline(words, regions, lang="en", cuts=None, fmt=None):
    """Return events sorted by time, each tagged with the style that applies to it.

    `regions` is a list of {"start", "end"(nullable), "style"}. A single-style render
    is just one region covering the whole clip. `lang` selects the language-specific
    auto-caption rules (no_line_end stopwords).
    """
    # the same word twice at the same moment (a doubled transcript) is drawn once — two copies laid
    # out side by side looked like two captions on top of each other
    _seen, _dd = set(), []
    for w in words or []:
        k = (str(w.get("word") or w.get("text") or "").strip().lower(), round(float(w.get("start", 0)), 2))
        if k in _seen:
            continue
        _seen.add(k)
        _dd.append(w)
    words = _dd
    # group words by region (by word start time) so chunks never cross a style boundary
    groups = {i: [] for i in range(len(regions))}
    for w in words:
        ws = float(w["start"])
        ri = next((i for i, r in enumerate(regions)
                   if ws >= r["start"] and (r.get("end") is None or ws < r["end"])), len(regions) - 1)
        groups[ri].append(w)
    # ▤ 2.20.3 · a title stays whole: its words go to the region most of them are in, even when a word's
    # time was dragged out of the title's style (its first word moved to 0.00 s → it was a caption of its own)
    _tid = {}
    for i, g in groups.items():
        for w in g:
            if w.get("title"):
                _tid.setdefault(w["title"], {}).setdefault(i, []).append(w)
    for _t, by in _tid.items():
        if len(by) > 1:
            keep = max(by, key=lambda i: (len(by[i]), i))
            for i, ws_ in by.items():
                if i != keep:
                    groups[i] = [w for w in groups[i] if w.get("title") != _t]
                    groups[keep].extend(ws_)
            groups[keep].sort(key=lambda w: float(w["start"]))

    tagged = []
    for i, r in enumerate(regions):
        style = st.normalize(r["style"])
        style, _ff = _fit_fonts(style, groups[i])   # 🔤 2.22.14: fonts that have the letters of this text
        _n0 = len(tagged)
        tst = _title_style(style)
        if (style.get("lyrics") or {}).get("enabled"):      # 🎵 Lyrics (SUNO): free kinetic layout
            from . import lyrics as _ly
            for e in _ly.build_lyric_events(groups[i], (dict(style, _frame=fmt) if fmt else style), cuts):   # ⚡ kinetic knows the frame (16:9 / 1:1 → the whole width)
                tagged.append((e, tst if e.get("title") else style))
            if _ff:
                for e, _ in tagged[_n0:]:
                    e["fonts"] = _ff
            continue
        _wm = style.get("wrap_mode", "chars")
        _lim = style.get("words_per_line", 3) if _wm == "words" else style.get("max_chars_per_line", 15)
        evs = build_events(
            groups[i],
            _lim,
            style.get("text_case", "uppercase"),
            r.get("replacements", {}),
            wrap_mode=_wm,
            pause_gap=style.get("sentence_pause", 0.5),
            max_lines=style.get("max_lines", 1 if style.get("force_single_line") else 2),
            lang=lang,
            cuts=cuts,
            punctuation=style.get("punctuation", False),
            cut_finish=bool(style.get("cut_finish")),
        )
        for e in evs:
            if e.get("title"):
                e["lines"] = _title_wrap(e, style, fmt)
            elif style.get("auto_accent") in ("key", "all"):   # ✦ 2.32.0: a look with a key word finds it itself, unless you marked one here
                _kw = [w for ln in e["lines"] for w in ln]
                if _kw and not any(w.get("accent") for w in _kw):
                    from . import lyrics as _ly
                    if style["auto_accent"] == "key" and (style.get("accent") or {}).get("motion2") == "circle":   # ◯ 2.36.2: the pen needs time
                        _s0 = _kw[0].get("start")
                        _ks = _ly.circle_word(_kw, max(float(x["end"]) for x in evs if x.get("lines") and x["lines"][0] and x["lines"][0][0].get("start") == _s0))
                    else:
                        _ks = _ly.key_words(_kw, style["auto_accent"])
                    if len(_kw) > 1 or style["auto_accent"] == "all":
                        for _i in _ks:
                            _kw[_i]["accent"] = True
            if _ff:
                e["fonts"] = _ff   # the preview draws with the same fonts
            tagged.append((e, tst if e.get("title") else style))
    tagged.sort(key=lambda es: es[0]["start"])
    # A region (a caption / sentence / voice with its own style) is laid out on its own, so its LAST
    # caption used to end as if the clip ended there — it vanished early instead of holding until the
    # next caption. Bridge region boundaries exactly like captions inside one region.
    cl = sorted(float(c) for c in (cuts or []))
    for k in range(len(tagged) - 1):
        e = tagged[k][0]
        nat = e.pop("_nat_end", None)
        if nat is None:
            continue
        nxt = float(tagged[k + 1][0]["start"])
        gap = nxt - float(nat)
        end = nxt if gap <= 1.5 else min(nxt, float(nat) + 0.4)
        for c in ([] if e.get("title") else cl):      # never across a scene cut (a title: through them)
            if e["start"] < c < end:
                x = subtitles_mod.over_cut(float(e["start"]), float(nat), c, nxt) if tagged[k][1].get("cut_finish") else None   # ✂ 2.36.0
                end = c if x is None else x
                if x is not None and x > c + 0.01:
                    e["soft_out"] = True
                break
        if end > e["start"]:
            e["end"] = end
    if tagged:
        tagged[-1][0].pop("_nat_end", None)
    if any(str((s_ or {}).get("cap_col") or "").lower() == "alt" for _e, s_ in tagged):
        _tag_sides(tagged)
    _CHAT.tag(tagged, cuts)   # 💬 2.34.0
    _anim_fit(tagged)
    _circ = lambda s_: any((a_ or {}).get("motion2") == "circle" for a_ in [s_.get("accent")] + list(s_.get("accents") or []))
    if any(not e.get("lyric") and (_circ(s_) or any(w.get("fx2") == "circle" for ln in e["lines"] for w in ln)) for e, s_ in tagged):   # ◯ 2.32.0: when each caption leaves, so the pen closes its loop in time
        for (e, _s), sp_ in zip(tagged, _caption_spans(tagged)):
            if sp_:
                e["cap_end"] = round(float(sp_[1]), 3)
    return tagged


ANIM_READ = 0.5   # 2.24.4: the last word's In takes at most this share of its time on screen — the rest it is still


def _anim_fit(tagged):
    """2.24.4 (Val): the last word of a caption said right before it leaves (a cut) used to pop in for its whole few
    frames and was never read. Now each caption gets ONE word-animation length («afit», the same for all its words):
    the style's speed, or shorter, so the last word is settled for at least half of its time. Preview = render."""
    groups = {}
    for e, _s in tagged:
        if e.get("title") or e.get("lyric") or not e.get("lines") or not e["lines"][0]:
            continue
        groups.setdefault(round(float(e["lines"][0][0]["start"]), 3), []).append(e)
    for evs in groups.values():
        ce = max(float(x["end"]) for x in evs)
        last = max(float(w["start"]) for ln in evs[0]["lines"] for w in ln)
        fit = max(0.05, (ce - last) * ANIM_READ)
        for x in evs:
            x["afit"] = round(fit, 3)


def _apple_segs(event, style, span, draw, sub_dir, i, size, font, scale, draw_scrim, fps, cache=None):
    """2.27.0 · one event of a caption in Apple style → [(png, seconds)]: the plate and every word are drawn once, then
    put together frame by frame while words are on their way (subtitles.apple_state). cache: the layers of this caption,
    shared by its karaoke events."""
    W, H = size
    S = subtitles_mod
    es, ee = float(event["start"]), float(event["end"])
    cs, ce = (span[0], span[1]) if span else (es, ee)
    an = style.get("animation") or {}
    lines = event.get("lines") or []
    flat = [(w, li) for li, ln in enumerate(lines) for w in ln]
    n, title = len(flat), bool(event.get("title"))
    t0, d = S.apple_plan([float(w.get("start") or cs) - cs for w, _ in flat], ce - cs, an.get("speed", 0.25), title)
    fx = S.event_has_fx(event, style)
    F = fps if fps > 0 else 30
    px = float(style.get("font_size", 80)) * scale * (H / 1920.0 if S.caption_column(W, H, style, event) is not None else 1.0)
    bare = dict(style, plate=dict(style.get("plate") or {}, enabled=False))
    act = int(event.get("active_word_index", 0) or 0)
    al = flat[act][1] if 0 <= act < n else -1
    cache = cache if cache is not None else {}
    if cache.get("cs") != (cs, ce):
        cache.clear()
        cache["cs"] = (cs, ce)
    tmp = os.path.join(sub_dir, f"apple_{i}.png")

    def _im(st_, **kw):
        draw(event, tmp, W, H, font, st_, scale, **kw)
        with Image.open(tmp) as im:
            return im.convert("RGBA").copy()

    def _word(q, t):
        mk = lambda: _im(bare, draw_scrim=False, fx_t=t, word_filter=lambda idx, a_, _q=q: idx == _q)
        if fx:
            return mk()
        k = ("w", q, q == act, flat[q][1] == al)
        if k not in cache:
            cache[k] = mk()
        return cache[k]

    segs, k = [], max(0, int(math.floor((es - cs) * F + 1e-6)))
    while n:
        a = max(es, cs + k / F)
        if a >= ee - 1e-4:
            break
        T = (k + 1) / F   # like every other move: a frame shows the state at its end
        vis = [q for q in range(n) if T > t0[q] + 1e-9]
        on = (lambda idx, a_, _v=frozenset(vis): idx in _v)
        fr = f"sub_{i}_{len(segs)}.png"
        out = os.path.join(sub_dir, fr)
        if any(T < t0[q] + d * S.APPLE_DONE for q in vis):
            k += 1
            pk = ("p", tuple(vis) if not title else 0)
            if pk not in cache:
                cache[pk] = _im(style, draw_scrim=draw_scrim, plate_only=True, word_filter=None if title else on)
            sts = [S.apple_state(T, t0[q], d, an.get("strength", 1.0), px) for q in vis]
            S.compose_apple_frame(cache[pk], [_word(q, a) for q in vis], sts, out, base_alpha=sts[0][0] if title else 1.0)
        elif fx:   # a word with its own effect goes on moving after it has landed
            k += 1
            draw(event, out, W, H, font, style, scale, draw_scrim=draw_scrim, fx_t=a, word_filter=on)
        else:      # everything said so far stands still: one picture up to the next word
            nx = min((t0[q] for q in range(n) if q not in vis), default=1e9)
            k += 1
            while (k + 1) / F <= nx + 1e-9 and cs + k / F < ee:
                k += 1
            draw(event, out, W, H, font, style, scale, draw_scrim=draw_scrim, word_filter=on)
        b = min(ee, cs + k / F)
        segs.append((fr, max(0.001, b - a)))
    draw(event, os.path.join(sub_dir, f"sub_{i}.png"), W, H, font, style, scale, draw_scrim=draw_scrim, **({"fx_t": ee} if fx else {}))
    return segs or [(f"sub_{i}.png", ee - es)]


def pillar_width(fmt, w, h):
    """2.27.1 · width of the picture when a narrower clip stands on a blurred background in a 16:9 / 1:1 frame, else None
    (it fills the frame). By the clip's OWN proportions: a 1:1 clip used to be taken for a vertical one and squeezed to 9:16."""
    TW, TH = ff.DIMS[fmt]
    if fmt not in ("16:9", "1:1") or not w or not h or w / float(h) >= TW / float(TH) * 0.9:
        return None
    return int(TH * w / float(h))


def render_format(video_path, tagged_events, fmt, output_path, work_dir,
                  body_path=None, scale_factors=None, bitrates=None, smart_trim=False,
                  hold_last=False, headline=None, src_trim=None, alpha=False):
    """Render a single aspect ratio to output_path.

    alpha=True (2.2.27): captions + titles ONLY on a transparent frame, with the clip's sound —
    a ProRes 4444 .mov for After Effects / Premiere (the picture of the clip is not in it).

    src_trim=(in, out): read only that part of the source (input-seek, frame-accurate because we
    re-encode anyway). Lets the assemble do trim + captions in ONE encode instead of two."""
    scale_factors = scale_factors or st.DEFAULT_SCALE_FACTORS
    bitrates = bitrates or {"temp_hook": "35M", "final_export": "8M"}
    TARGET_W, TARGET_H = ff.DIMS[fmt]
    scale = 1.0   # NO per-format scaling — font px is absolute, identical caption in every format (9:16 look)

    input_w, input_h = ff.get_video_size(video_path)
    vid_w = pillar_width(fmt, input_w, input_h)
    duration = ff.video_stream_duration(video_path)   # the PICTURE, not a longer audio tail
    src_ss = 0.0
    if src_trim:
        src_ss = max(0.0, float(src_trim[0]))
        duration = max(0.1, min(duration, float(src_trim[1])) - src_ss)

    # Smart trim (originals only): cut just after the last spoken word.
    render_duration = duration
    if smart_trim and tagged_events:
        last_end = max(e["end"] for e, _ in tagged_events)
        render_duration = min(duration, last_end + 0.1)
        tagged_events = [(e, s) for e, s in tagged_events if e["start"] < render_duration]
        if tagged_events:
            e, s = tagged_events[-1]
            e["end"] = render_duration

    # Optional legacy behaviour (off by default): keep the last caption until the clip ends.
    # Default is OFF so the last caption respects its capped end from build_events and never
    # freezes over trailing b-roll / the packshot.
    # Per-style switch too: "Hold last caption to the end" lives in the style JSON, so a preset
    # remembers it. Off = the last caption gets a short readable tail (default, keeps it off
    # packshots/next scenes); on = it stays until the clip ends (good for a hook that ends on a
    # frame where the text should remain).
    if not hold_last and tagged_events:
        hold_last = bool((tagged_events[0][1] or {}).get("hold_last"))
    if hold_last and tagged_events:
        tagged_events[-1][0]["end"] = render_duration

    # Robust subtitle tiling. The subtitle track below is a SEQUENTIAL concat of PNGs
    # (each with a duration). If any event overlaps the next — which the +0.1s min-duration
    # guard can cause for densely-timed words (fast speech / Scribe) — the concat timeline
    # drifts and later captions get pushed past the clip end and DROPPED on render (while the
    # time-based preview still shows them). Enforce a strict gap-or-touch timeline so every
    # caption lands exactly on its timecode and nothing falls off.
    if tagged_events:
        tagged_events.sort(key=lambda es: float(es[0]["start"]))
        # ceiling for a caption's end: normally the clip length, but "hold last caption to end"
        # needs slack past it (the encoded file runs a few frames longer than the probed input)
        _max_end = render_duration
        _clean = []
        for _i, (e, s) in enumerate(tagged_events):
            st_ = max(0.0, float(e["start"]))
            en_ = min(float(e["end"]), _max_end)
            if _i + 1 < len(tagged_events):
                en_ = min(en_, float(tagged_events[_i + 1][0]["start"]))
            if en_ - st_ < 0.02:      # swallowed by an overlap → skip (a 0/neg duration corrupts the concat)
                continue
            e["start"], e["end"] = st_, en_
            _clean.append((e, s))
        tagged_events = _clean

    temp_hook = os.path.join(work_dir, "temp_hook.mp4")
    temp_shadow = os.path.join(work_dir, "temp_shadow.png")
    sub_dir = tempfile.mkdtemp(dir=work_dir)

    cmd = ["ffmpeg"] + (["-ss", f"{src_ss:.6f}"] if src_ss > 0 else []) + ["-t", f"{render_duration}", "-i", video_path]

    # Background composition (letterbox + blurred bg + drop shadow for vertical-in-wide).
    if alpha:   # transparent frame: only the captions go on it (the clip stays input 0 for its sound)
        fc = f"color=c=black@0.0:s={TARGET_W}x{TARGET_H}:r=30:d={render_duration + 0.5:.3f},format=rgba[bg]; "
        sub_idx = 1
    elif vid_w:
        x_off = int((TARGET_W - vid_w) / 2)
        generate_shadow_asset(vid_w, TARGET_H, TARGET_W, TARGET_H, temp_shadow)
        cmd += ["-i", temp_shadow]
        fc = (f"[0:v]fps=30,scale={TARGET_W}:{TARGET_H}:force_original_aspect_ratio=increase,"
              f"crop={TARGET_W}:{TARGET_H},boxblur=40,colorchannelmixer=rr=0.4:gg=0.4:bb=0.4[bgd]; "
              f"[bgd][1:v]overlay=0:0[bgs]; [0:v]fps=30,scale={vid_w}:{TARGET_H},setsar=1[fg]; "
              f"[bgs][fg]overlay={x_off}:0[bg]; ")
        sub_idx = 2
    else:
        fc = (f"[0:v]fps=30,scale={TARGET_W}:{TARGET_H}:force_original_aspect_ratio=increase,"
              f"crop={TARGET_W}:{TARGET_H},setsar=1[bg]; ")
        sub_idx = 1

    # #12 Continuous scrim: when scrim is on, render it as ONE faded band spanning the whole
    # caption window instead of a hard per-caption band. It fades IN before the first caption
    # and OUT after the last, so it no longer "pops" with the first title and never blinks
    # between captions. The text PNGs then skip their own scrim (draw_scrim=False).
    base_label = "[bg]"
    scrim_cfg = (tagged_events[0][1].get("scrim") if tagged_events else None) or {}
    use_scrim = bool(scrim_cfg.get("enabled")) and bool(tagged_events)
    if use_scrim:
        win_start = min(float(e["start"]) for e, _ in tagged_events)
        win_end = min(render_duration, max(float(e["end"]) for e, _ in tagged_events))
        fade = max(0.0, float(scrim_cfg.get("fade", 0.25)))
        scrim_start = max(0.0, win_start - fade)          # fully faded in by the time the first caption appears
        tallest = max((e for e, _ in tagged_events), key=lambda e: len(e.get("lines", [])))
        scrim_png = os.path.join(sub_dir, "scrim.png")
        render_subtitle_png(dict(tallest), scrim_png, TARGET_W, TARGET_H,
                            st.resolve_font(tagged_events[0][1].get("font_name")),
                            tagged_events[0][1], scale, scrim_only=True)
        cmd += ["-loop", "1", "-t", f"{render_duration}", "-i", scrim_png]
        _fin = max(0.001, fade)
        fc += (f"[{sub_idx}:v]format=yuva420p,"
               f"fade=t=in:st={scrim_start:.3f}:d={_fin:.3f}:alpha=1,"
               f"fade=t=out:st={win_end:.3f}:d={_fin:.3f}:alpha=1[scr]; "
               f"[bg][scr]overlay=0:0[bgsc]; ")
        base_label = "[bgsc]"
        sub_idx += 1

    # Subtitle stream via concat demuxer (one overlay for the whole track).
    if not tagged_events:
        last_v = base_label
    else:
        blank = os.path.join(sub_dir, "blank.png")
        Image.new("RGBA", (TARGET_W, TARGET_H), (0, 0, 0, 0)).save(blank)
        subs_txt = os.path.join(sub_dir, "subs.txt")
        with open(subs_txt, "w") as f:
            current = 0.0
            # 🎬 caption In / Out: which events make up one on-screen caption (same words, back to back)
            _cio = _caption_spans(tagged_events)
            _apple_cache = {}
            for i, (event, style) in enumerate(tagged_events):
                event, style = _BL.prep(event, style)   # ◐ 2.37.0
                if event["start"] > current:
                    f.write("file 'blank.png'\n")
                    f.write(f"duration {event['start'] - current:.3f}\n")
                png = f"sub_{i}.png"
                font = st.resolve_font(style.get("font_name"))
                _an = style.get("animation") or {}
                _atype = _an.get("type")
                _ev_len = float(event["end"]) - float(event["start"])
                _hold = _HoldLayers(event, sub_dir) if event.get("lyric") else None
                _draw, _join = (_hold.draw, _hold.join) if (_hold and _hold.on) else (render_subtitle_png, subtitles_mod.compose_anim_frame)
                segs = []   # (png, seconds) for this event, then caption In / Out on top
                # 🎵 Slam / Slide / Marker / Letters are Lyrics moves; normal captions get the
                # nearest classic one (same mapping as the preview's animKind())
                _glk = bool(event.get("lyric")) and _atype in _LYR.GLYPH_ANIMS   # ◆ 2.33.0: letters / roles, each word as long as it needs
                _lyr_kind = bool(event.get("lyric")) and (_atype in _LYR.LYRIC_ANIMS or _glk)
                if not event.get("lyric") and _atype in _LYR.LYRIC_ANIMS + _LYR.GLYPH_ANIMS:
                    _atype = {"slam": "pop", "slide": "rise", "marker": "pop", "letters": "type"}.get(_atype, "rise")
                    style = dict(style, animation=dict(_an, type=_atype))
                _pfps = 0 if event.get("lyric") else int(float(_an.get("fps") or 0))   # 2.27.0: Style → Animation → Frame rate (plain captions, titles)
                _lay = event.get("lyric") or {}
                _fps = int(float(((style.get("lyrics") or {}).get("fps")) or 0)) if event.get("lyric") else 0   # 🎞 «on twos»: the kinetic moves at 8–24 fps
                _act = int(event.get("active_word_index", 0) or 0)
                if _glk:
                    _gw = next((w for w in (_lay.get("words") or []) if int(w.get("i", -1)) == _act), {})
                    _an = dict(_an, speed=_LYR.glyph_len(_atype, _gw.get("role") == "hero", len(str(_gw.get("text") or ""))) * max(0.3, float(_an.get("speed", 0.3) or 0.3) / 0.3))
                _fxw = [w for w in (_lay.get("words") or []) if (w.get("fx") or w.get("fx2")) and int(w.get("i", 0)) <= _act] if event.get("lyric") else []
                if _atype == "typing" and (style.get("plate") or {}).get("shape") == "tape" and (style.get("plate") or {}).get("enabled"):
                    _atype = "type"   # ▰ a torn label comes whole
                    style = dict(style, animation=dict(_an, type="type"))
                if _atype == "typing" and not event.get("chat"):   # ⌨ 2.36.0: letter by letter, a new picture only when a letter or the cursor changes
                    _tw = [w for ln in event["lines"] for w in ln]
                    _sp = _cio[i] or (float(event["start"]), float(event["end"]), True)
                    _ts = lambda t: subtitles_mod.typed_state([float(w["start"]) for w in _tw], [len(w["text"]) for w in _tw], float(_sp[0]), float(_sp[1]), t,
                                                              _an.get("speed", 0.25), bool(event.get("title")), _an.get("cursor", True))
                    _fxon = bool(_fxw) or subtitles_mod.event_has_fx(event, style)
                    _was = None
                    for _k in range(max(1, int(math.ceil(_ev_len * 30 - 1e-6)))):
                        _tk = float(event["start"]) + _k / 30.0
                        _a0, _a1 = round(_k / 30.0, 3), round(min(_ev_len, (_k + 1) / 30.0), 3)
                        _cn, _con = _ts(_tk)
                        _key = (tuple(_cn), _con, _k if _fxon else 0)
                        if _key == _was:
                            segs[-1] = (segs[-1][0], round(segs[-1][1] + _a1 - _a0, 3))
                            continue
                        _was = _key
                        _fr = f"sub_{i}_{_k}.png"
                        _draw(event, os.path.join(sub_dir, _fr), TARGET_W, TARGET_H, font, style, scale, draw_scrim=not use_scrim,
                              anim={"kind": "typing", "p": 1.0, "typed": _cn, "cursor": _con}, **({"fx_t": _tk} if _fxon else {}))
                        segs.append((_fr, max(0.001, _a1 - _a0)))
                    _draw(event, os.path.join(sub_dir, png), TARGET_W, TARGET_H, font, style, scale, draw_scrim=not use_scrim, **({"fx_t": float(event["end"])} if _fxon else {}))
                elif event.get("chat"):   # 💬 2.34.0: frame by frame while something moves; a still picture stays on
                    _was = None
                    for _k in range(max(1, int(math.ceil(_ev_len * 30 - 1e-6)))):
                        _tk = float(event["start"]) + _k / 30.0
                        _a0, _a1 = round(_k / 30.0, 3), round(min(_ev_len, (_k + 1) / 30.0), 3)
                        _key = _CHAT.state_key(event, _tk)
                        if _key == _was:
                            segs[-1] = (segs[-1][0], round(segs[-1][1] + _a1 - _a0, 3))
                            continue
                        _was = _key
                        _fr = f"sub_{i}_{_k}.png"
                        _draw(event, os.path.join(sub_dir, _fr), TARGET_W, TARGET_H, font, style, scale, draw_scrim=not use_scrim, anim={"chat_t": _tk})
                        segs.append((_fr, max(0.001, _a1 - _a0)))
                    _draw(event, os.path.join(sub_dir, png), TARGET_W, TARGET_H, font, style, scale, draw_scrim=not use_scrim)
                elif _fxw and _ev_len > 0.04:
                    # ✦ a word with its own effect is on screen: the whole event frame by frame (the word
                    # being sung still animates in), at the kinetic frame rate (30 when smooth)
                    _F = _fps if _fps > 0 else 30
                    _d = min(max(0.05, float(_an.get("speed", 0.25) or 0.25)), _ev_len, float(event.get("afit") or 99))
                    _n = max(1, int(math.ceil(_ev_len * _F - 1e-6)))
                    for _k in range(_n):
                        _tk = float(event["start"]) + _k / _F
                        _p = (_k / _F) / _d
                        _fr = f"sub_{i}_{_k}.png"
                        _draw(event, os.path.join(sub_dir, _fr), TARGET_W, TARGET_H, font, style, scale,
                                            draw_scrim=not use_scrim, anim=({"kind": _atype, "p": _p} if (_lyr_kind and _p < 1) else None), fx_t=_tk)
                        _a0, _a1 = round(_k / _F, 3), round(min(_ev_len, (_k + 1) / _F), 3)   # cumulative, so 3-decimal durations don't drift
                        segs.append((_fr, max(0.001, _a1 - _a0)))
                    _draw(event, os.path.join(sub_dir, png), TARGET_W, TARGET_H, font, style, scale,
                                        draw_scrim=not use_scrim, fx_t=float(event["start"]) + _ev_len)   # the last-frame repeat (hold_last)
                elif _lyr_kind and _ev_len > 0.04:
                    # Lyrics engine draws the moving word itself (scale / slide / letters / marker
                    # growing) — a few step frames, then the settled block for the rest
                    _d = min(max(0.05, float(_an.get("speed", 0.25) or 0.25)), _ev_len, float(event.get("afit") or 99))
                    _steps = max(1, min(24, int(round(_d * _fps)))) if _fps > 0 else max(1, min(24 if _glk else 12, int(round(_d * 30))))
                    _step_d = _d / _steps
                    for _k in range(_steps):
                        _fr = f"sub_{i}_{_k}.png"
                        _draw(event, os.path.join(sub_dir, _fr), TARGET_W, TARGET_H, font, style, scale,
                                            draw_scrim=not use_scrim, anim={"kind": _atype, "p": _k / _steps})
                        segs.append((_fr, _step_d))
                    _rest = _ev_len - _d
                    if _rest > 0.02:
                        _draw(event, os.path.join(sub_dir, png), TARGET_W, TARGET_H, font, style, scale,
                                            draw_scrim=not use_scrim)
                        segs.append((png, _rest))
                    else:   # the last-frame repeat (hold_last) still needs sub_i.png
                        _draw(event, os.path.join(sub_dir, png), TARGET_W, TARGET_H, font, style, scale,
                                            draw_scrim=not use_scrim)
                elif _atype == "apple" and not event.get("lyric") and _ev_len > 0.001:
                    segs = _apple_segs(event, style, _cio[i], _draw, sub_dir, i, (TARGET_W, TARGET_H), font, scale, not use_scrim, _pfps, _apple_cache)
                # Pop / Rise / Pulse: the caption track is a concat of PNGs, so an animation is just a
                # few EXTRA short PNGs at the start of the event — the new word scaled/offset
                # step by step (same easing as the preview), then the settled caption for the
                # rest. One 0.25s animation at 30fps is ~7 frames, so it stays cheap.
                elif (not event.get("lyric")) and _ev_len > 0.04 and subtitles_mod.event_has_fx(event, style):
                    # ✦ a plain caption with a moving word (Wave / Shake / Ladder / Marker): frame by frame at
                    # 30 fps; the new word's Pop / Rise / Pulse still plays over its first frames
                    _F = 30
                    _d = min(max(0.05, float(_an.get("speed", 0.25) or 0.25)), _ev_len, float(event.get("afit") or 99))
                    _ai = int(event.get("active_word_index", 0) or 0)
                    _pulse = _atype == "pulse"
                    _n = max(1, int(math.ceil(_ev_len * _F - 1e-6)))
                    _was, _lkey = None, None
                    # 2.32.0: words not said yet stay hidden after the new one has landed too (they used to flash between two words)
                    _said = (lambda idx, act, _a=_ai: idx <= _a) if _atype in ("pop", "rise") else None
                    for _k in range(_n):
                        _tk = float(event["start"]) + _k / _F
                        _fr = f"sub_{i}_{_k}.png"
                        _cst = subtitles_mod.circle_state(event, style, _tk)
                        _mov = _atype in ("pop", "rise", "pulse") and (_k / _F) < _d
                        if not _mov and _cst is not None and _cst == _was and segs:   # ◯ 2.32.0: the pen is still → the same picture stays on
                            segs[-1] = (segs[-1][0], round(segs[-1][1] + round(min(_ev_len, (_k + 1) / _F), 3) - round(_k / _F, 3), 3))
                            continue
                        _was = None if _mov else _cst
                        if _atype in ("pop", "rise", "pulse") and (_k / _F) < _d:
                            if _cst is None or _lkey != _cst:   # the two layers again only when an effect has moved
                                _base = os.path.join(sub_dir, f"sub_{i}_{_k}_b.png"); _wp = os.path.join(sub_dir, f"sub_{i}_{_k}_w.png")
                                _lkey = _cst
                                _draw(event, _base, TARGET_W, TARGET_H, font, style, scale, draw_scrim=not use_scrim, fx_t=_tk, active_plate=True,
                                                word_filter=(lambda idx, act: not act) if _pulse else (lambda idx, act, _a=_ai: idx < _a))
                                _draw(event, _wp, TARGET_W, TARGET_H, font, style, scale, draw_scrim=False, text_only=True, fx_t=_tk,
                                                word_filter=lambda idx, act: act)
                            _join(_base, _wp, os.path.join(sub_dir, _fr), kind=_atype,
                                                             prog=(min(1.0, (int(_k / _F * _pfps + 1e-6) + 1) / max(1, round(_d * _pfps))) if _pfps > 0
                                                                   else min(1.0, (_k + 1) / max(1, round(_d * _F)))), scale_factor=scale,
                                                             strength=_an.get("strength", 1.0))   # 2.22.13: Word strength
                        else:
                            _draw(event, os.path.join(sub_dir, _fr), TARGET_W, TARGET_H, font, style, scale,
                                                draw_scrim=not use_scrim, fx_t=_tk, word_filter=_said)
                        _a0, _a1 = round(_k / _F, 3), round(min(_ev_len, (_k + 1) / _F), 3)
                        segs.append((_fr, max(0.001, _a1 - _a0)))
                    _draw(event, os.path.join(sub_dir, png), TARGET_W, TARGET_H, font, style, scale,
                                        draw_scrim=not use_scrim, fx_t=float(event["start"]) + _ev_len, word_filter=_said)
                elif _atype in ("pop", "rise", "pulse", "apple") and _ev_len > 0.04:
                    _apl = _atype == "apple"   # 2.29.0: Apple style of a Kinetic word (plain captions went to _apple_segs above)
                    _d = min(max(0.05, float(_an.get("speed", 0.25) or 0.25)) * (subtitles_mod.APPLE_LEN if _apl else 1), _ev_len, float(event.get("afit") or 99))
                    _rfps = _pfps or _fps
                    _steps = max(1, int(round(_d * _rfps))) if _rfps > 0 else max(1, min(24 if _apl else 9, int(round(_d * 30))))
                    _px = next((float(w.get("size") or 0) for w in (_lay.get("words") or []) if int(w.get("i", -1)) == int(event.get("active_word_index", 0) or 0)), 80.0) if _apl else 0
                    _step_d = _d / _steps
                    # Parity with the preview: words already spoken are settled, the new word
                    # animates, and words NOT yet spoken are invisible (their own progress is 0).
                    # Pulse: every word stays visible, only the spoken one kicks.
                    _ai = int(event.get("active_word_index", 0) or 0)
                    _pulse = _atype == "pulse"
                    _base = os.path.join(sub_dir, f"sub_{i}_base.png")
                    _draw(event, _base, TARGET_W, TARGET_H, font, style, scale,
                                        draw_scrim=not use_scrim, active_plate=True,   # 2.22.16: the active word's karaoke plate stays put
                                        word_filter=(lambda idx, act: not act) if _pulse
                                        else (lambda idx, act, _a=_ai: idx < _a))   # settled words only
                    _wp = os.path.join(sub_dir, f"sub_{i}_w.png")
                    _draw(event, _wp, TARGET_W, TARGET_H, font, style, scale,
                                        draw_scrim=False, text_only=True,
                                        word_filter=lambda idx, act: act)       # the new word alone
                    for _k in range(_steps):
                        _fr = f"sub_{i}_{_k}.png"
                        _join(_base, _wp, os.path.join(sub_dir, _fr),
                                                         kind=_atype, prog=(_k + 1) / _steps,
                                                         scale_factor=_px * scale if _apl else scale, strength=_an.get("strength", 1.0))
                        segs.append((_fr, _step_d))
                    _rest = _ev_len - _d
                    if _rest > 0.02:
                        _draw(event, os.path.join(sub_dir, png),
                                            TARGET_W, TARGET_H, font, style, scale,
                                            draw_scrim=not use_scrim,
                                            word_filter=None if _pulse else (lambda idx, act, _a=_ai: idx <= _a))
                        segs.append((png, _rest))
                else:
                    _draw(event, os.path.join(sub_dir, png),
                                        TARGET_W, TARGET_H, font, style, scale,
                                        draw_scrim=not use_scrim)
                    segs.append((png, _ev_len))
                if event.get("soft_out") and (_an.get("out") or "none") == "none":   # ✂ 2.36.0: over a cut the caption fades, it does not blink off
                    _an = dict(_an, out="fade", **({} if (_an.get("in") or "none") != "none" else {"io": 0.18}))
                segs = segs if event.get("chat") else _caption_io(segs, float(event["start"]), _cio[i], _an, sub_dir, i, scale, fps=_fps or _pfps, hold=_hold)
                for _fn, _dd in segs:
                    f.write(f"file '{_fn}'\n")
                    f.write(f"duration {_dd:.3f}\n")
                current = event["end"]
            if render_duration > current:
                f.write("file 'blank.png'\n")
                f.write(f"duration {render_duration - current:.3f}\n")
            # The concat demuxer needs the final entry repeated, and overlay's eof_action=repeat
            # then holds THAT frame over any extra frames the encoder adds past the probed
            # duration. So repeat the last CAPTION when holding it to the end (otherwise the
            # caption blinked off on the final frames); repeat blank in the normal case.
            _tail = f"sub_{len(tagged_events) - 1}.png" if (hold_last and render_duration <= current) else "blank.png"
            f.write(f"file '{_tail}'\n")
        _ops()["caption_frames"] += sum(1 for x in os.listdir(sub_dir) if x.startswith("sub_") and x.endswith(".png"))
        _blk = {k for k, (e, s) in enumerate(tagged_events) if _BL.mode(s, e)}
        if _blk:   # ◐ 2.37.0 Difference: its letters go into a mask of their own, the video is turned over under it
            if alpha:   # nothing to turn over on a transparent frame: white letters
                for x in {r[6:-1] for r in open(subs_txt, encoding="utf-8").read().split("\n") if r.startswith("file '") and _BL.mine(r[6:-1], _blk)}:
                    with Image.open(os.path.join(sub_dir, x)) as _im:
                        _im.load()
                    _BL.flat(_im).save(os.path.join(sub_dir, x))
            else:
                _bt = _BL.split_track(sub_dir, subs_txt, _blk)
                if _bt:
                    cmd += ["-f", "concat", "-safe", "0", "-i", _bt[0]]
                    fc += _BL.graph(base_label, sub_idx, _bt[1], "[bgdf]")
                    base_label = "[bgdf]"
                    sub_idx += 1
        cmd += ["-f", "concat", "-safe", "0", "-i", subs_txt]
        fc += f"{base_label}[{sub_idx}:v]overlay=0:0:format=rgb[final_v]"
        last_v = "[final_v]"
        sub_idx += 1

    # Static TEXT titles (localizable: each language version passes its own strings). Each title
    # is rendered to a full-frame transparent PNG — so it lands exactly where it was placed — and
    # overlaid for its own [in, out] window. Drawn ON TOP of the captions. `headline` accepts a
    # single dict or a LIST, so a creative can carry several titles with independent timing.
    _titles = headline if isinstance(headline, (list, tuple)) else ([headline] if headline else [])
    _titles = [t for t in _titles if t and str(t.get("text", "")).strip()]
    for _ti, _t in enumerate(_titles):
        _m = _t.get("motion") or {}
        if _m.get("in") or _m.get("out"):   # 🎬 2.19: a moving title = its own picture track, frame by frame where it moves
            _sep = "" if (not fc.strip() or fc.strip().endswith(";")) else "; "
            cmd += ["-f", "concat", "-safe", "0", "-i", _title_track(_t, _ti, sub_dir, TARGET_W, TARGET_H, render_duration)]
            fc += f"{_sep}{last_v}[{sub_idx}:v]overlay=0:0:format=auto[hl{_ti}]"
            last_v = f"[hl{_ti}]"
            sub_idx += 1
            continue
        hl_png = os.path.join(sub_dir, f"title_{_ti}.png")
        render_headline_png(_t["text"], hl_png, TARGET_W, TARGET_H,
                            st.resolve_font(_t.get("font_name")), _t)
        cmd += ["-loop", "1", "-t", f"{render_duration}", "-i", hl_png]
        hi_, ho_ = _t.get("in"), _t.get("out")
        lo = float(hi_) if hi_ is not None else 0.0
        hi = float(ho_) if ho_ is not None else float(render_duration)
        en = ""
        if hi_ is not None or ho_ is not None:
            _hi_en = float(ho_) if ho_ is not None else 1e9
            en = f":enable='between(t,{lo},{_hi_en})'"
        _sep = "" if (not fc.strip() or fc.strip().endswith(";")) else "; "
        # Optional fade in/out on the title itself (alpha fade — the title appears/leaves softly
        # instead of popping on a single frame). Same filter pair the scrim uses, so preview,
        # 'exact' and the final render all agree.
        _fade = float(_t.get("fade", 0) or 0)
        _src = f"[{sub_idx}:v]"
        if _fade > 0.01:
            _d = min(_fade, max(0.05, (hi - lo) / 2.0))
            _out_st = max(lo, hi - _d)
            fc += (f"{_sep}[{sub_idx}:v]format=yuva420p,"
                   f"fade=t=in:st={lo:.3f}:d={_d:.3f}:alpha=1,"
                   f"fade=t=out:st={_out_st:.3f}:d={_d:.3f}:alpha=1[hlf{_ti}]; ")
            _src = f"[hlf{_ti}]"
            _sep = ""
        fc += f"{_sep}{last_v}{_src}overlay=0:0:format=auto{en}[hl{_ti}]"
        last_v = f"[hl{_ti}]"
        sub_idx += 1

    has_body = bool(body_path and os.path.exists(body_path)) and not alpha
    hook_bitrate = bitrates["temp_hook"] if has_body else bitrates["final_export"]

    # frame-exact: N whole frames at 30 fps (the last one cloned if the source is a hair short)
    # and the audio padded / cut to exactly N/30 — no extra black or frozen frame at the end
    _N = ff.frames_out(render_duration)
    fc = fc.strip().strip(";") + f"; {last_v}tpad=stop_mode=clone:stop_duration=0.2" + (",format=yuva444p10le" if alpha else "") + "[vexact]"
    cmd += ["-filter_complex", fc, "-map", "[vexact]", "-map", "0:a?", "-frames:v", str(_N)]
    if ff.has_audio_stream(video_path):
        cmd += ["-af", f"apad,atrim=0:{_N / ff.FPS_OUT:.6f}"]
    if alpha:   # ProRes 4444 with alpha + 48 kHz PCM — what AE / Premiere expect for an overlay
        cmd += ["-c:v", "prores_ks", "-profile:v", "4444", "-pix_fmt", "yuva444p10le", "-alpha_bits", "16",
                "-vendor", "apl0", "-c:a", "pcm_s16le", "-ar", "48000", "-ac", "2", output_path, "-y"]
        ff.run(cmd)
        shutil.rmtree(sub_dir, ignore_errors=True)
        if os.path.exists(temp_shadow):
            os.remove(temp_shadow)
        return output_path
    cmd += ff.encoder_quality_args(hook_bitrate)
    # Force the AUDIO to the concat target too (44.1k stereo AAC). Video was already conformant,
    # but audio kept the source's rate/channels — so a 48 kHz or mono hook came out of the bake
    # "not concat-ready" and then got a SECOND full encode by normalize_clip before joining
    # (slower + one extra generation). With this, a freshly baked hook joins by stream copy.
    cmd += ["-c:a", "aac", "-b:a", "192k", "-ar", "44100", "-ac", "2"]
    cmd += [temp_hook, "-y"]
    ff.run(cmd)
    if os.path.exists(temp_shadow):
        os.remove(temp_shadow)

    if has_body:
        _concat_body(temp_hook, body_path, fmt, output_path, work_dir, bitrates)
    else:
        shutil.copy(temp_hook, output_path)

    shutil.rmtree(sub_dir, ignore_errors=True)
    if os.path.exists(temp_hook):
        os.remove(temp_hook)
    return output_path


def _title_track(cfg, ti, sub_dir, W, H, dur):
    """🎬 2.19 · the concat list of a moving title: blank → frames while it comes in → the still title → frames while it
    leaves → blank. Every frame is the same title_frame() the 'exact' preview draws (= the canvas preview's titleMotion)."""
    parts = title_parts(cfg["text"], W, H, st.resolve_font(cfg.get("font_name")), cfg)
    n, fps = len(parts), ff.FPS_OUT
    blank = os.path.join(sub_dir, f"tm{ti}_blank.png")
    Image.new("RGBA", (W, H), (0, 0, 0, 0)).save(blank, compress_level=1)
    still = os.path.join(sub_dir, f"tm{ti}_still.png")
    title_frame(parts, [(1.0, 0.0, 1.0)] * n, W, H).save(still, compress_level=1)
    N = ff.frames_out(dur)
    seq, made = [], {}
    for k in range(N):   # the state at the middle of every output frame
        t = (k + 0.5) / fps
        S = title_motion(cfg, t, dur, n, H)
        if S is None:
            key = "blank"
        elif all(a >= 0.999 and abs(dy) < 0.25 and abs(s - 1) < 0.002 for a, dy, s in S):
            key = "still"
        else:
            key = json.dumps([[round(a, 3), round(dy, 1), round(s, 4)] for a, dy, s in S])
            if key not in made:
                p = os.path.join(sub_dir, f"tm{ti}_{len(made)}.png")
                title_frame(parts, S, W, H).save(p, compress_level=1)
                made[key] = p
        if seq and seq[-1][0] == key:
            seq[-1][1] += 1
        else:
            seq.append([key, 1])
    path = {"blank": blank, "still": still}
    lst = os.path.join(sub_dir, f"tm{ti}.txt")
    with open(lst, "w") as f:
        done = 0
        for key, cnt in seq:   # cumulative, so 3-decimal durations don't drift
            a, b = done / fps, (done + cnt) / fps
            f.write(f"file '{os.path.basename(path.get(key) or made[key])}'\nduration {b - a:.6f}\n")
            done += cnt
        f.write(f"file '{os.path.basename(path.get(seq[-1][0]) or made[seq[-1][0]])}'\n")
    return lst


def _concat_body(hook, body, fmt, output_path, work_dir, bitrates):
    """Append a body clip, normalizing fps/SAR. Source loudness is preserved (no loudnorm)."""
    TARGET_W, TARGET_H = ff.DIMS[fmt]
    body_w, body_h = ff.get_video_size(body)
    inputs = ["-i", hook, "-i", body]
    Nh, Nb = ff.frames_out(ff.video_stream_duration(hook)), ff.frames_out(ff.video_stream_duration(body))
    ex = lambda N: f",tpad=stop_mode=clone:stop_duration=0.2,trim=end_frame={N},setpts=PTS-STARTPTS"
    ax = lambda i, N: (f"[{i}:a]aformat=sample_rates=44100:channel_layouts=stereo,apad,atrim=0:{N / ff.FPS_OUT:.6f},"
                       f"asetpts=PTS-STARTPTS[a{i}]; ")
    temp_shadow = os.path.join(work_dir, "temp_shadow_body.png")

    vid_w = pillar_width(fmt, body_w, body_h)
    if vid_w:
        x_off = int((TARGET_W - vid_w) / 2)
        generate_shadow_asset(vid_w, TARGET_H, TARGET_W, TARGET_H, temp_shadow)
        inputs += ["-i", temp_shadow]
        fc = (f"[0:v]setsar=1,fps=30{ex(Nh)}[v0]; "
              f"[1:v]scale={TARGET_W}:{TARGET_H}:force_original_aspect_ratio=increase,"
              f"crop={TARGET_W}:{TARGET_H},boxblur=40,colorchannelmixer=rr=0.4:gg=0.4:bb=0.4[bbg]; "
              f"[2:v]scale={TARGET_W}:{TARGET_H}[bsh]; [bbg][bsh]overlay=x=0:y=0[bbs]; "
              f"[1:v]scale={vid_w}:{TARGET_H}[bfg]; [bbs][bfg]overlay={x_off}:0,setsar=1,fps=30{ex(Nb)}[v1]; "
              + ax(0, Nh) + ax(1, Nb) +
              f"[v0][a0][v1][a1]concat=n=2:v=1:a=1[outv][outa]")  # keep source loudness — no loudnorm (it boosted audio the user had already cleaned/quieted)
    else:
        fc = (f"[0:v]setsar=1,fps=30{ex(Nh)}[v0]; "
              f"[1:v]scale={TARGET_W}:{TARGET_H}:force_original_aspect_ratio=increase,"
              f"crop={TARGET_W}:{TARGET_H},setsar=1,fps=30{ex(Nb)}[v1]; "
              + ax(0, Nh) + ax(1, Nb) +
              f"[v0][a0][v1][a1]concat=n=2:v=1:a=1[outv][outa]")  # keep source loudness — no loudnorm (it boosted audio the user had already cleaned/quieted)

    cmd = ["ffmpeg", *inputs, "-filter_complex", fc, "-map", "[outv]", "-map", "[outa]"]
    cmd += ff.encoder_quality_args(bitrates["final_export"])
    cmd += ["-c:a", "aac", "-b:a", "192k", output_path, "-y"]
    ff.run(cmd)
    if os.path.exists(temp_shadow):
        os.remove(temp_shadow)


# How the last assembles were joined — so the UI can show whether the fast (stream-copy)
# path actually ran, instead of us guessing why a batch didn't get faster.
CONCAT_STATS = {"copy": 0, "reencode": 0, "why": ""}

# Per-operation seconds for the last run, so the board can show WHERE the time went
# (bake pixels vs prepare clips vs join) instead of one opaque total.
OP_TIMES = {"captions_bake": 0.0, "normalize": 0.0, "join_copy": 0.0, "join_reencode": 0.0,
            "cache_hits": 0, "joined_seconds": 0.0, "packshot_fade": 0.0,
            "wait": 0.0, "caption_frames": 0}   # 2.15.1: waiting for a clip another video is making · pictures drawn for the captions
OP_PARTS = ("captions_bake", "normalize", "join_copy", "join_reencode", "packshot_fade", "wait")   # what adds up to the whole time
_STATS0 = (dict(CONCAT_STATS), dict(OP_TIMES))

# 2.6.0: renders run side by side, so each one counts into its OWN pair (own_stats, per thread).
# Outside a queue job the module-wide pair above is used, as before.
_RUN = threading.local()


def _joins():
    return getattr(_RUN, "joins", None) or CONCAT_STATS


def _ops():
    return getattr(_RUN, "ops", None) or OP_TIMES


@contextmanager
def own_stats():
    """Everything this thread renders inside is counted separately → yields (joins, ops)."""
    prev = getattr(_RUN, "joins", None), getattr(_RUN, "ops", None)
    _RUN.joins, _RUN.ops = dict(_STATS0[0]), dict(_STATS0[1])
    try:
        yield _RUN.joins, _RUN.ops
    finally:
        _RUN.joins, _RUN.ops = prev


def reset_concat_stats():
    CONCAT_STATS.update(_STATS0[0])
    OP_TIMES.update(_STATS0[1])


def _cache_dir():
    """Persistent cache for normalized clips (outside the auto-updated code dir)."""
    d = os.environ.get("CS_CACHE_DIR") or os.path.join(os.path.expanduser("~"), ".assembler", "cache")
    os.makedirs(d, exist_ok=True)
    return d


# 2.5.1: several renders may need the same cached clip at once (a shared body, one hook in many creatives).
# One lock per cache file → it is encoded once, the others wait and take it. The temp name is unique, so
# even two processes (two copies of the app) never write into each other's half-made file.
_CACHE_LOCKS = {}
_CACHE_LOCKS_GUARD = threading.Lock()


def _cache_lock(out):
    with _CACHE_LOCKS_GUARD:
        return _CACHE_LOCKS.setdefault(out, threading.Lock())


def _cache_hit(out):
    if os.path.exists(out) and os.path.getsize(out) > 1000:
        _ops()["cache_hits"] += 1
        try:
            os.utime(out, None)      # «last used» for prune_cache
        except OSError:
            pass
        return True
    return False


def _cache_make(out, make):
    """Return the cached file `out`; if it isn't there, `make(tmp)` writes it — once, however many ask."""
    import time as _tw
    lock, _w0 = _cache_lock(out), _tw.time()
    while not lock.acquire(timeout=0.25):   # 2.6.0: a cancelled job doesn't wait for another job's encode
        ff.check_cancelled()
    _ops()["wait"] += _tw.time() - _w0
    try:
        if _cache_hit(out):
            return out
        tmp = f"{out}.{uuid.uuid4().hex[:8]}.part.mp4"
        try:
            make(tmp)
            os.replace(tmp, out)
        finally:
            if os.path.exists(tmp):
                os.remove(tmp)
        return out
    finally:
        lock.release()


CACHE_MAX_AGE_DAYS = float(os.environ.get("CS_CACHE_MAX_AGE_DAYS", "30"))
CACHE_MAX_GB = float(os.environ.get("CS_CACHE_MAX_GB", "20"))


def prune_cache(max_age_days=None, max_gb=None):
    """Keep the cache from growing forever: drop entries unused for N days, then, if it's still
    over the size budget, drop the least-recently-used until it fits. Deleting a cache entry is
    always safe — the clip is simply normalized again next time."""
    max_age_days = CACHE_MAX_AGE_DAYS if max_age_days is None else max_age_days
    max_gb = CACHE_MAX_GB if max_gb is None else max_gb
    d = _cache_dir()
    removed = freed = 0
    try:
        import time as _t
        now = _t.time()
        files = []
        for f in os.listdir(d):
            p = os.path.join(d, f)
            if not os.path.isfile(p) or not f.startswith(("norm_", "hook_", "card_", "fade_")):   # 2.5.1: hooks and cards too
                continue
            stt = os.stat(p)
            if ".part" in f:                 # half-made: a live render's, or left by a crash (> 1 day)
                if now - stt.st_mtime > 86400:
                    os.remove(p)
                continue
            files.append([p, stt.st_size, max(stt.st_atime, stt.st_mtime)])
        # 1) too old (not used recently)
        keep = []
        for p, size, used in files:
            if max_age_days > 0 and (now - used) > max_age_days * 86400:
                os.remove(p)
                removed += 1
                freed += size
            else:
                keep.append([p, size, used])
        # 2) still over budget → oldest-used first
        budget = max_gb * 1e9
        total = sum(s for _p, s, _u in keep)
        if budget > 0 and total > budget:
            for p, size, _u in sorted(keep, key=lambda x: x[2]):
                if total <= budget:
                    break
                os.remove(p)
                removed += 1
                freed += size
                total -= size
    except Exception as e:
        print(f"[cache] prune skipped ({type(e).__name__}: {e})", flush=True)
    if removed:
        print(f"[cache] pruned {removed} file(s), freed {freed/1e6:.0f} MB", flush=True)
    return {"removed": removed, "freed_mb": round(freed / 1e6, 1)}


def _stream_params(path):
    """(w, h, fps, vcodec, pix_fmt, acodec, sample_rate, channels) — used to decide whether a
    clip can be concatenated with STREAM COPY (no re-encode)."""
    try:
        out = subprocess.run(
            [ff.FFPROBE, "-v", "error", "-show_entries",
             "stream=codec_type,codec_name,width,height,r_frame_rate,pix_fmt,sample_rate,channels",
             "-of", "json", path], capture_output=True, text=True, check=True).stdout
        import json as _j
        v = a = {}
        for s in _j.loads(out).get("streams", []):
            if s.get("codec_type") == "video" and not v:
                v = s
            elif s.get("codec_type") == "audio" and not a:
                a = s
        num, den = (v.get("r_frame_rate", "30/1").split("/") + ["1"])[:2]
        fps = round(float(num) / float(den or 1), 3) if float(den or 1) else 0
        return (v.get("width"), v.get("height"), fps, v.get("codec_name"), v.get("pix_fmt"),
                a.get("codec_name"), a.get("sample_rate"), a.get("channels"))
    except Exception:
        return None


def _concat_target(fmt):
    TW, TH = ff.DIMS[fmt]
    vcodec = "h264"           # both libx264 and videotoolbox produce h264
    return (TW, TH, 30.0, vcodec, "yuv420p", "aac", "44100", 2)


def _is_concat_ready(path, fmt):
    p = _stream_params(path)
    if not p:
        return False
    t = _concat_target(fmt)
    return (p[0] == t[0] and p[1] == t[1] and abs((p[2] or 0) - t[2]) < 0.05
            and p[3] == t[3] and p[4] == t[4]
            and p[5] == t[5] and str(p[6]) == t[6] and int(p[7] or 0) == t[7])


def join_state(path, fmt, bitrates=None, ready=None):
    """How a clip will join a creative (2.1.37, the Library shows it):
    "ready"  — already in our exact specs → stream copy, no encode at all;
    "cached" — normalized once before, the cached copy is joined by stream copy;
    "first"  — the first render encodes it once (then it is cached)."""
    try:
        if ready is None:
            ready = _is_concat_ready(path, fmt)
        if ready:
            return "ready"
        bitrates = bitrates or {"final_export": "8M"}
        stt = os.stat(path)
        sig = f"{os.path.abspath(path)}|{stt.st_size}|{int(stt.st_mtime)}|{fmt}|{bitrates.get('final_export')}|{ff.video_encoder()}|v2-exact"
        out = os.path.join(_cache_dir(), f"norm_{hashlib.sha1(sig.encode()).hexdigest()[:16]}.mp4")
        return "cached" if (os.path.exists(out) and os.path.getsize(out) > 1000) else "first"
    except Exception:  # noqa: BLE001
        return "first"


def normalize_clip(path, fmt, bitrates=None):
    """Encode a clip ONCE into the exact target params, cached by content signature.

    This is what stops a finished body from being re-encoded for every creative: the body is
    normalized a single time (and reused from cache afterwards), then creatives are assembled
    with stream copy — faster AND no generational quality loss on the body.
    """
    if _is_concat_ready(path, fmt):
        return path
    bitrates = bitrates or {"final_export": "8M"}
    try:
        stt = os.stat(path)
    except OSError:
        return path
    sig = f"{os.path.abspath(path)}|{stt.st_size}|{int(stt.st_mtime)}|{fmt}|{bitrates.get('final_export')}|{ff.video_encoder()}|v2-exact"
    key = hashlib.sha1(sig.encode()).hexdigest()[:16]
    out = os.path.join(_cache_dir(), f"norm_{key}.mp4")
    return _cache_make(out, lambda tmp: _normalize_to(path, fmt, bitrates, tmp))


def _normalize_to(path, fmt, bitrates, tmp):
    TW, TH = ff.DIMS[fmt]
    dur = ff.video_stream_duration(path) or 0
    N = ff.frames_out(dur)
    T = N / ff.FPS_OUT
    has_a = ff.has_audio_stream(path)
    inputs = ["-i", path]
    if not has_a:
        inputs += ["-f", "lavfi", "-t", f"{T:.6f}", "-i", "anullsrc=r=44100:cl=stereo"]
    # exactly N frames and N/30 s of audio: a 24-fps clip whose audio ran 0.1 s longer used to
    # leave a 0.1 s hole between joined clips and a black / frozen tail at the end
    cmd = ([ff.FFMPEG, *inputs, "-filter_complex",
            f"[0:v]scale={TW}:{TH}:force_original_aspect_ratio=increase,"
            f"crop={TW}:{TH},setsar=1,fps=30,tpad=stop_mode=clone:stop_duration=0.2[v]; "
            f"[{0 if has_a else 1}:a]aformat=sample_rates=44100:channel_layouts=stereo,apad,atrim=0:{T:.6f}[a]",
            "-map", "[v]", "-map", "[a]", "-frames:v", str(N),
            "-c:a", "aac", "-b:a", "192k", "-ar", "44100", "-ac", "2", "-pix_fmt", "yuv420p"]
           + ff.encoder_quality_args(bitrates["final_export"]) + [tmp, "-y"])
    import time as _t
    _t0 = _t.time()
    ff.run(cmd)
    _ops()["normalize"] += _t.time() - _t0


def _zero_video_start(path):
    """Stream-copy concat shifts the VIDEO by the AAC priming (1024 samples ≈ 23 ms): the MP4 gets
    an empty edit at the start, which QuickTime / macOS preview shows as a BLACK first frame (and
    the picture lags the sound by 23 ms). Move the video back to 0 — a remux, no re-encode."""
    try:
        v = float(subprocess.run([ff.FFPROBE, "-v", "error", "-select_streams", "v:0", "-show_entries",
                                  "stream=start_time", "-of", "csv=p=0", path],
                                 capture_output=True, text=True).stdout.strip() or 0)
    except ValueError:
        return path
    if v <= 0.0005:
        return path
    tmp = path + ".z.mp4"
    ff.run([ff.FFMPEG, "-itsoffset", f"-{v:.6f}", "-i", path, "-i", path, "-map", "0:v", "-map", "1:a?",
            "-c", "copy", "-movflags", "+faststart", tmp, "-y"])
    os.replace(tmp, path)
    return path


def assemble_segments(clips, fmt, output_path, bitrates=None, fast=True):
    """Concat N clips (hook+hook+body+packshot…) into one creative, single pass.

    Each clip is scaled/cropped to the target format, normalized to 30fps/SAR 1, then
    concatenated; clips without an audio track get silent audio so concat stays aligned.
    Source loudness is preserved (no loudnorm) so pre-cleaned audio isn't boosted back up.
    """
    if not clips:
        raise ValueError("no clips to assemble")
    bitrates = bitrates or {"final_export": "8M"}
    TW, TH = ff.DIMS[fmt]

    # FAST PATH: normalize each clip once (cached — a finished body is encoded a single time,
    # not once per creative) and then concatenate with STREAM COPY. Much faster on batches and
    # the body keeps its original quality. Falls back to the full re-encode below on any issue.
    if fast:
        try:
            norm = [normalize_clip(c, fmt, bitrates) for c in clips]
            not_ready = [os.path.basename(p) for p in norm if not _is_concat_ready(p, fmt)]
            if not_ready:
                _joins()["why"] = "params mismatch: " + ", ".join(not_ready[:3])
            if not not_ready:
                lst_dir = tempfile.mkdtemp(prefix="cs_concat_")
                lst = os.path.join(lst_dir, "list.txt")
                with open(lst, "w", encoding="utf-8") as fh:
                    for p in norm:
                        fh.write("file '" + os.path.abspath(p).replace("'", "'\\''") + "'\n")
                import time as _tj
                _j0 = _tj.time()
                ff.run([ff.FFMPEG, "-f", "concat", "-safe", "0", "-i", lst,
                        "-c", "copy", "-movflags", "+faststart", output_path, "-y"])
                _zero_video_start(output_path)   # no black first frame (AAC priming shift)
                _ops()["join_copy"] += _tj.time() - _j0
                shutil.rmtree(lst_dir, ignore_errors=True)
                # VERIFY: a stream copy can "succeed" yet produce a wrong-length / drifting file
                # (mismatched timebases, AAC priming, edit lists). If the result isn't the sum of
                # its parts, throw it away and fall through to the safe re-encode below.
                expect = sum(ff.get_video_duration(p) or 0 for p in norm)
                got = ff.get_video_duration(output_path) or 0
                ok_len = expect <= 0 or abs(got - expect) <= max(0.5, expect * 0.02)
                if os.path.exists(output_path) and os.path.getsize(output_path) > 1000 and ok_len:
                    _joins()["copy"] += 1
                    _ops()["joined_seconds"] += got   # video seconds that avoided a re-encode
                    return output_path
                _joins()["why"] = f"length {got:.2f}s != expected {expect:.2f}s"
                print(f"[assemble] fast concat rejected (len {got:.2f}s vs expected {expect:.2f}s) — re-encoding",
                      flush=True)
        except Exception as e:
            _joins()["why"] = f"{type(e).__name__}: {e}"
            print(f"[assemble] fast concat unavailable ({type(e).__name__}: {e}) — re-encoding", flush=True)
    _joins()["reencode"] += 1

    inputs, silent_inputs, vfilters, concat_inputs = [], [], [], []
    for c in clips:
        inputs += ["-i", c]
    sidx = len(clips)  # silent anullsrc inputs are appended after the clip inputs
    for i, c in enumerate(clips):
        N = ff.frames_out(ff.video_stream_duration(c))
        T = N / ff.FPS_OUT
        vfilters.append(
            f"[{i}:v]scale={TW}:{TH}:force_original_aspect_ratio=increase,"
            f"crop={TW}:{TH},setsar=1,fps=30,tpad=stop_mode=clone:stop_duration=0.2,"
            f"trim=end_frame={N},setpts=PTS-STARTPTS[v{i}]"
        )
        if ff.has_audio_stream(c):
            vfilters.append(f"[{i}:a]aformat=sample_rates=44100:channel_layouts=stereo,apad,atrim=0:{T:.6f},asetpts=PTS-STARTPTS[a{i}]")
            concat_inputs.append(f"[v{i}][a{i}]")
        else:
            silent_inputs += ["-f", "lavfi", "-t", f"{T:.6f}", "-i", "anullsrc=r=44100:cl=stereo"]
            concat_inputs.append(f"[v{i}][{sidx}:a]")
            sidx += 1

    n = len(clips)
    fc = ("; ".join(vfilters) + "; " + "".join(concat_inputs) +
          f"concat=n={n}:v=1:a=1[outv][outa]")   # keep source loudness — no loudnorm (was boosting pre-cleaned audio)
    cmd = ["ffmpeg", *inputs, *silent_inputs, "-filter_complex", fc,
           "-map", "[outv]", "-map", "[outa]"]
    cmd += ff.encoder_quality_args(bitrates["final_export"])
    cmd += ["-c:a", "aac", "-b:a", "192k", output_path, "-y"]
    import time as _tr
    _r0 = _tr.time()
    ff.run(cmd)
    _ops()["join_reencode"] += _tr.time() - _r0
    return output_path


def trim_clip(clip_path, start, end, output_path):
    """Cut [start, end] out of a clip (frame-accurate, re-encoded)."""
    dur = max(0.1, float(end) - float(start))
    cmd = ["ffmpeg", "-ss", f"{float(start)}", "-i", clip_path, "-t", f"{dur}"]
    cmd += ff.encoder_quality_args("12M")
    cmd += ["-c:a", "aac", "-b:a", "192k", output_path, "-y"]
    ff.run(cmd)
    return output_path


def speed_clip(clip_path, speed, output_path):
    """Play a clip faster / slower (☰ Rows editor, 2.2.3): picture via setpts at the SAME frame rate
    (so the joins stay frame-exact), sound via atempo (pitch kept; chained for <0.5× / >2×)."""
    sp = max(0.1, min(10.0, float(speed)))
    p = _stream_params(clip_path) or (None,) * 8
    r = float(p[2] or 30.0)
    cmd = ["ffmpeg", "-i", clip_path, "-filter:v", f"setpts=PTS/{sp:.6f},fps={r:g}"]
    if p[5]:
        at, x = [], sp
        while x > 2.0:
            at.append(2.0); x /= 2.0
        while x < 0.5:
            at.append(0.5); x /= 0.5
        at.append(x)
        cmd += ["-filter:a", ",".join(f"atempo={a:.6f}" for a in at)]
    cmd += ff.encoder_quality_args("12M")
    cmd += (["-c:a", "aac", "-b:a", "192k"] if p[5] else ["-an"]) + [output_path, "-y"]
    ff.run(cmd)
    return output_path


def cut_spans(clip_path, spans, output_path, fps=None):
    """Remove one or more time ranges from the MIDDLE of a clip (video AND audio together).

    trim_clip can only take the head or the tail; this removes a span from anywhere in the clip
    (e.g. a phrase at 0:34 of a 0:58 creative) without touching the rest. Boundaries are snapped to whole frames of
    the SOURCE's real fps, so a join lands on a frame and not between two.

    Built from trim/atrim + concat rather than select/aselect on purpose: aselect can only keep
    WHOLE audio frames (~23ms each), so every seam kept a few samples too many and the audio
    ended up longer than the picture — drift you can hear. atrim cuts on the sample, so video
    and audio come out the same length. Returns (output_path, removed_seconds).
    """
    spans = _merge_spans(spans)
    if not spans:
        return clip_path, 0.0
    p = _stream_params(clip_path) or (None,) * 8
    r = float(fps or p[2] or 30.0)
    snapped = [(round(a * r) / r, round(b * r) / r) for a, b in spans]
    removed = sum(b - a for a, b in snapped)
    has_audio = bool(p[5])

    keeps = []
    cur = 0.0
    for a, b in snapped:
        if a > cur + 1e-6:
            keeps.append((cur, a))
        cur = b
    keeps.append((cur, None))          # tail: open-ended, to the end of the clip
    if not keeps:
        return clip_path, 0.0

    # ✂ 2.2.14: whole GOPs stream-copied, only the frames next to each cut encoded (falls back below)
    try:
        info = _vstream_info(clip_path)
        tf = int(info.get("nb_frames") or 0) or int(round((ff.video_stream_duration(clip_path) or 0) * r))
        keeps_f = [(int(round(a * r)), (int(round(b * r)) if b is not None else tf)) for a, b in keeps]
        if tf > 3 * r and abs(r - round(r)) < 0.01 and tf - sum(max(0, y - x) for x, y in keeps_f) > 0:
            _smart_cut(clip_path, keeps_f, r, has_audio, output_path, tf)
            return output_path, round(removed, 3)
    except Exception as e:  # noqa: BLE001
        print(f"[cut] fast path skipped ({type(e).__name__}: {e}) — full re-encode", flush=True)

    fc, vlabels, alabels = [], [], []
    for i, (a, b) in enumerate(keeps):
        rng = f"start={a:.6f}" + (f":end={b:.6f}" if b is not None else "")
        fc.append(f"[0:v]trim={rng},setpts=PTS-STARTPTS[v{i}]")
        vlabels.append(f"[v{i}]")
        if has_audio:
            fc.append(f"[0:a]atrim={rng},asetpts=PTS-STARTPTS[a{i}]")
            alabels.append(f"[a{i}]")
    n = len(keeps)
    fc.append("".join(vlabels) + f"concat=n={n}:v=1:a=0[vout]")
    if has_audio:
        fc.append("".join(alabels) + f"concat=n={n}:v=0:a=1[aout]")

    cmd = ["ffmpeg", "-i", clip_path, "-filter_complex", "; ".join(fc), "-map", "[vout]"]
    if has_audio:
        cmd += ["-map", "[aout]"]
    cmd += ff.encoder_quality_args("12M")
    if has_audio:
        cmd += ["-c:a", "aac", "-b:a", "192k", "-ar", "44100", "-ac", "2"]
    cmd += [output_path, "-y"]
    ff.run(cmd)
    return output_path, round(removed, 3)


def mute_spans(clip_path, spans, output_path, fade=0.08):
    """Silence time ranges WITHOUT changing the length, video untouched (stream-copied).

    This is the guide's fix for an overpromise in an on-screen-text hook: "we remove the song's
    audio at the beginning and change the text". Cutting would shorten the hook and break its
    edit; muting keeps every frame where it was, so the text overlay and the caption timings
    stay valid.

    One `volume` filter per span, each carrying its own gain envelope: 0 inside the span and a
    short linear ramp on either side, so there is no click. Deliberately NOT afade — afade is a
    one-shot ramp, not a local window: `afade=t=out` at the head of a clip takes the volume to
    zero and leaves it there, which silences the entire track.
    """
    spans = _merge_spans(spans)
    if not spans:
        return clip_path
    f = max(0.0, float(fade or 0))
    chain = []
    for a, b in spans:
        if f > 0.005:
            lo = max(0.0, a - f)
            e = (f"if(between(t,{a:.6f},{b:.6f}),0,"
                 f"if(between(t,{lo:.6f},{a:.6f}),({a:.6f}-t)/{f:.3f},"
                 f"if(between(t,{b:.6f},{b + f:.6f}),(t-{b:.6f})/{f:.3f},1)))")
        else:
            e = f"if(between(t,{a:.6f},{b:.6f}),0,1)"
        chain.append(f"volume=volume='{e}':eval=frame")
    ff.run(["ffmpeg", "-i", clip_path, "-af", ",".join(chain), "-c:v", "copy",
            "-c:a", "aac", "-b:a", "192k", "-ar", "44100", "-ac", "2", output_path, "-y"])
    return output_path


def _merge_spans(spans):
    """Sorted, non-overlapping, non-empty [(a,b)] — overlapping cuts would double-count."""
    out = []
    for sp in sorted([(float(a), float(b)) for a, b in (spans or []) if float(b) > float(a)]):
        if out and sp[0] <= out[-1][1] + 1e-6:
            out[-1] = (out[-1][0], max(out[-1][1], sp[1]))
        else:
            out.append(sp)
    return out


def shift_words_cut(words, spans, fps=None):
    """Re-time words for a clip that had spans cut out of its middle.

    A word inside a cut is GONE (its audio left with it). A word that only clips the edge of a
    cut keeps the part that survives. Everything after a cut moves earlier by the removed time,
    which is what keeps captions, titles and the caption window valid after the edit.
    """
    spans = _merge_spans(spans)
    if not spans:
        return list(words or [])
    r = float(fps or 30.0)
    spans = [(round(a * r) / r, round(b * r) / r) for a, b in spans]

    def remap(t):
        """Source time -> output time, minus every cut that ends before it."""
        off = 0.0
        for a, b in spans:
            if t >= b:
                off += (b - a)
            elif t > a:
                return max(0.0, a - off)   # inside a cut: collapse onto the seam
        return max(0.0, t - off)

    out = []
    for w in (words or []):
        ws, we = float(w["start"]), float(w["end"])
        # drop a word whose MIDDLE was cut away — half a spoken word is worse than none
        mid = (ws + we) / 2.0
        if any(a <= mid < b for a, b in spans):
            continue
        ns, ne = remap(ws), remap(we)
        if ne - ns < 0.04:                 # nothing audible left of it
            continue
        d = dict(w)
        d["start"], d["end"] = round(ns, 3), round(ne, 3)
        out.append(d)
    return out


def shift_words(words, start, end):
    """Re-base word timecodes to a trimmed clip: drop words outside [start,end],
    shift the rest so the clip starts at 0."""
    out = []
    for w in words or []:
        ws, we = float(w["start"]), float(w["end"])
        if we <= start or ws >= end:
            continue
        out.append({"word": w.get("word", w.get("text", "")),
                    "start": max(0.0, ws - start), "end": max(0.05, we - start)})
    return out


def trim_tagged(tagged, lo, hi):
    """PREVIEW = RENDER under a trim. Captions are laid out on the FULL clip (the same chunks the
    Edit preview shows) and only then moved onto the trimmed clock: shifted by -lo, clamped to
    [0, hi-lo], events fully outside dropped. Re-laying out the shifted words instead (the old
    way) re-chunked them: a word that ended just before In vanished and the first caption read
    «always thought…» in the render while the preview showed «I always thought…»."""
    lo, hi = float(lo), float(hi)
    span = max(0.0, hi - lo)
    out = []
    for e, s in tagged or []:
        a, b = float(e["start"]) - lo, float(e["end"]) - lo
        if b <= 0.0005 or a >= span - 0.0005:
            continue
        ne = dict(e)
        ne["start"], ne["end"] = max(0.0, a), min(span, b)
        if ne.get("lines"):
            ne["lines"] = [[dict(w, start=round(float(w["start"]) - lo, 4), end=round(float(w["end"]) - lo, 4))
                            if isinstance(w, dict) and "start" in w else w for w in line] for line in ne["lines"]]
        out.append((ne, s))
    return out


def shift_titles(headline, lo, span=None):
    """Titles carry their in / out in CLIP time; under a trim they move with the picture."""
    if not headline or not lo:
        return headline
    one = not isinstance(headline, (list, tuple))
    out = []
    for t in ([headline] if one else headline):
        if not t:
            continue
        t = dict(t)
        for k in ("in", "out"):
            if t.get(k) is not None:
                t[k] = max(0.0, float(t[k]) - float(lo))
        if span is not None and t.get("in") is not None and float(t["in"]) >= span:
            continue                                   # the title lives in the trimmed-off part
        if t.get("out") is not None and float(t["out"]) <= 0:
            continue
        out.append(t)
    return (out[0] if out else None) if one else out


def clip_caption_window(tagged, cap_in=None, cap_out=None):
    """Keep captions only inside [cap_in, cap_out] (seconds). Events fully outside are
    dropped; partial ones are clamped. Used to cut titles between scenes / long pauses."""
    if cap_in is None and cap_out is None:
        return tagged
    lo = float(cap_in) if cap_in is not None else -1e9
    hi = float(cap_out) if cap_out is not None else 1e9
    out = []
    for e, s in tagged:
        if e["end"] <= lo or e["start"] >= hi:
            continue
        e = dict(e)
        e["start"] = max(e["start"], lo)
        e["end"] = min(e["end"], hi)
        if e["end"] > e["start"]:
            out.append((e, s))
    return out


def caption_clip(clip_path, words, style, fmt, output_path, work_dir, cap_in=None, cap_out=None, cuts=None, regions=None, headline=None, src_trim=None):
    """Bake captions onto a single clip (no body). Used by the non-destructive
    assemble so a hook's captions are burned only at final assembly time.

    `regions` (optional) lets individual phrases carry their own style (#10 per-phrase style):
    a list of {"start","end"(nullable),"style"} that partitions the timeline. When omitted,
    the whole clip uses the single `style`."""
    if regions:
        regions = [{"start": float(r.get("start", 0)), "end": r.get("end"),
                    "style": st.normalize(r.get("style") or style)} for r in regions]
    else:
        regions = [{"start": 0, "end": None, "style": st.normalize(style)}]
    tagged = build_timeline(words or [], regions, cuts=cuts, fmt=fmt)
    # NOTE: do NOT hold the last caption to the clip end — build_events already gives it a short
    # readable tail (and trims at a scene cut). Forcing end=duration made the last caption hang
    # over trailing footage / the packshot (the #8 bug); the same fix now applies to this path.
    tagged = clip_caption_window(tagged, cap_in, cap_out)
    if src_trim:   # words, regions, cuts, caption window: all CLIP time → laid out, then moved
        tagged = trim_tagged(tagged, src_trim[0], src_trim[1])
        headline = shift_titles(headline, float(src_trim[0]), float(src_trim[1]) - float(src_trim[0]))
    import time as _tc
    _c0 = _tc.time()
    render_format(clip_path, [(dict(e), s) for e, s in tagged], fmt, output_path,
                  work_dir, body_path=None, headline=headline, src_trim=src_trim)
    _ops()["captions_bake"] += _tc.time() - _c0   # the only true pixel render in the batch
    return output_path


def mix_tracks(video_path, tracks, output_path):
    """Mix multiple music tracks under a creative. Each track:
        {path, at(sec into creative), in(sec into track), out(sec), volume(0..1), duck(bool),
         fade_in / fade_out (sec; the fade-out ends where the music ends in the creative, 2.11)}
    A track is trimmed [in,out], delayed to start at `at`, set to its volume; all tracks are
    summed; ducking (sidechain under the voice) applies to the whole music sum if any track asks."""
    tracks = [t for t in (tracks or []) if t.get("path") and os.path.exists(t["path"])]
    if not tracks:
        shutil.copyfile(video_path, output_path)
        return output_path
    inputs = ["-i", video_path]
    parts, labels = [], []
    total = ff.get_video_duration(video_path) if any(float(t.get("fade_out") or 0) > 0 for t in tracks) else 0.0
    for i, t in enumerate(tracks):
        idx = i + 1
        inputs += ["-i", t["path"]]
        a_in = max(0.0, float(t.get("in", 0)))
        a_out = float(t.get("out", 1e6))
        at = int(round(max(0.0, float(t.get("at", 0))) * 1000))
        vol = max(0.0, float(t.get("volume", 0.25)))
        trim = f"atrim={a_in}:{a_out}," if a_out < 1e5 else f"atrim=start={a_in},"
        fades, fi, fo = "", float(t.get("fade_in") or 0), float(t.get("fade_out") or 0)
        if fi > 0:
            fades += f"afade=t=in:st=0:d={fi:.3f},"
        if fo > 0:
            own = a_out - a_in if a_out < 1e5 else ff.get_video_duration(t["path"]) - a_in
            end = max(0.05, min(own, total - at / 1000.0))
            fo = min(fo, end)
            fades += f"afade=t=out:st={max(0.0, end - fo):.3f}:d={fo:.3f},"
        parts.append(f"[{idx}:a]aformat=sample_rates=44100:channel_layouts=stereo,{trim}"
                     f"asetpts=PTS-STARTPTS,{fades}adelay={at}|{at},volume={vol:.3f}[m{i}]")
        labels.append(f"[m{i}]")
    if len(labels) > 1:
        parts.append("".join(labels) + f"amix=inputs={len(labels)}:duration=longest:normalize=0[music]")
    else:
        parts.append(f"{labels[0]}anull[music]")
    if any(t.get("duck", True) for t in tracks):
        parts.append("[music][0:a]sidechaincompress=threshold=0.05:ratio=8:attack=20:release=400[mz]")
        parts.append("[0:a][mz]amix=inputs=2:duration=first:normalize=0[aout]")
    else:
        parts.append("[0:a][music]amix=inputs=2:duration=first:normalize=0[aout]")
    cmd = ["ffmpeg", *inputs, "-filter_complex", "; ".join(parts),
           "-map", "0:v", "-map", "[aout]", "-c:v", "copy", "-c:a", "aac", "-b:a", "192k",
           "-shortest", output_path, "-y"]
    ff.run(cmd)
    return output_path


def mix_music(video_path, music_path, output_path, volume=0.25, start=0.0, duck=True):
    """Mix a music bed under a creative's audio.

    volume: 0..1 music level. start: seconds into the track (catch a good beat).
    duck:   lower music automatically while the voice plays (sidechain compress).
    Music loops to cover the whole video; output is trimmed to the video length.
    """
    vol = max(0.0, float(volume))
    inputs = ["-i", video_path, "-stream_loop", "-1", "-ss", f"{float(start)}", "-i", music_path]
    if duck:
        fc = (f"[1:a]volume={vol}[m]; "
              f"[m][0:a]sidechaincompress=threshold=0.05:ratio=8:attack=20:release=400[mz]; "
              f"[0:a][mz]amix=inputs=2:duration=first:normalize=0[aout]")
    else:
        fc = (f"[1:a]volume={vol}[m]; "
              f"[0:a][m]amix=inputs=2:duration=first:normalize=0[aout]")
    cmd = ["ffmpeg", *inputs, "-filter_complex", fc, "-map", "0:v", "-map", "[aout]",
           "-c:v", "copy", "-c:a", "aac", "-b:a", "192k", "-shortest", output_path, "-y"]
    ff.run(cmd)
    return output_path


def _bake_key(seg, fmt):
    """Content signature of a baked hook: the source file (path + size + mtime, so a re-voiced /
    cut file is a different hook) and every setting that changes its pixels or timing."""
    import hashlib
    import json as _json
    p = seg.get("clip") or ""
    try:
        s = os.stat(p)
        src = [os.path.abspath(p), s.st_size, int(s.st_mtime)]
    except OSError:
        src = [p]
    def _ov(o):
        o = dict(o)
        try:
            q = o.get("path") or o.get("name") or ""
            o["_m"] = int(os.stat(q).st_mtime) if q and os.path.exists(q) else 0
        except OSError:
            pass
        return o
    held = any(w.get("lhold") for w in (seg.get("words") or []))   # 2.6.4: a held word no longer blinks → those hooks are baked anew
    sig = {"v": 3 if held else 2, "src": src, "fmt": fmt, "trim": seg.get("trim"),   # v2: preview-layout under a trim (2.0.0-b15)
           "words": seg.get("words"),
           "style": seg.get("style"), "regions": seg.get("regions"), "headline": seg.get("headline"),
           "cap": [seg.get("cap_in"), seg.get("cap_out")], "cuts": seg.get("cuts"),
           "ov": [_ov(o) for o in (seg.get("overlays") or [])]}
    if fmt != "9:16":
        sig["fit"] = 2   # 2.27.1: 1:1 clips squeezed to 9:16 may lie in the cache → baked anew
    return hashlib.sha1(_json.dumps(sig, sort_keys=True, default=str).encode()).hexdigest()[:20]


def _segment_clip(seg, i, fmt, work_dir):
    """The segment's own clip, ready to join: trimmed, with its captions / titles / stickers burned in.

    A baked hook is cached by EVERYTHING that shapes its pixels (source file, trim, words, style, titles,
    stickers, format): the same hook going into 5 creatives is rendered once, and a re-render after a
    one-comma fix re-bakes only that hook."""
    bake = bool((seg.get("words") and seg.get("style")) or seg.get("headline"))
    key = _bake_key(seg, fmt) if (bake or seg.get("overlays")) else None
    if not key:
        return _bake_segment(seg, i, fmt, work_dir, bake)
    return _cache_make(os.path.join(_cache_dir(), f"hook_{key}.mp4"),
                       lambda tmp: shutil.copyfile(_bake_segment(seg, i, fmt, work_dir, bake), tmp))


def _bake_segment(seg, i, fmt, work_dir, bake):
    path = seg["clip"]
    words = seg.get("words")
    trim = seg.get("trim")
    if trim and not bake:   # nothing to burn in → the cut is the only encode
        tp = os.path.join(work_dir, f"trim_{i}.mp4")
        trim_clip(path, trim[0], trim[1], tp)
        path = tp
    # A segment gets a pixel pass when it has captions to bake OR a title to burn in.
    # Titles alone must still be baked (a clip can carry a headline without captions —
    # e.g. Merge hooks with caption baking off, or a clip that was never transcribed).
    # With a trim, the cut happens INSIDE this pass (one encode instead of two).
    if bake:
        seg_cuts = seg.get("cuts")    # clip time, like the words — caption_clip moves the layout onto the trim
        cap = os.path.join(work_dir, f"cap_{i}.mp4")
        caption_clip(path, words or [], seg.get("style") or {}, fmt, cap, work_dir,
                     seg.get("cap_in"), seg.get("cap_out"), cuts=seg_cuts,
                     regions=(seg.get("regions") if words else None),
                     headline=seg.get("headline"),
                     src_trim=((float(trim[0]), float(trim[1])) if trim else None))
        path = cap
    if seg.get("overlays"):  # PNG / alpha-.mov stickers on top (reaction style)
        ovp = os.path.join(work_dir, f"ov_{i}.mp4")
        ovs = seg["overlays"]
        if trim:   # sticker in / out are clip time; the clip is trimmed by now
            lo_ = float(trim[0])
            ovs = [dict(o, **{k: max(0.0, float(o[k]) - lo_) for k in ("in", "out") if o.get(k) is not None}) for o in ovs]
        apply_overlays(path, ovs, fmt, ovp)
        path = ovp
    return path


def assemble_recipe(segments, fmt, output_path, work_dir=None, bitrates=None, music=None, card=None):
    """Non-destructive assemble. Each segment is a dict:
        {"clip": path}                              -> used as-is (already final)
        {"clip": path, "words": [...], "style": {}} -> captions baked now, then used
    All segments are concatenated in one creative. Captions stay editable as data
    right up to this call — no need to pre-render each hook.
    """
    own = work_dir is None
    work_dir = work_dir or tempfile.mkdtemp(prefix="cs_nd_")
    if card and card.get("on"):   # ▭ every vertical piece (only="parts": Library bodies and packshots, the hooks stay as they are) becomes a card on the background (cached), captions beside it
        _segs = []
        for seg in segments:
            if card.get("only") == "parts" and not seg.get("part"):
                _segs.append(seg)
                continue
            look = card["parts"] if seg.get("part") and card.get("parts") is not None else card   # 2.16: Library parts have their own look (size, corners, shadow, background)
            try:
                sw, sh = ff.get_video_size(seg["clip"])
            except Exception:  # noqa: BLE001
                sw = sh = 0
            if card_active(look, fmt, sw, sh):
                seg = dict(seg, clip=card_frame(seg["clip"], fmt, look, bitrates))
                if seg.get("style"):
                    seg["style"] = card_style(seg["style"], fmt, sw, sh, look)
                if seg.get("regions"):
                    seg["regions"] = [dict(r, style=card_style(r.get("style") or seg.get("style"), fmt, sw, sh, look)) for r in seg["regions"]]
            _segs.append(seg)
        segments = _segs
    try:
        clips = []          # (path, fade_in) — fade_in!=None => overlay-fade onto the prior tail
        for i, seg in enumerate(segments):
            clips.append((_segment_clip(seg, i, fmt, work_dir), seg.get("fade_in")))

        for i, seg in enumerate(segments):   # ☰ Rows editor: a piece played faster / slower
            sp = float(seg.get("speed") or 1.0)
            if abs(sp - 1.0) > 1e-3 and i < len(clips):
                spp = os.path.join(work_dir, f"speed_{i}.mp4")
                speed_clip(clips[i][0], sp, spp)
                clips[i] = (spp, clips[i][1])

        # Split into a hard-concat head + any trailing fade-in overlays (packshots).
        first_fade = next((k for k, (_, fd) in enumerate(clips) if fd), None)
        if first_fade:   # 2.6.2: the clip before the packshot + the packshot = one cached piece, shared by the pack
            joined = _faded_pair(segments[first_fade - 1], segments[first_fade], clips[first_fade - 1][0], clips[first_fade][0],
                                 fmt, float(clips[first_fade][1]), bitrates)
        if first_fade is None or first_fade == 0:
            assembled = os.path.join(work_dir, "assembled.mp4")
            assemble_segments([p for p, _ in clips], fmt, assembled, bitrates=bitrates)
        else:
            assembled = os.path.join(work_dir, "head.mp4")
            assemble_segments([p for p, _ in clips[:first_fade - 1]] + [joined], fmt, assembled, bitrates=bitrates)
            for j, (p, fd) in enumerate(clips[first_fade + 1:]):
                if fd:
                    nxt = os.path.join(work_dir, f"fade_{j}.mp4")
                    append_packshot_fade(assembled, p, nxt, fmt, fade=float(fd), bitrates=bitrates)
                else:  # a non-fade clip after a packshot — just concat it on
                    nxt = os.path.join(work_dir, f"cat_{j}.mp4")
                    assemble_segments([assembled, p], fmt, nxt, bitrates=bitrates)
                assembled = nxt

        if music and music.get("tracks"):
            # segment-anchored multi-track audio: each track starts at the chosen segment's
            # start time IN THIS creative (so timing is correct even if hooks differ in length).
            starts, acc = [], 0.0
            for p, _ in clips:
                starts.append(acc)
                acc += ff.get_video_duration(p)
            tracks = []
            for t in music["tracks"]:
                if not (t.get("path") and os.path.exists(t["path"])):
                    continue
                ss = max(0, min(int(t.get("startSeg", 0)), len(starts) - 1))
                tracks.append({"path": t["path"], "at": (float(t["at"]) if t.get("at") is not None else starts[ss]),   # «at» = seconds into the creative (☰ Rows)
                               "in": float(t.get("in", 0)), "out": float(t.get("out", 1e6)),
                               "volume": float(t.get("volume", 0.25)), "duck": bool(t.get("duck", True)),
                               "fade_in": t.get("fade_in"), "fade_out": t.get("fade_out")})
            mix_tracks(assembled, tracks, output_path)
        elif music and music.get("path"):
            mix_music(assembled, music["path"], output_path,
                      volume=music.get("volume", 0.25), start=music.get("start", 0.0),
                      duck=music.get("duck", True))
        else:
            shutil.copyfile(assembled, output_path)
    finally:
        if own:
            shutil.rmtree(work_dir, ignore_errors=True)
    return output_path


def _last_keyframe_before(path, t, look=30.0):
    """Time of the last video keyframe at or before `t` (None if not found)."""
    try:
        # packet flags (K = keyframe) — no decoding, and the field exists in every ffprobe version
        out = subprocess.run([ff.FFPROBE, "-v", "error", "-select_streams", "v:0",
                              "-show_entries", "packet=pts_time,flags", "-of", "csv=p=0",
                              "-read_intervals", f"{max(0.0, t - look):.3f}%{t + 0.5:.3f}", path],
                             capture_output=True, text=True, timeout=60).stdout
        ks = []
        for x in out.splitlines():
            parts = [y.strip() for y in x.split(",")]
            if len(parts) >= 2 and "K" in parts[1]:
                try:
                    ks.append(float(parts[0]))
                except ValueError:
                    pass
        ks = [k for k in ks if k <= t + 1e-3]
        return max(ks) if ks else None
    except Exception:  # noqa: BLE001
        return None


def _packshot_fade_tail(base_path, pack_path, output_path, fmt, fade, bitrates):
    """2.1.39 FAST packshot fade: only the TAIL is re-encoded. The body before the last keyframe
    ahead of the fade is stream-copied, the few seconds from that keyframe + the packshot are
    encoded in our exact specs, then both are joined by stream copy. Before, the whole creative
    (often 3–4 min of body) was re-encoded just to fade a 3 s packshot in — ~50 s per creative."""
    import time as _tt
    _p0 = _tt.time()
    TW, TH = ff.DIMS[fmt]
    Tb = ff.get_video_duration(base_path)
    Tp = ff.get_video_duration(pack_path)
    f = max(0.05, min(float(fade), Tp - 0.05, Tb - 0.05))
    t0 = max(0.0, Tb - f)
    total = t0 + Tp
    k = _last_keyframe_before(base_path, t0 - 0.05)
    if k is None or k < 1.0 or not _is_concat_ready(base_path, fmt):
        raise RuntimeError("no usable keyframe / base not in specs")
    wd = tempfile.mkdtemp(prefix="cs_pkf_")
    try:
        head = os.path.join(wd, "head.mp4")
        ff.run([ff.FFMPEG, "-i", base_path, "-t", f"{k:.3f}", "-frames:v", str(int(round(k * ff.FPS_OUT))),
                "-map", "0:v:0", "-c", "copy", "-avoid_negative_ts", "make_zero", head, "-y"])
        hf = int(round(k * ff.FPS_OUT))               # head = exactly hf frames (k is a keyframe)
        if abs(ff.video_stream_duration(head) - hf / ff.FPS_OUT) > 0.08:
            raise RuntimeError(f"head {ff.video_stream_duration(head):.3f}s != keyframe {k:.3f}s")
        hd = hf / ff.FPS_OUT
        tail = os.path.join(wd, "tail.mp4")
        tb2, t02 = Tb - hd, t0 - hd
        ext = max(0.0, (t02 + Tp) - tb2)
        norm = (f"scale={TW}:{TH}:force_original_aspect_ratio=increase,crop={TW}:{TH},setsar=1,fps=30")
        N = ff.frames_out(total) - hf                  # the whole creative stays frame-exact
        vf = (f"[0:v]setpts=PTS-STARTPTS,{norm},tpad=stop_mode=clone:stop_duration={ext + 0.2:.3f}[base];"
              f"[1:v]{norm},format=yuva420p,fade=t=in:st=0:d={f:.3f}:alpha=1,setpts=PTS-STARTPTS+{t02:.3f}/TB[pk];"
              f"[base][pk]overlay=0:0:eof_action=pass[vov];[vov]trim=end_frame={N},setpts=PTS-STARTPTS[outv]")
        ff.run([ff.FFMPEG, "-ss", f"{hd:.3f}", "-i", base_path, "-i", pack_path, "-filter_complex", vf, "-map", "[outv]", "-an",
                "-frames:v", str(N)] + ff.encoder_quality_args((bitrates or {}).get("final_export", "8M")) + [tail, "-y"])
        # 2.6.2: the picture is joined on its own, on the frame grid (`duration`), and the sound is mixed in one go. Head and
        # tail used to be joined with their sound: its last AAC packet is longer than the picture, and 1–2 frames froze there.
        lst = os.path.join(wd, "list.txt")
        with open(lst, "w", encoding="utf-8") as fh:
            fh.write(f"file '{head}'\nduration {hd:.6f}\nfile '{tail}'\n")
        vid = os.path.join(wd, "video.mp4")
        ff.run([ff.FFMPEG, "-f", "concat", "-safe", "0", "-i", lst, "-c", "copy", vid, "-y"])
        ms = int(round(t0 * 1000))
        inputs = ["-i", vid, "-i", base_path, "-i", pack_path]
        if ff.has_audio_stream(pack_path):
            pa = f"[2:a]aformat=sample_rates=44100:channel_layouts=stereo,adelay={ms}|{ms}[pa]"
        else:
            inputs += ["-f", "lavfi", "-t", f"{Tp}", "-i", "anullsrc=r=44100:cl=stereo"]
            pa = f"[3:a]adelay={ms}|{ms}[pa]"
        af = (f"[1:a]aformat=sample_rates=44100:channel_layouts=stereo,apad[ba];{pa};"
              f"[ba][pa]amix=inputs=2:duration=longest:normalize=0,atrim=0:{(hf + N) / ff.FPS_OUT:.6f}[outa]")
        ff.run([ff.FFMPEG, *inputs, "-filter_complex", af, "-map", "0:v", "-map", "[outa]", "-c:v", "copy",
                "-c:a", "aac", "-b:a", "192k", "-ar", "44100", "-ac", "2", "-movflags", "+faststart", output_path, "-y"])
        if not _is_concat_ready(output_path, fmt):
            raise RuntimeError("result not in specs")
        got = ff.get_video_duration(output_path)
        if abs(got - total) > 0.15:
            raise RuntimeError(f"length {got:.2f}s != expected {total:.2f}s")
        _ops()["packshot_fade"] = _ops().get("packshot_fade", 0.0) + (_tt.time() - _p0)
        return output_path
    finally:
        shutil.rmtree(wd, ignore_errors=True)


def _piece_key(seg, fmt):
    """What a segment looks like once it is ready to join: its file, trim, speed and everything burned in."""
    return [_bake_key(seg, fmt), float(seg.get("speed") or 1.0)]


def _faded_pair(seg, pack_seg, clip, pack, fmt, fade, bitrates):
    """2.6.2: «body + packshot faded in over its end» as ONE clip in our specs, cached. Every creative of a pack ends
    with the same pair, and the fade used to be encoded again for each of them (72 % of a render with a cached body).
    Now it is encoded once; a creative is then a plain stream-copy join: hook + pair.
    The key is made from the segments, not from `clip` / `pack`: those may be temp files (a trimmed body)."""
    br = bitrates or {"final_export": "8M"}
    sig = json.dumps([_piece_key(seg, fmt), _piece_key(pack_seg, fmt), fmt, round(fade, 3), br.get("final_export"),
                      ff.video_encoder(), "v1"], sort_keys=True, default=str)
    out = os.path.join(_cache_dir(), f"fade_{hashlib.sha1(sig.encode()).hexdigest()[:16]}.mp4")

    def make(tmp):
        append_packshot_fade(normalize_clip(clip, fmt, br), pack, tmp, fmt, fade=fade, bitrates=br)
        _zero_video_start(tmp)
    return _cache_make(out, make)


def append_packshot_fade(base_path, pack_path, output_path, fmt, fade=0.5, bitrates=None):
    """Overlay a packshot onto the tail of `base`, ramping the packshot's opacity
    0 -> 100% over `fade` seconds (a slight overlap onto the body), then playing the
    packshot out at full opacity. The body stays visible underneath during the fade.

    Total length = base + packshot - fade. Audio: body audio plays through, packshot
    audio fades in delayed to match the visual; both are mixed over the overlap.
    """
    bitrates = bitrates or {"final_export": "8M"}
    try:
        return _packshot_fade_tail(base_path, pack_path, output_path, fmt, fade, bitrates)
    except Exception as e:  # noqa: BLE001 — the full re-encode below always works
        _joins()["why"] = (_joins().get("why") or "") + f" · packshot fade: full re-encode ({e})"
    import time as _tt
    _p0 = _tt.time()
    TW, TH = ff.DIMS[fmt]
    Tb = ff.get_video_duration(base_path)
    Tp = ff.get_video_duration(pack_path)
    f = max(0.05, min(float(fade), Tp - 0.05, Tb - 0.05))  # never exceed either clip
    t0 = max(0.0, Tb - f)            # packshot enters here (overlaps body tail)
    total = t0 + Tp
    ext = max(0.0, total - Tb)       # freeze body's last frame to cover the overlay tail
    norm = (f"scale={TW}:{TH}:force_original_aspect_ratio=increase,"
            f"crop={TW}:{TH},setsar=1,fps=30")
    vf = (f"[0:v]{norm},tpad=stop_mode=clone:stop_duration={ext:.3f}[base];"
          f"[1:v]{norm},format=yuva420p,fade=t=in:st=0:d={f:.3f}:alpha=1,"
          f"setpts=PTS-STARTPTS+{t0:.3f}/TB[pk];"
          f"[base][pk]overlay=0:0:eof_action=pass[vov];"
          f"[vov]trim=0:{total:.3f},setpts=PTS-STARTPTS[outv]")

    t0ms = int(round(t0 * 1000))
    inputs = ["-i", base_path, "-i", pack_path]
    if ff.has_audio_stream(pack_path):
        pa = f"[1:a]aformat=sample_rates=44100:channel_layouts=stereo,adelay={t0ms}|{t0ms}[pa]"
    else:  # silent packshot — synthesize silence so the mix stays aligned
        inputs += ["-f", "lavfi", "-t", f"{Tp}", "-i", "anullsrc=r=44100:cl=stereo"]
        pa = f"[2:a]adelay={t0ms}|{t0ms}[pa]"
    af = (f"[0:a]aformat=sample_rates=44100:channel_layouts=stereo,apad[ba];{pa};"
          f"[ba][pa]amix=inputs=2:duration=longest:normalize=0,atrim=0:{total:.3f}[outa]")

    cmd = ["ffmpeg", *inputs, "-filter_complex", vf + ";" + af,
           "-map", "[outv]", "-map", "[outa]"]
    cmd += ff.encoder_quality_args(bitrates["final_export"])
    cmd += ["-c:a", "aac", "-b:a", "192k", "-ar", "44100", "-ac", "2", output_path, "-y"]
    ff.run(cmd)
    _ops()["packshot_fade"] = _ops().get("packshot_fade", 0.0) + (_tt.time() - _p0)
    return output_path


def _stream_dims(path):
    """(width, height) of a media file's first video stream."""
    import subprocess
    try:
        out = subprocess.check_output(
            ["ffprobe", "-v", "error", "-select_streams", "v:0",
             "-show_entries", "stream=width,height", "-of", "csv=p=0", path],
            stderr=subprocess.DEVNULL).decode().strip().split(",")
        return int(out[0]), int(out[1])
    except Exception:
        return 1, 1


def apply_overlays(video_path, overlays, fmt, output_path):
    """Composite PNG / alpha-.mov overlays on top of a clip (whole-clip duration).

    The base is first normalized to the format's render size, so overlay coords
    (x, y, w in render-space px — e.g. 1080x1920 for 9:16) land exactly where the
    user dragged them in the preview. Images loop for the whole clip; videos loop too.
    """
    import math
    overlays = [o for o in (overlays or []) if o.get("path") and os.path.exists(o["path"])]
    if not overlays:
        return video_path
    TW, TH = ff.DIMS[fmt]
    dur = ff.get_video_duration(video_path)  # hard cap so looped/held overlays always terminate
    norm = f"scale={TW}:{TH}:force_original_aspect_ratio=increase,crop={TW}:{TH},setsar=1,fps=30"
    inputs = ["-i", video_path]
    parts = [f"[0:v]{norm}[base]"]
    prev = "[base]"
    img_ext = (".png", ".webp", ".apng", ".gif", ".jpg", ".jpeg")
    for i, ov in enumerate(overlays):
        idx = i + 1
        if os.path.splitext(ov["path"])[1].lower() not in img_ext:
            inputs += ["-stream_loop", "-1", "-i", ov["path"]]  # loop a video overlay for the whole clip
        else:
            inputs += ["-i", ov["path"]]  # a still image: overlay holds the single frame (eof_action=repeat)
        w = max(2, int(round(float(ov.get("w", 240)))))
        x = float(ov.get("x", 0))
        y = float(ov.get("y", 0))
        ang = float(ov.get("angle", 0) or 0)
        if abs(ang) < 0.5:
            parts.append(f"[{idx}:v]scale={w}:-1[ov{i}]")
            X, Y = int(round(x)), int(round(y))
        else:  # rotate around the sticker's own centre, then re-anchor so the centre is unchanged
            iw, ih = _stream_dims(ov["path"])
            h = w * ih / max(1, iw)
            rad = math.radians(ang)
            ow = abs(w * math.cos(rad)) + abs(h * math.sin(rad))
            oh = abs(w * math.sin(rad)) + abs(h * math.cos(rad))
            parts.append(f"[{idx}:v]scale={w}:-1,rotate={rad:.5f}:c=none:"
                         f"ow={int(math.ceil(ow))}:oh={int(math.ceil(oh))}[ov{i}]")
            X = int(round(x + w / 2 - ow / 2))
            Y = int(round(y + h / 2 - oh / 2))
        out = f"[c{i}]"
        oi, oo = ov.get("in"), ov.get("out")          # show the sticker only within [in, out] seconds
        enable = ""
        if oi is not None or oo is not None:
            lo = float(oi) if oi is not None else 0.0
            hi = float(oo) if oo is not None else 1e9
            enable = f":enable='between(t,{lo},{hi})'"
        parts.append(f"{prev}[ov{i}]overlay={X}:{Y}:format=auto:eof_action=repeat{enable}{out}")
        prev = out
    cmd = ["ffmpeg", *inputs, "-filter_complex", "; ".join(parts),
           "-map", prev, "-map", "0:a?", "-t", f"{dur:.3f}"]
    cmd += ff.encoder_quality_args("12M")
    cmd += ["-c:a", "aac", "-b:a", "192k", output_path, "-y"]
    ff.run(cmd)
    return output_path


def assemble(hook_path, body_path, fmt, output_path, work_dir=None, bitrates=None):
    """Concat a captioned hook with a (pre-localized) body clip -> final creative.

    Reuses the same fps/SAR normalization + loudness matching as the localization
    concat, so a fresh hook snaps onto a reused body in one fast ffmpeg pass.
    """
    own = work_dir is None
    work_dir = work_dir or tempfile.mkdtemp(prefix="cs_asm_")
    bitrates = bitrates or {"temp_hook": "35M", "final_export": "8M"}
    try:
        _concat_body(hook_path, body_path, fmt, output_path, work_dir, bitrates)
    finally:
        if own:
            shutil.rmtree(work_dir, ignore_errors=True)
    return output_path


def render(video_path, words, regions, formats, output_dir, work_dir=None,
           bodies=None, default_body=None, scale_factors=None, bitrates=None,
           smart_trim=False, out_prefix="caption", cuts=None, headline=None, trim=None, card=None, alpha=False):
    """Top-level render. Returns list of output file paths (one per format).

    `regions`: list of {"start","end","style"} OR pass a single style via
               regions=[{"start":0,"end":None,"style": {...}}].
    `bodies`:  optional {fmt: body_path}; `default_body`: fallback body for all formats.
    """
    os.makedirs(output_dir, exist_ok=True)
    own_work = work_dir is None
    work_dir = work_dir or tempfile.mkdtemp(prefix="cs_render_")
    bodies = bodies or {}
    outputs = []
    try:
        if trim:
            headline = shift_titles(headline, float(trim[0]), float(trim[1]) - float(trim[0]))
        for fmt in formats:
            body = bodies.get(fmt, default_body)
            out = os.path.join(output_dir, f"{fmt.replace(':', 'x')}_{out_prefix}" + ("_alpha.mov" if alpha else ".mp4"))
            # the layout per format: kinetic blocks use the whole frame width (16:9 / 1:1)
            src_f, regions_f = video_path, regions
            if card and not alpha:   # ▭ a vertical clip as a card on its background; captions in the side panels
                sw, sh = ff.get_video_size(video_path)
                if card_active(card, fmt, sw, sh):
                    src_f = card_frame(video_path, fmt, card, bitrates)
                    regions_f = [dict(r, style=card_style(r.get("style"), fmt, sw, sh, card)) for r in regions]
            tagged = build_timeline(words, regions_f, cuts=cuts, fmt=fmt)
            if trim:   # video_path is the trimmed clip; words / regions / cuts / titles are clip time
                tagged = trim_tagged(tagged, trim[0], trim[1])
            per_fmt = [(dict(e), s) for e, s in tagged]
            render_format(src_f, per_fmt, fmt, out, work_dir,
                          body_path=body, scale_factors=scale_factors,
                          bitrates=bitrates, smart_trim=smart_trim, headline=headline, alpha=alpha)
            outputs.append(out)
    finally:
        if own_work:
            shutil.rmtree(work_dir, ignore_errors=True)
    return outputs


# ---------------------------------------------------------------- ▭ Card on a background (2.2.8)
# A VERTICAL clip shown inside a 16:9 / 1:1 frame as a «card»: a background (blurred copy of the clip,
# a colour, a gradient, an image or a looping video) with the clip on top — scaled to a share of the
# frame height, rounded corners, a soft shadow, at the centre / left / right. Captions then go in the
# side panels next to the card (subtitles.caption_column reads style["_card"]).
CARD_DEFAULT = {"on": False, "fmt": "16:9", "h": 0.96, "x": 0.5, "radius": 28, "shadow": True,
                "bg": {"type": "blur", "c1": "#b3203a", "c2": "#7a1026", "path": None}}


def card_cfg(card):
    c = dict(CARD_DEFAULT)
    c.update({k: v for k, v in (card or {}).items() if k != "bg"})
    c["bg"] = dict(CARD_DEFAULT["bg"], **((card or {}).get("bg") or {}))
    return c


def card_active(card, fmt, src_w, src_h):
    """The card applies to a non-vertical output of a vertical (or square-ish narrower) clip."""
    if not (card and card.get("on")) or fmt not in ff.DIMS:
        return False
    TW, TH = ff.DIMS[fmt]
    return TW > TH * 0.95 and src_w and src_h and (src_w / float(src_h)) < (TW / float(TH)) * 0.9


def card_geometry(fmt, src_w, src_h, card):
    """(x0, y0, w, h) of the card in output px — the SAME formula the preview uses."""
    c = card_cfg(card)
    TW, TH = ff.DIMS[fmt]
    _r = lambda v: int(math.floor(v + 0.5))          # = JS Math.round (Python's round() is banker's)
    ch = _r(TH * max(0.3, min(1.3, float(c["h"]))) / 2) * 2
    cw = _r(ch * float(src_w) / float(src_h) / 2) * 2
    x0 = _r(float(c["x"]) * TW - cw / 2.0)
    x0 = max(0, min(TW - cw, x0)) if cw <= TW else (TW - cw) // 2   # over 100 % the picture goes past the frame
    y0 = (TH - ch) // 2
    return x0, y0, cw, ch


def card_style(style, fmt, src_w, src_h, card):
    """Hand the card geometry to the caption layout (side panels) — a copy, never the original."""
    if not card_active(card, fmt, src_w, src_h):
        return style
    x0, y0, cw, ch = card_geometry(fmt, src_w, src_h, card)
    s = dict(style or {})
    s["_card"] = {"x0": x0, "w": cw}
    return s


def _hex(c, d=(0, 0, 0)):
    try:
        c = str(c).lstrip("#")
        return tuple(int(c[i:i + 2], 16) for i in (0, 2, 4))
    except Exception:  # noqa: BLE001
        return d


def card_frame(src, fmt, card, bitrates=None):
    """Encode `src` (vertical) as the card on its background in `fmt`. Cached by content + settings:
    a body used in 20 creatives is framed once. Audio is kept as it is. Returns the framed clip."""
    c = card_cfg(card)
    sw, sh = ff.get_video_size(src)
    if not card_active(c, fmt, sw, sh):
        return src
    bitrates = bitrates or {"final_export": "8M"}
    TW, TH = ff.DIMS[fmt]
    bgp = c["bg"].get("path")
    try:
        stt = os.stat(src)
        bsig = ""
        if bgp and os.path.exists(bgp):
            bs = os.stat(bgp)
            bsig = f"{os.path.abspath(bgp)}|{bs.st_size}|{int(bs.st_mtime)}"
        sig = json.dumps([os.path.abspath(src), stt.st_size, int(stt.st_mtime), fmt, c["h"], c["x"], c["radius"], c["shadow"],
                          c["bg"].get("type"), c["bg"].get("c1"), c["bg"].get("c2"), bsig, bitrates.get("final_export"), ff.video_encoder(), "card2"])
    except OSError:
        return src
    out = os.path.join(_cache_dir(), f"card_{hashlib.sha1(sig.encode()).hexdigest()[:16]}.mp4")
    return _cache_make(out, lambda tmp: _card_to(src, fmt, c, sw, sh, bgp, bitrates, tmp))


def _card_to(src, fmt, c, sw, sh, bgp, bitrates, tmp):
    TW, TH = ff.DIMS[fmt]
    x0, y0, cw, ch = card_geometry(fmt, sw, sh, c)
    work = tempfile.mkdtemp(prefix="cs_card_")
    try:
        dur = ff.video_stream_duration(src) or 0
        N = ff.frames_out(dur)
        T = N / ff.FPS_OUT
        rad = int(max(0, min(min(cw, ch) // 2, float(c["radius"]))))
        # rounded-corner mask (white = card) and the drop shadow, both as PNGs
        mask = os.path.join(work, "mask.png")
        m = Image.new("L", (cw, ch), 0)
        ImageDraw.Draw(m).rounded_rectangle([0, 0, cw - 1, ch - 1], radius=rad, fill=255)
        m.save(mask)
        inputs = ["-i", src, "-loop", "1", "-t", f"{T:.6f}", "-i", mask]
        bt = c["bg"].get("type") or "blur"
        if bt in ("image",) and bgp and os.path.exists(bgp):
            inputs += ["-loop", "1", "-t", f"{T:.6f}", "-i", bgp]
            bg = f"[2:v]scale={TW}:{TH}:force_original_aspect_ratio=increase,crop={TW}:{TH},setsar=1,fps=30[bg]; "
        elif bt == "video" and bgp and os.path.exists(bgp):
            inputs += ["-stream_loop", "-1", "-t", f"{T:.6f}", "-i", bgp]
            bg = f"[2:v]scale={TW}:{TH}:force_original_aspect_ratio=increase,crop={TW}:{TH},setsar=1,fps=30,trim=end_frame={N},setpts=PTS-STARTPTS[bg]; "
        elif bt in ("color", "gradient"):
            g = os.path.join(work, "bg.png")
            a, b = _hex(c["bg"].get("c1"), (179, 32, 58)), _hex(c["bg"].get("c2") if bt == "gradient" else c["bg"].get("c1"), (122, 16, 38))
            im = Image.new("RGB", (1, 256))
            for yy in range(256):
                k = yy / 255.0
                im.putpixel((0, yy), tuple(int(a[i] + (b[i] - a[i]) * k) for i in range(3)))
            im.resize((TW, TH), Image.BILINEAR).save(g)
            inputs += ["-loop", "1", "-t", f"{T:.6f}", "-i", g]
            bg = f"[2:v]fps=30,setsar=1[bg]; "
        else:   # blur: the clip itself, blurred and darkened (the old pillarbox look)
            # 2.15: blurred at a quarter of the size and scaled back: the same picture, several times faster (a long body counts)
            Q = 4
            bg = (f"[0:v]fps=30,scale={TW // Q}:{TH // Q}:force_original_aspect_ratio=increase:flags=area,crop={TW // Q}:{TH // Q},"
                  f"boxblur={40 // Q},colorchannelmixer=rr=0.45:gg=0.45:bb=0.45,setsar=1,format=yuv420p[bg]; ")
        fc = bg
        last = "[bg]"
        small = "boxblur" in bg   # the background is still small: the shadow goes on it before it is scaled up
        if c.get("shadow"):
            shp = os.path.join(work, "shadow.png")
            simg = Image.new("RGBA", (TW, TH), (0, 0, 0, 0))
            ImageDraw.Draw(simg).rounded_rectangle([x0 - 6, y0 + 10, x0 + cw + 6, y0 + ch + 22], radius=rad + 6, fill=(0, 0, 0, 150))
            simg = simg.filter(ImageFilter.GaussianBlur(28))
            (simg.resize((TW // 4, TH // 4), Image.BILINEAR) if small else simg).save(shp)
            si = len([x for x in inputs if x == "-i"])
            inputs += ["-loop", "1", "-t", f"{T:.6f}", "-i", shp]
            fc += f"{last}[{si}:v]overlay=0:0[bgs]; "
            last = "[bgs]"
        if small:
            fc += f"{last}scale={TW}:{TH}:flags=bilinear,setsar=1[bgl]; "
            last = "[bgl]"
        fc += (f"[0:v]fps=30,scale={cw}:{ch},setsar=1,format=yuva420p[fg0]; [1:v]format=gray,scale={cw}:{ch}[mk]; "
               f"[fg0][mk]alphamerge[fg]; {last}[fg]overlay={x0}:{y0}:shortest=1,format=yuv420p,"
               f"tpad=stop_mode=clone:stop_duration=0.2,trim=end_frame={N},setpts=PTS-STARTPTS[v]")
        has_a = ff.has_audio_stream(src)
        if has_a:
            amap = ["-map", "0:a", "-c:a", "aac", "-b:a", "192k", "-ar", "44100", "-ac", "2"]
        else:
            amap = ["-an"]
        ff.run([ff.FFMPEG, "-nostdin", *inputs, "-filter_complex", fc, "-map", "[v]", *amap, "-frames:v", str(N),
                "-pix_fmt", "yuv420p"] + ff.encoder_quality_args(bitrates["final_export"]) + [tmp, "-y"])
    finally:
        shutil.rmtree(work, ignore_errors=True)


# ---------------------------------------------------------------- ✂ fast cut (2.2.14)
# A cut in the middle of a long clip used to re-encode the WHOLE clip (≈ 30 s for a 4-min body).
# Now only the frames between a cut point and the nearest keyframe are encoded; every whole GOP in
# between is stream-copied, then the pieces are joined by stream copy and the sound (cheap) is cut on
# the sample. It only runs when the encoded pieces come out with the SAME stream parameters as the clip
# (true for clips Assembler encoded itself — e.g. the result of an earlier cut); anything else, or any
# check that doesn't add up, falls back to the full re-encode. Same frames, same length, same result.
def _vstream_info(path):
    try:
        out = subprocess.run([ff.FFPROBE, "-v", "error", "-select_streams", "v:0", "-show_entries",
                              "stream=codec_name,profile,level,width,height,pix_fmt,r_frame_rate,has_b_frames,nb_frames",
                              "-of", "json", path], capture_output=True, text=True, timeout=60).stdout
        return (json.loads(out).get("streams") or [{}])[0]
    except Exception:  # noqa: BLE001
        return {}


def _keyframe_frames(path, r):
    """Frame numbers of every video keyframe (packet flags — no decoding)."""
    out = subprocess.run([ff.FFPROBE, "-v", "error", "-select_streams", "v:0", "-show_entries", "packet=pts_time,flags",
                          "-of", "csv=p=0", path], capture_output=True, text=True, timeout=120).stdout
    ks = set()
    for line in out.splitlines():
        p = [x.strip() for x in line.split(",")]
        if len(p) >= 2 and "K" in p[1]:
            try:
                ks.add(int(round(float(p[0]) * r)))
            except ValueError:
                pass
    return sorted(ks)


def _count_frames(path):
    try:
        out = subprocess.run([ff.FFPROBE, "-v", "error", "-select_streams", "v:0", "-count_packets",
                              "-show_entries", "stream=nb_read_packets", "-of", "csv=p=0", path],
                             capture_output=True, text=True, timeout=120).stdout.strip()
        return int(out.split(",")[0])
    except Exception:  # noqa: BLE001
        return -1


_SAME = ("codec_name", "profile", "level", "width", "height", "pix_fmt", "r_frame_rate")


def _param_sets(path):
    """The H.264 SPS + PPS of a clip (bytes). Joined pieces must carry IDENTICAL ones: the joined MP4
    keeps only the first piece's, so a piece made by another encoder / settings would decode wrong."""
    raw = subprocess.run([ff.FFMPEG, "-nostdin", "-v", "error", "-i", path, "-map", "0:v:0", "-c:v", "copy",
                          "-bsf:v", "h264_mp4toannexb", "-frames:v", "1", "-f", "h264", "-"],
                         capture_output=True, timeout=60).stdout[:200000]
    out, i, n = set(), 0, len(raw)
    starts = []
    while True:
        j = raw.find(b"\x00\x00\x01", i)
        if j < 0:
            break
        starts.append(j + 3)
        i = j + 3
    for k, st_ in enumerate(starts):
        end = (starts[k + 1] - 3) if k + 1 < len(starts) else n
        nal = raw[st_:end].rstrip(b"\x00")
        if nal and (nal[0] & 0x1F) in (7, 8):
            out.add(bytes(nal))
    return frozenset(out)


def _smart_cut(clip_path, keeps_f, r, has_audio, output_path, total_frames):
    """keeps_f = [(first_frame, end_frame_exclusive)…]. Raises if anything doesn't line up."""
    import time as _tt
    _t0 = _tt.time()
    src = _vstream_info(clip_path)
    if src.get("codec_name") != "h264" or src.get("pix_fmt") != "yuv420p":
        raise RuntimeError("not h264 / yuv420p")
    ks = _keyframe_frames(clip_path, r)
    if not ks:
        raise RuntimeError("no keyframes")
    src_ps = _param_sets(clip_path)
    if not src_ps:
        raise RuntimeError("no SPS/PPS found")
    wd = tempfile.mkdtemp(prefix="cs_scut_")
    try:
        pieces, n_enc, n_copy = [], 0, 0

        def enc(a, b):
            nonlocal n_enc
            pth = os.path.join(wd, f"p{len(pieces):03d}.mp4")
            ff.run([ff.FFMPEG, "-nostdin", "-ss", f"{a / r:.6f}", "-i", clip_path, "-frames:v", str(b - a), "-an",
                    *ff.encoder_quality_args("12M"), "-r", f"{r:g}", pth, "-y"])
            got = _vstream_info(pth)
            if any(str(got.get(k)) != str(src.get(k)) for k in _SAME):
                raise RuntimeError("encoded piece differs: " + ", ".join(f"{k} {src.get(k)}→{got.get(k)}" for k in _SAME if str(got.get(k)) != str(src.get(k))))
            if _param_sets(pth) != src_ps:
                raise RuntimeError("encoded piece has other SPS/PPS (another encoder or settings)")
            pieces.append((pth, b - a))
            n_enc += b - a

        def copy(a, b):
            nonlocal n_copy
            pth = os.path.join(wd, f"p{len(pieces):03d}.mp4")
            ff.run([ff.FFMPEG, "-nostdin", "-ss", f"{a / r:.6f}", "-i", clip_path, "-frames:v", str(b - a), "-an",
                    "-c:v", "copy", "-avoid_negative_ts", "make_zero", pth, "-y"])
            pieces.append((pth, b - a))
            n_copy += b - a

        for a, b in keeps_f:
            if b <= a:
                continue
            k1 = next((k for k in ks if k >= a), None)                       # first whole GOP of this keep
            k2 = max([k for k in ks if k <= b] or [None]) if b < total_frames else b   # its last keyframe (or the clip end)
            if k1 is None or k2 is None or k2 - k1 < int(r):                  # under ~1 s to copy → just encode it
                enc(a, b)
                continue
            if k1 > a:
                enc(a, k1)
            copy(k1, k2)
            if b > k2:
                enc(k2, b)
        if n_copy == 0:
            raise RuntimeError("nothing to copy")
        for pth, n in pieces:                                                  # every piece exactly its frames
            c = _count_frames(pth)
            if c != n:
                raise RuntimeError(f"piece {os.path.basename(pth)}: {c} frames, expected {n}")
        lst = os.path.join(wd, "list.txt")
        with open(lst, "w", encoding="utf-8") as fh:
            for pth, _n in pieces:
                fh.write("file '" + pth.replace("'", "'\\''") + "'\n")
        vid = os.path.join(wd, "video.mp4")
        ff.run([ff.FFMPEG, "-nostdin", "-f", "concat", "-safe", "0", "-i", lst, "-c", "copy", vid, "-y"])
        N = sum(n for _p, n in pieces)
        if _count_frames(vid) != N:
            raise RuntimeError("joined video frame count off")
        cmd = [ff.FFMPEG, "-nostdin", "-i", vid]
        if has_audio:   # the sound: cut on the sample (atrim) and re-encoded — fast, and it never drifts
            fc = []
            for i, (a, b) in enumerate(keeps_f):
                fc.append(f"[1:a]atrim=start={a / r:.6f}:end={b / r:.6f},asetpts=PTS-STARTPTS[a{i}]")
            fc.append("".join(f"[a{i}]" for i in range(len(keeps_f))) + f"concat=n={len(keeps_f)}:v=0:a=1,apad,atrim=0:{N / r:.6f}[aout]")
            cmd += ["-i", clip_path, "-filter_complex", "; ".join(fc), "-map", "0:v", "-map", "[aout]",
                    "-c:v", "copy", "-c:a", "aac", "-b:a", "192k", "-ar", "44100", "-ac", "2"]
        else:
            cmd += ["-map", "0:v", "-c:v", "copy"]
        ff.run(cmd + ["-movflags", "+faststart", output_path, "-y"])
        if _count_frames(output_path) != N:
            raise RuntimeError("final frame count off")
        _ops()["fast_cut"] = _ops().get("fast_cut", 0.0) + (_tt.time() - _t0)
        print(f"[cut] fast: {n_copy} frames copied, {n_enc} encoded, {_tt.time() - _t0:.1f}s", flush=True)
        return output_path
    finally:
        shutil.rmtree(wd, ignore_errors=True)
