"""2.31.0 · a title's band: soft ends / a slanted ribbon, behind one of its two fonts; every «Title - …» preset has two fonts.

Run from the repo root:   python3 -m pytest tests/test_title_band.py
"""
import glob
import json
import os
import sys
import tempfile

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, ROOT)
from PIL import Image  # noqa: E402
from engine import compose as C, styles as st, subtitles as S  # noqa: E402

WS = [dict({"word": w, "start": i * .3, "end": i * .3 + .28, "title": "t"}, **({"accent": True} if i > 1 else {}), **({"brk": "nl"} if i == 1 else {}))
      for i, w in enumerate("Home workouts for women".split())]


def shot(shape, part):
    s = st.normalize({"font_name": "Poppins-Bold.ttf", "font_size": 80, "margin_bottom": 960, "text_color": [255, 255, 255, 255], "shadow": {"enabled": False},
                      "accent": {"color": [255, 255, 255, 255]}, "plate": {"enabled": True, "color": [255, 0, 0, 255], "pad_x": 100, "pad_y": 10, "shape": shape, "part": part}})
    e, s2 = C.build_timeline(WS, [{"start": 0, "end": None, "style": s}])[0]
    p = tempfile.mktemp(suffix=".png")
    S.render_subtitle_png(e, p, 1080, 1920, st.resolve_font(s2["font_name"]), s2, 1.0)
    return Image.open(p).convert("RGBA")


def red_rows(im, x):
    return [y for y in range(700, 1200) if im.getpixel((x, y))[0] > 200 and im.getpixel((x, y))[1] < 60 and im.getpixel((x, y))[3] > 150]


def test_band_is_behind_one_font_only():
    a, b, both = (red_rows(shot("soft", p), 320) for p in ("first", "second", "all"))
    assert a and b and max(a) < min(b)
    assert min(both) <= min(a) and max(both) >= max(b)


def test_soft_band_melts_and_ribbon_is_slanted():
    im = shot("soft", "first")
    y = sorted(red_rows(im, 320))[len(red_rows(im, 320)) // 2]
    al = [im.getpixel((x, y))[3] for x in range(0, 1080)]
    x0 = next(i for i, v in enumerate(al) if v > 0)
    assert al[x0] < 40 and al[x0 + 30] < al[x0 + 80]
    r = shot("slant", "first")
    ys = red_rows(r, 320)
    left = lambda y: next(x for x in range(1080) if r.getpixel((x, y))[3] > 128)
    assert left(min(ys) + 2) > left(max(ys) - 2) + 5


def test_every_title_preset_has_two_fonts():
    L = glob.glob(os.path.join(ROOT, "styles", "Title - *.json"))
    assert len(L) >= 11
    for f in L:
        s = json.load(open(f, encoding="utf-8"))
        assert s["accent"]["font_name"] and (s["accent"]["font_name"] != s["font_name"] or s["plate"].get("color2")), f   # torn labels: one font, two colours
        assert st.resolve_font(s["font_name"]) and st.resolve_font(s["accent"]["font_name"]), f
        assert not (s.get("lyrics") or {}).get("enabled"), f
