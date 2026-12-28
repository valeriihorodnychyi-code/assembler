"""2.25.2: a word effect starts when the word is said; an accent phrase on a line moves as one (Val: «indoor walking challenge»)."""
import os, sys
sys.path.insert(0, os.path.join(os.path.dirname(__file__), ".."))
from PIL import Image, ImageChops
from engine import subtitles as S, styles as st


def _style():
    s = st.normalize({"font_size": 90, "accent": {"enabled": True, "color": [255, 220, 0, 255], "motion": "shake", "motion_speed": 1.0}})
    return s


def _ev():
    ws = [{"text": "The", "start": 0.0, "end": 0.3}, {"text": "28-day", "start": 0.3, "end": 0.8},
          {"text": "INDOOR", "start": 1.0, "end": 1.3, "accent": True}, {"text": "WALKING", "start": 1.35, "end": 1.7, "accent": True},
          {"text": "CHALLENGE", "start": 1.75, "end": 2.2, "accent": True}]
    return {"start": 0.0, "end": 2.4, "lines": [ws[:2], ws[2:]], "active_word_index": 1}


def _png(tmp, fx_t, name):
    p = os.path.join(tmp, name)
    S.render_subtitle_png(_ev(), p, 1080, 1920, None, _style(), fx_t=fx_t)
    return Image.open(p).convert("RGBA")


def test_not_said_yet_is_still(tmp_path):
    still = _png(str(tmp_path), None, "a.png")
    early = _png(str(tmp_path), 0.5, "b.png")      # before «INDOOR» is said: no frozen shake offset
    late = _png(str(tmp_path), 1.12, "c.png")      # said: it shakes
    assert ImageChops.difference(still, early).getbbox() is None
    assert ImageChops.difference(still, late).getbbox() is not None


def test_the_phrase_moves_as_one(tmp_path):
    ev = _ev()
    S.render_subtitle_png(ev, str(tmp_path / "c.png"), 1080, 1920, None, _style(), fx_t=1.1)
    assert ev["lines"][1][1].get("_fx_t0") == 1.0 and ev["lines"][1][2].get("_fx_t0") == 1.0

