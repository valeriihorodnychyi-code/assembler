"""2.22.16 · Kick / Pop / Rise with a karaoke word plate (highlight_box): while the word animates the plate vanished in the
render (dark word on white snow → gone), the preview kept it. The plate of the active word now stays on the base layer.

Run from the repo root:   python3 -m pytest tests/test_kick_plate.py
"""
import os
import sys
import tempfile

sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
from PIL import Image  # noqa: E402
from engine import compose as C, styles as st, subtitles as S  # noqa: E402


def test_the_word_plate_stays_while_the_word_kicks():
    s = st.load_style("highlight_box")
    s = st.normalize(dict(s, karaoke_plate=dict(s["karaoke_plate"], enabled=True, color=[255, 255, 255, 255])))
    ws = [{"word": w, "start": i * 0.4, "end": i * 0.4 + 0.35} for i, w in enumerate("If you're watching this".split())]
    e = C.build_timeline(ws, [{"start": 0, "end": None, "style": s}])[2][0]   # «watching» is spoken
    fp = st.resolve_font(s["font_name"])
    base, word, out = (tempfile.mktemp(suffix=".png") for _ in range(3))
    S.render_subtitle_png(e, base, 1080, 1920, fp, s, 1.0, word_filter=lambda i, a: not a, active_plate=True)
    S.render_subtitle_png(e, word, 1080, 1920, fp, s, 1.0, text_only=True, word_filter=lambda i, a: a)
    S.compose_anim_frame(base, word, out, kind="pulse", prog=0.5)
    cols = [px for px in Image.open(out).convert("RGBA").getdata() if px[3] == 255]
    assert sum(1 for px in cols if px[:3] == (255, 255, 255)) > 2000, "the white word plate is gone"
    no = tempfile.mktemp(suffix=".png")
    S.render_subtitle_png(e, no, 1080, 1920, fp, s, 1.0, word_filter=lambda i, a: not a)   # without the flag: no plate (as before)
    assert Image.open(no).tobytes() != Image.open(base).tobytes()
