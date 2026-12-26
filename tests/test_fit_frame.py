"""2.22.3 · a caption line never leaves the frame: shrink-to-fit has no 55 % floor and works for manual layouts too.
Val: ArchivoBlack 243, 1 line, «on the mountain» went off both edges.

Run from the repo root:   python3 -m pytest tests/test_fit_frame.py
"""
import os
import sys
import tempfile

sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
from PIL import Image  # noqa: E402
from engine import compose as C, styles as st, subtitles as S  # noqa: E402


def _box(words, manual=False, **kw):
    ws = [{"word": w, "start": i * 0.3, "end": i * 0.3 + 0.28} for i, w in enumerate(words.split())]
    s = st.normalize(dict({"font_name": "ArchivoBlack-Regular.ttf", "font_size": 243, "text_case": "", "wrap_mode": "chars",
                           "max_chars_per_line": 10, "max_lines": 1}, **kw))
    e = [e for e, _ in C.build_timeline(ws, [{"start": 0, "end": None, "style": s}]) if len(e["lines"][0]) >= 3][0]
    if manual:
        e = dict(e, manual=True)
    p = tempfile.mktemp(suffix=".png")
    S.render_subtitle_png(e, p, 1080, 1920, st.resolve_font(s["font_name"]), s, 1.0)
    return Image.open(p).getbbox()


def test_a_huge_caption_still_fits():
    b = _box("I live on the mountain with my dog")
    assert b[0] > 0 and b[2] < 1080


def test_a_manual_layout_fits_too():
    b = _box("I live on the mountain with my dog", manual=True)
    assert b[0] > 0 and b[2] < 1080


def test_a_caption_that_fits_keeps_its_size():
    small = _box("I live on the mountain with my dog", font_size=70)
    assert small[2] - small[0] < 1080 * 0.8
