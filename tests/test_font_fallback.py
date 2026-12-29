"""2.22.14 · Cyrillic captions in a font without Cyrillic (Poppins, Bebas, Figtree…) rendered as ☒ boxes (Val's 16:9 clip).
A font that lacks a letter of the text is swapped for the nearest one that has it — captions, accents, Kinetic, titles.

Run from the repo root:   python3 -m pytest tests/test_font_fallback.py
"""
import os
import sys
import tempfile

sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
from PIL import Image  # noqa: E402
from engine import compose as C, styles as st, subtitles as S  # noqa: E402

UA = "О, диви, як мама гарно знімає".split()


def _ws(words):
    return [{"word": w, "start": i * 0.3, "end": i * 0.3 + 0.28} for i, w in enumerate(words)]


def test_cover_and_choice():
    assert not st.font_covers("Poppins-Bold.ttf", "Привіт")
    assert st.font_covers("Poppins-Bold.ttf", "Hello 2027!")
    assert st.font_for_text("Poppins-Bold.ttf", "Привіт") == "Montserrat/Montserrat-SemiBold.ttf"
    assert st.font_for_text("Poppins-Bold.ttf", "Hello") == "Poppins-Bold.ttf"
    assert st.font_for_text("BebasNeue-Regular.ttf", "Їжак") == "Oswald-Bold.ttf"
    # 2.30.2: Line Bold in Poppins — the quiet and the spoken line must not end up in the same font
    assert st.font_for_text("Poppins/Poppins-Light.ttf", "Привіт") == "Montserrat/Montserrat-Regular.ttf"
    # the flat file is what presets and old projects name
    assert os.path.exists(os.path.join(st.FONTS_DIR, "Poppins-Bold.ttf"))


def test_cyrillic_caption_is_drawn_in_a_font_that_has_it():
    s = st.normalize({"font_name": "Poppins-Bold.ttf"})
    tl = C.build_timeline(_ws(UA), [{"start": 0, "end": None, "style": s}])
    e, s2 = tl[0]
    assert s2["font_name"] == "Montserrat/Montserrat-SemiBold.ttf" and e["fonts"]["base"] == s2["font_name"]
    en = C.build_timeline(_ws("Look how nicely mom films".split()), [{"start": 0, "end": None, "style": s}])
    assert en[0][1]["font_name"] == "Poppins-Bold.ttf" and "fonts" not in en[0][0]


def test_kinetic_fonts_too():
    s = st.normalize({"lyrics": {"enabled": True, "look": "poster"}})
    e, s2 = C.build_timeline(_ws(UA), [{"start": 0, "end": None, "style": s}])[-1]
    fonts = {p["font"] for p in e["lyric"]["words"]}
    assert all(st.font_covers(f, "диви знімає") for f in fonts), fonts


def test_no_boxes_in_the_render():
    """the rendered word «мама» in Poppins differs from the font's .notdef boxes: the letters are really there"""
    s = st.normalize({"font_name": "Poppins-Bold.ttf", "karaoke": {"enabled": False}})
    e, s2 = C.build_timeline(_ws(["мама"]), [{"start": 0, "end": None, "style": s}])[0]
    p1, p2 = tempfile.mktemp(suffix=".png"), tempfile.mktemp(suffix=".png")
    S.render_subtitle_png(e, p1, 1080, 1920, st.resolve_font(s2["font_name"]), s2, 1.0)
    S.render_subtitle_png(e, p2, 1080, 1920, st.resolve_font("Poppins-Bold.ttf"), dict(s2, font_name="Poppins-Bold.ttf"), 1.0)
    assert Image.open(p1).tobytes() != Image.open(p2).tobytes()
