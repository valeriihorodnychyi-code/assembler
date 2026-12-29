"""2.32.0 · new looks: the key word found by itself, the pen circle, torn labels, captions from the left, a second line colour.

Run from the repo root:   python3 -m pytest tests/test_new_looks.py
"""
import json
import os
import sys
import tempfile

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, ROOT)
from PIL import Image  # noqa: E402
from engine import compose as C, lyrics as L, styles as st, subtitles as S  # noqa: E402

NEW = ["Ink Strip", "Quiet Serif", "Two Fonts", "Orange Keyword", "Bone + Gold", "Marker Word", "Scribble Circle", "Taped Labels",
       "Title - Scribble Circle", "Title - Taped Labels"]


def words(t, **k):
    return [dict({"word": w, "start": round(i * .3, 2), "end": round(i * .3 + .28, 2)}, **k) for i, w in enumerate(t.split())]


def load(n, **k):
    return st.normalize(dict(json.load(open(os.path.join(ROOT, "styles", n + ".json"), encoding="utf-8")), **k))


def shot(ws, s, t=9.0, i=-1):
    tl = C.build_timeline(ws, [{"start": 0, "end": None, "style": s}])
    e, s2 = tl[i]
    p = tempfile.mktemp(suffix=".png")
    S.render_subtitle_png(e, p, 1080, 1920, st.resolve_font(s2["font_name"]), s2, 1.0, fx_t=t)
    return Image.open(p).convert("RGBA"), e, tl


def count(im, rgb, tol=12):
    return sum(1 for q in im.resize((540, 960), Image.NEAREST).getdata() if q[3] > 200 and all(abs(a - b) <= tol for a, b in zip(q, rgb)))


def test_presets_load_with_their_fonts():
    for n in NEW:
        s = load(n)
        assert st.resolve_font(s["font_name"]), n
        assert not s["accent"].get("font_name") or st.resolve_font(s["accent"]["font_name"]), n


def test_key_word():
    w = words("Walk 15 min a day in my living room")
    assert sorted(L.key_words(w)) == [1, 2]
    assert L.key_words(words("most advice is just noise")) == {4}
    tl = C.build_timeline(w, [{"start": 0, "end": None, "style": load("Orange Keyword")}])
    assert [x["text"] for ln in tl[0][0]["lines"] for x in ln if x.get("accent")] == ["15", "min"]
    w[0]["accent"] = True   # marked by hand: only that one, in this caption
    tl = C.build_timeline(w, [{"start": 0, "end": None, "style": load("Orange Keyword")}])
    assert [x["text"] for ln in tl[0][0]["lines"] for x in ln if x.get("accent")] == ["Walk"]


def test_circle_goes_round_a_word_that_has_time():
    w = lambda *a: [{"text": t, "start": s} for t, s in a]
    long = w(("every", 0), ("single", .3), ("morning", .7))
    assert L.circle_word(long, 2.5) == {2}                         # the usual key word, there is time for the pen
    assert L.circle_word(long, 1.4) == {1}                         # too late for it: an earlier word
    assert L.circle_word(w(("Just", 0), ("15", .3), ("minutes", .5), ("a", .9), ("day", 1.0)), 1.5) == {1, 2}
    assert L.circle_word(w(("single", 0), ("day?", .3)), .8) == {0}   # a very short caption


def test_circle_is_drawn_by_time_and_closes_before_the_caption_leaves():
    w = words("most advice is noise")
    w[-1]["accent"] = True   # chosen by hand: the last word, the loop still closes
    s = load("Scribble Circle")
    pen = (255, 225, 77)
    a, b, c = (count(shot(w, s, t)[0], pen) for t in (.85, .9 + (tl_end(w, s) - .9) * .42, 9.0))
    assert a == 0 and 0 < b < c
    im, e, tl = shot(w, s, tl_end(w, s) - .02)
    assert count(im, pen) >= c * .98


def tl_end(w, s):
    return C.build_timeline(w, [{"start": 0, "end": None, "style": s}])[-1][0]["cap_end"]


def test_torn_labels_line_by_line():
    w = words("walk every day in the living room")
    s = load("Taped Labels")
    ink, red = (20, 19, 18), (226, 51, 42)
    im, _, tl = shot(w, s, i=0)
    assert count(im, ink) > 2000 and count(im, red) == 0      # the second label waits for its first word
    im, _, _ = shot(w, s)
    assert count(im, ink) > 2000 and count(im, red) > 2000


def test_left_and_second_line():
    im, e, _ = shot(words("walk every day in the living room now"), load("Bone + Gold", animation={"type": "none"}))
    x0 = im.getchannel("A").point(lambda v: 255 if v > 250 else 0).getbbox()[0]
    assert len(e["lines"]) == 2 and abs(x0 - 84) < 14
    assert count(im, (255, 244, 221)) > 300 and count(im, (255, 208, 138)) > 300
