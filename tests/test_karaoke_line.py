"""2.22 · karaoke by LINE (Val's favourite): the line being spoken is drawn in its own font (Regular → ExtraBold),
the other line stays Regular; both centred. Engine = preview (drawCaptions «_kl»).

Run from the repo root:   python3 -m pytest tests/test_karaoke_line.py
"""
import os
import sys
import tempfile

sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
from PIL import Image  # noqa: E402
from engine import compose as C, styles as st, subtitles as S  # noqa: E402

WS = [{"word": w, "start": i * 0.3, "end": i * 0.3 + 0.28} for i, w in enumerate("So it's actually just a marketing gimmick".split())]


def _ink(style, k):
    tl = C.build_timeline(WS, [{"start": 0, "end": None, "style": style}])
    e, s = tl[k]
    p = tempfile.mktemp(suffix=".png")
    S.render_subtitle_png(e, p, 1080, 1920, st.resolve_font(s["font_name"]), s, 1.0)
    im = Image.open(p).convert("RGBA")
    box = im.getbbox()
    mid = (box[1] + box[3]) // 2
    top = sum(a > 200 for a in im.crop((0, box[1], 1080, mid)).getchannel("A").getdata())
    bot = sum(a > 200 for a in im.crop((0, mid, 1080, box[3])).getchannel("A").getdata())
    return len(e["lines"]), top, bot


def _style(scope):
    return st.normalize({"font_name": "Figtree/Figtree-Regular.ttf", "font_size": 70, "text_case": "", "max_chars_per_line": 22,
                         "max_lines": 2, "wrap_mode": "chars", "stroke": {"width": 0},
                         "karaoke": {"enabled": True, "active_color": [255, 255, 255, 255], "scope": scope,
                                     "font_name": "Figtree/Figtree-ExtraBold.ttf"}})


def test_the_spoken_line_is_bold_the_other_regular():
    n, t1, b1 = _ink(_style("line"), 1)   # «it's» spoken → line 1 bold
    n2, t2, b2 = _ink(_style("line"), 5)  # «marketing» spoken → line 2 bold
    assert n == n2 == 2
    assert t1 > t2 * 1.25 and b2 > b1 * 1.25


def test_word_scope_is_unchanged():
    n, t, b = _ink(_style("word"), 1)
    n2, t2, b2 = _ink(_style("word"), 5)
    assert abs(t - t2) < 50 and abs(b - b2) < 50


def test_line_bold_preset_ships():
    s = st.load_style("Line Bold")
    assert s["karaoke"]["scope"] == "line" and "ExtraBold" in s["karaoke"]["font_name"]
