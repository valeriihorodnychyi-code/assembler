"""Punctuation modes (Off / ?! only / All) and ✦ accent words + 🎨 phrase regions."""
import os, sys, tempfile
sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
from engine import compose, styles as st, subtitles as S


def test_punct_modes():
    c = S._clean_display
    words = ["really?!", "Hello.", "wait...", "U.S.", "go,", "yes!"]
    assert [c(w, False) for w in words] == ["really?!", "Hello", "wait", "U.S.", "go", "yes!"]   # default: ? ! stay
    assert [c(w, "qe") for w in words] == [c(w, False) for w in words]
    assert [c(w, "off") for w in words] == ["really", "Hello", "wait", "U.S.", "go", "yes"]
    assert [c(w, True) for w in words] == words
    assert [c(w, "all") for w in words] == words


def _ws():
    ws = [{"word": w, "start": i * 0.4, "end": i * 0.4 + 0.35}
          for i, w in enumerate("He does military walking every day".split())]
    ws[2]["accent"] = ws[3]["accent"] = True
    return ws


def test_phrase_region_is_its_own_caption():
    base, big = st.normalize({}), st.normalize({"font_size": 120})
    t = compose.build_timeline(_ws(), [{"start": 0, "end": 0.8, "style": base},
                                       {"start": 0.8, "end": 1.6, "style": big},
                                       {"start": 1.6, "end": None, "style": base}])
    caps = {}
    for e, s in t:
        caps[" ".join(w["text"] for l in e["lines"] for w in l)] = s["font_size"]
    assert caps.get("MILITARY WALKING") == 120
    assert all(v == 80 or k == "MILITARY WALKING" for k, v in caps.items())


def test_accent_word_colour():
    style = st.normalize({"karaoke": {"enabled": False}, "accent": {"color": [0, 255, 0, 255]}})
    tagged = compose.build_timeline(_ws(), [{"start": 0, "end": None, "style": style}])
    ev = next(e for e, _ in tagged if any(w["text"] == "MILITARY" for l in e["lines"] for w in l))
    flat = [w for l in ev["lines"] for w in l]
    assert {w["text"]: w["accent"] for w in flat}["MILITARY"] is True
    assert not all(w["accent"] for w in flat), "the caption must also hold a plain word for this test"
    from PIL import Image
    p = tempfile.mktemp(suffix=".png")
    S.render_subtitle_png(ev, p, 1080, 1920, st.resolve_font(style.get("font_name")), style, 1.0)
    cols = {px[:3] for px in Image.open(p).convert("RGBA").getdata() if px[3] == 255}
    assert (0, 255, 0) in cols and (255, 255, 255) in cols


def test_accent_look_font_size_plate_italic_and_karaoke_leaves_it():
    """✦ accent = its own look inside the caption: plate under the word, own colour, bigger,
    italic; karaoke does NOT repaint it when it is the active word (designer's choice «a»)."""
    from PIL import Image
    base = {"karaoke": {"enabled": True, "active_color": [255, 0, 0, 255]}, "stroke": {"width": 0}}
    acc = {"color": [0, 0, 255, 255], "scale": 1.3, "italic": True,
           "plate": {"enabled": True, "color": [0, 255, 0, 255], "pad_x": 10, "pad_y": 6, "border_radius": 0}}
    ws = _ws()
    plain = st.normalize(base)
    looks = st.normalize(dict(base, accent=acc))
    def render(style, active_word):
        tagged = compose.build_timeline(ws, [{"start": 0, "end": None, "style": style}])
        ev = next(e for e, _ in tagged if [w["text"] for l in e["lines"] for w in l][e["active_word_index"]] == active_word)
        p = tempfile.mktemp(suffix=".png")
        S.render_subtitle_png(ev, p, 1080, 1920, st.resolve_font(style.get("font_name")), style, 1.0)
        im = Image.open(p).convert("RGBA")
        return im, {px[:3] for px in im.getdata() if px[3] == 255}
    im, cols = render(looks, "MILITARY")
    assert (0, 255, 0) in cols, "accent word plate missing"
    assert (0, 0, 255) in cols, "accent colour missing"
    assert (255, 0, 0) not in cols, "karaoke repainted the accent word"
    w_acc = im.getbbox()[2] - im.getbbox()[0]
    im2, _ = render(plain, "MILITARY")
    assert w_acc > (im2.getbbox()[2] - im2.getbbox()[0]), "130 % accent must widen the line"


def test_a_caption_with_its_own_style_holds_until_the_next_one():
    """A region's last caption used to end as if the clip ended — it vanished before the next caption."""
    ws = [{"word": w, "start": t, "end": t + 0.3} for w, t in (("This", 0.3), ("Monday", 0.66), ("we", 1.02), ("start", 2.3), ("now", 2.66))]
    b, big = st.normalize({}), st.normalize({"font_size": 120})
    one = compose.build_timeline(ws, [{"start": 0, "end": None, "style": b}])
    two = compose.build_timeline(ws, [{"start": 0, "end": 2.0, "style": big}, {"start": 2.0, "end": None, "style": b}])
    end_we = lambda t: next(e["end"] for e, _ in t if [w["text"] for l in e["lines"] for w in l][e["active_word_index"]] == "WE")
    assert abs(end_we(one) - 2.3) < 1e-6 and abs(end_we(two) - 2.3) < 1e-6
    assert not any("_nat_end" in e for e, _ in two)


def test_palette_paints_words_colour_and_stroke_only():
    """🎨 a paint changes only the colour (+ stroke) of its words — the layout stays the style's."""
    from PIL import Image
    ws = [{"word": w, "start": i * 0.4, "end": i * 0.4 + 0.35, "paint": "friend"} for i, w in enumerate("she talks about him".split())]
    ws[3]["paint"] = "hero"
    pal = [{"id": "hero", "color": [255, 255, 255, 255]}, {"id": "friend", "color": [0, 180, 255, 255], "stroke": [0, 0, 80, 255]}]
    style = st.normalize({"karaoke": {"enabled": False}, "stroke": {"width": 4, "color": [0, 0, 0, 255]}, "palette": pal})
    plain = st.normalize({"karaoke": {"enabled": False}, "stroke": {"width": 4, "color": [0, 0, 0, 255]}})
    ev = compose.build_timeline(ws, [{"start": 0, "end": None, "style": style}])[0][0]
    ev0 = compose.build_timeline(ws, [{"start": 0, "end": None, "style": plain}])[0][0]
    p, p0 = tempfile.mktemp(suffix=".png"), tempfile.mktemp(suffix=".png")
    S.render_subtitle_png(ev, p, 1080, 1920, st.resolve_font(style.get("font_name")), style, 1.0)
    S.render_subtitle_png(ev0, p0, 1080, 1920, st.resolve_font(plain.get("font_name")), plain, 1.0)
    im = Image.open(p).convert("RGBA")
    cols = {px[:3] for px in im.getdata() if px[3] == 255}
    assert (0, 180, 255) in cols and (255, 255, 255) in cols and (0, 0, 80) in cols
    assert im.getbbox() == Image.open(p0).convert("RGBA").getbbox(), "a paint must not move or resize anything"


def test_characters_switched_off_use_style_colours():
    """🎭 palette_on False → paints are ignored, the caption renders in the style colour."""
    from PIL import Image
    ws = [{"word": w, "start": i * 0.4, "end": i * 0.4 + 0.35, "paint": "friend"} for i, w in enumerate("she talks".split())]
    pal = [{"id": "friend", "color": [0, 180, 255, 255]}]
    style = st.normalize({"karaoke": {"enabled": False}, "palette": pal, "palette_on": False})
    ev = compose.build_timeline(ws, [{"start": 0, "end": None, "style": style}])[0][0]
    p = tempfile.mktemp(suffix=".png")
    S.render_subtitle_png(ev, p, 1080, 1920, st.resolve_font(style.get("font_name")), style, 1.0)
    cols = {px[:3] for px in Image.open(p).convert("RGBA").getdata() if px[3] == 255}
    assert (0, 180, 255) not in cols and (255, 255, 255) in cols


def test_second_accent_by_id_with_partial_config():
    """✦ word accent "a2" uses style["accents"] (missing keys = accent defaults); True stays Accent 1."""
    from PIL import Image
    ws = [{"word": w, "start": i * 0.4, "end": i * 0.4 + 0.35} for i, w in enumerate("one two three".split())]
    ws[0]["accent"] = True
    ws[2]["accent"] = "a2"
    style = st.normalize({"karaoke": {"enabled": False}, "stroke": {"width": 0},
                          "accent": {"color": [255, 0, 0, 255]}, "accents": [{"id": "a2", "color": [0, 255, 0, 255]}]})
    ev = compose.build_timeline(ws, [{"start": 0, "end": None, "style": style}])[-1][0]
    assert [w.get("accent") for l in ev["lines"] for w in l] == [True, False, "a2"]
    p = tempfile.mktemp(suffix=".png")
    S.render_subtitle_png(ev, p, 1080, 1920, st.resolve_font(style.get("font_name")), style, 1.0)
    cols = {px[:3] for px in Image.open(p).convert("RGBA").getdata() if px[3] == 255}
    assert (255, 0, 0) in cols and (0, 255, 0) in cols


if __name__ == "__main__":
    for n, f in list(globals().items()):
        if n.startswith("test_"):
            f(); print("✓", n)
