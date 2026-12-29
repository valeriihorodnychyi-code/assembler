"""2.25.6 (Val): with typewriter / pop / rise the plate covers only the words already on screen, not empty boxes."""
import json, os, sys
sys.path.insert(0, os.path.join(os.path.dirname(__file__), ".."))
from PIL import Image
from engine import compose, subtitles as S, styles as st

TXT = [("Start", .25), ("walking", .5), ("just", .85), ("7", 1.05), ("minutes", 1.25), ("a", 1.6), ("day.", 1.72)]


def _bbox(tmp, name, typ, act):
    s = json.load(open(os.path.join(os.path.dirname(__file__), "..", "styles", name + ".json")))
    s["animation"] = dict(s.get("animation") or {}, type=typ)
    s = st.normalize(s)
    w = [{"word": a, "start": t, "end": t + .24} for a, t in TXT]
    ev = [e for e, _ in compose.build_timeline(w, [{"start": 0, "end": None, "style": s}]) if e["active_word_index"] == act][0]
    p = os.path.join(tmp, f"{name}_{typ}_{act}.png")
    S.render_subtitle_png(ev, p, 1080, 1920, None, s)
    return Image.open(p).getbbox()


def test_line_plate_grows_with_the_words(tmp_path):
    full = _bbox(str(tmp_path), "white_per-line_plate", "none", 2)
    early = _bbox(str(tmp_path), "white_per-line_plate", "type", 0)    # only «Start» is said
    assert early[2] - early[0] < (full[2] - full[0]) * 0.6 and early[3] < full[3], (early, full)


def test_no_change_without_a_reveal(tmp_path):
    a = _bbox(str(tmp_path), "bold_plate", "none", 0)
    b = _bbox(str(tmp_path), "bold_plate", "none", 4)
    assert a == b   # the plate stays the caption's size when every word is on screen
