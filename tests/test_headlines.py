"""▤ Headline looks (engine/subtitles.headline_layout / render_headline_png)."""
import os, sys, tempfile
sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
from PIL import Image
from engine import subtitles as s, styles as st  # noqa: E402

TXT = "This workout\nremoves *cellulite*\nsmall line here"


def test_roles_words_and_lines():
    cfg = {"size": 66, "hl": {"preset": "pills"}}
    _, rows = s.headline_layout(TXT, 1080, 1920, st.resolve_font("Figtree-ExtraBold.ttf"), cfg)
    assert [r["role"] for r in rows] == ["mid", "hero", "small"]
    assert rows[1]["size"] > rows[0]["size"] > rows[2]["size"]
    assert rows[1]["words"] == [("removes", False), ("cellulite", True)]
    cfg["hl"]["roles"] = {"0": "hero"}
    assert s.headline_layout(TXT, 1080, 1920, None, cfg)[1][0]["role"] == "hero"


def test_long_line_wraps_and_renders_every_look():
    d = tempfile.mkdtemp()
    for preset in ("pills", "bars", "condensed", "disclaimer"):
        cfg = {"size": 80, "hl": {"preset": preset, "accent": [10, 200, 30]}, "y": 0.3}
        _, rows = s.headline_layout("do this every day for ten minutes and see", 1080, 1920, None, cfg)
        assert len(rows) > 1 and all(r["w"] <= 1080 * 0.9 + 1 for r in rows)
        p = os.path.join(d, preset + ".png")
        s.render_headline_png(TXT, p, 1080, 1920, st.resolve_font(None), cfg)
        assert Image.open(p).getbbox()


def test_preset_fonts_are_exact_paths():
    """The preview loads /fonts/<path>: a bare name of a font that lives in a sub-folder 404s there."""
    import os, re
    root = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
    js = open(os.path.join(root, "web", "js", "16_headlines.js"), encoding="utf-8").read()
    fonts = re.findall(r'font:"([^"]+)"', js)
    assert len(fonts) == 4
    for f in fonts:
        assert os.path.exists(os.path.join(root, "fonts", f)), f


def _px(img, x, y):
    return img.getpixel((int(x), int(y)))


def test_line_looks_colours_and_align():
    """2.17: a line has its own font / size / colour / plate / case; the look has its text and plate colour; lines align left / right."""
    txt = "Give me *32* days\nyou will be new\nby February"
    cfg = {"size": 80, "y": 0.4, "x": 0.5, "case": "uppercase", "hl": {"preset": "condensed", "accent": [230, 30, 40], "ink": [250, 220, 0],
           "lines": {"1": {"k": 0.6, "font_name": "Poppins-Bold.ttf", "case": "none"}, "2": {"plate": [230, 30, 40], "color": [255, 255, 255]}}}}
    fp = st.resolve_font("BebasNeue-Regular.ttf")
    _, rows = s.headline_layout(txt, 1080, 1920, fp, cfg)
    assert rows[1]["size"] == 48 and rows[0]["size"] == 80 and rows[1]["fp"] != rows[0]["fp"]
    assert rows[0]["words"][0][0] == "GIVE" and rows[1]["words"][0][0] == "you"          # the case of the line
    img = s.render_headline_look(txt, 1080, 1920, fp, cfg)
    r2 = rows[2]
    assert _px(img, r2["x"] - r2["size"] * 0.2, r2["y"] + r2["h"] / 2)[:3] == (230, 30, 40)   # its plate
    ink = [img.getpixel((x, int(rows[1]["y"] + rows[1]["h"] / 2)))[:3] for x in range(int(rows[1]["x"]), int(rows[1]["x"] + rows[1]["w"]))]
    assert (250, 220, 0) in ink                                                             # the look's text colour
    left = s.headline_layout(txt, 1080, 1920, fp, dict(cfg, line_align="left"))[1]
    assert len({round(r["x"]) for r in left}) == 1
    right = s.headline_layout(txt, 1080, 1920, fp, dict(cfg, line_align="right"))[1]
    assert len({round(r["x"] + r["w"]) for r in right}) == 1


def test_an_old_look_is_drawn_as_before():
    cfg = {"size": 70, "hl": {"preset": "pills", "accent": [10, 200, 30]}, "y": 0.3, "x": 0.5}
    fp = st.resolve_font("Figtree/Figtree-ExtraBold.ttf")
    a = s.render_headline_look(TXT, 1080, 1920, fp, cfg)
    b = s.render_headline_look(TXT, 1080, 1920, fp, dict(cfg, hl=dict(cfg["hl"], ink=[17, 17, 20], plate=[255, 255, 255], lines={}), line_align="center"))
    from PIL import ImageChops
    assert ImageChops.difference(a, b).getbbox() is None


def test_plain_title_lines_to_one_edge():
    """2.17: a plain title's lines go to the left / right edge of the block (its centre stays where it was)."""
    import tempfile
    from PIL import Image
    d = tempfile.mkdtemp()
    fp = st.resolve_font("Poppins-Bold.ttf")
    def box(la):
        p = os.path.join(d, la + ".png")
        s.render_headline_png("A long first line\nshort", p, 1080, 1920, fp, {"size": 80, "y": 0.5, "x": 0.5, "line_align": la})
        im = Image.open(p)
        top, low = im.crop((0, 0, 1080, 960)).getbbox(), im.crop((0, 960, 1080, 1920)).getbbox()
        return top, low
    (t, l) = box("left")
    assert abs(t[0] - l[0]) < 12 and l[2] < t[2] - 100
    (t, l) = box("right")
    assert abs(t[2] - l[2]) < 12 and l[0] > t[0] + 100
