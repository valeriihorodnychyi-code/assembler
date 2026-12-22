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
