"""2.22.6 · 🖍 Marker on a DARK word: a yellow stripe and the word's own colour (before: a dark stripe + dark ink = a black box).

Run from the repo root:   python3 -m pytest tests/test_marker_dark.py
"""
import os
import sys
import tempfile

sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
from PIL import Image  # noqa: E402
from engine import compose as C, styles as st, subtitles as S, lyrics as L  # noqa: E402


def test_colours():
    assert L.marker_colors([30, 26, 34, 255]) == (L.MARKER_LIGHT, (30, 26, 34, 255))
    assert L.marker_colors([255, 255, 255, 255]) == ((255, 255, 255, 255), L.MARKER_INK)


def test_a_dark_caption_word_gets_a_yellow_stripe():
    ws = [{"word": "Grandpa", "start": 0.0, "end": 0.6, "fx2": "marker"}, {"word": "come", "start": 0.6, "end": 1.0}]
    s = st.normalize({"text_color": [30, 26, 34, 255], "karaoke": {"enabled": False}, "stroke": {"width": 0}})
    e, s2 = C.build_timeline(ws, [{"start": 0, "end": None, "style": s}])[-1]
    p = tempfile.mktemp(suffix=".png")
    S.render_subtitle_png(e, p, 1080, 1920, st.resolve_font(s2["font_name"]), s2, 1.0, fx_t=0.9)
    cols = {px[:3] for px in Image.open(p).convert("RGBA").getdata() if px[3] == 255}
    assert (255, 226, 77) in cols and (30, 26, 34) in cols


def test_own_marker_colour():
    """2.22.7 · the word's own marker colour (fxc): that stripe, dark ink on a light one, white / the word on a dark one."""
    assert L.marker_colors([30, 26, 34, 255], "#3ad1ff") == ((58, 209, 255, 255), L.MARKER_INK)
    assert L.marker_colors([30, 26, 34, 255], "#202060") == ((32, 32, 96, 255), (255, 255, 255, 255))
    assert L.marker_colors([255, 255, 255, 255], "#202060")[1] == (255, 255, 255, 255)
    assert L.marker_colors([255, 255, 255, 255], "bad") == ((255, 255, 255, 255), L.MARKER_INK)


def test_marker_stripes_of_one_line_have_one_height():
    """2.22.11 · «come» and «on!» each with a Marker: one band (no staircase from the «!»)."""
    ws = [{"word": "come", "start": 0.0, "end": 0.4, "fx2": "marker"}, {"word": "on!", "start": 0.4, "end": 0.9, "fx2": "marker"}]
    s = st.normalize({"text_color": [30, 26, 34, 255], "karaoke": {"enabled": False}, "stroke": {"width": 0}, "punctuation": "all"})
    e, s2 = C.build_timeline(ws, [{"start": 0, "end": None, "style": s}])[-1]
    p = tempfile.mktemp(suffix=".png")
    S.render_subtitle_png(e, p, 1080, 1920, st.resolve_font(s2["font_name"]), s2, 1.0, fx_t=2.0)
    im = Image.open(p).convert("RGBA")
    xs = [x for x in range(1080) if any(im.getpixel((x, y))[:3] == (255, 226, 77) for y in range(0, 1920, 3))]
    mid = (min(xs) + max(xs)) // 2
    def top(x0, x1):
        return min(y for y in range(1920) for x in range(x0, x1, 4) if im.getpixel((x, y))[:3] == (255, 226, 77))
    assert abs(top(min(xs), mid - 40) - top(mid + 40, max(xs))) <= 2


def test_neighbouring_marker_words_share_one_band():
    """2.22.12 · «come on!» both with a Marker: no gap in the stripe between them."""
    ws = [{"word": "come", "start": 0.0, "end": 0.4, "fx2": "marker"}, {"word": "on!", "start": 0.4, "end": 0.9, "fx2": "marker"}]
    s = st.normalize({"text_color": [30, 26, 34, 255], "karaoke": {"enabled": False}, "stroke": {"width": 0}, "punctuation": "all"})
    e, s2 = C.build_timeline(ws, [{"start": 0, "end": None, "style": s}])[-1]
    p = tempfile.mktemp(suffix=".png")
    S.render_subtitle_png(e, p, 1080, 1920, st.resolve_font(s2["font_name"]), s2, 1.0, fx_t=2.0)
    im = Image.open(p).convert("RGBA")
    Y = (255, 226, 77)
    rows = [y for y in range(1920) if any(im.getpixel((x, y))[:3] == Y for x in range(0, 1080, 6))]
    yb = rows[-1] - 3   # a row near the bottom of the band, under the letters
    xs = [x for x in range(1080) if im.getpixel((x, yb))[:3] == Y]
    assert xs and max(xs) - min(xs) + 1 == len(xs), "the stripe has a gap"
