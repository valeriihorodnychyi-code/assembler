"""2.27.2: in 1:1 / 16:9 a centred caption may use the whole frame (a size over 110 works), the scrim spans the frame."""
import json, os, re, subprocess, sys, tempfile
sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
from PIL import Image
from engine import styles as st, subtitles as S
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))


def _shot(fmt, **kw):
    W, H = fmt
    s = st.normalize(dict({"font_name": "Poppins-Bold.ttf", "font_size": 100, "margin_bottom": 700}, **kw))
    ev = {"start": 0, "end": 1, "active_word_index": 0, "lines": [[{"text": t, "start": 0, "end": 1} for t in "and I mean never ever".split()]]}
    p = tempfile.mktemp(suffix=".png")
    S.render_subtitle_png(ev, p, W, H, st.resolve_font(s["font_name"]), s, 1.0)
    return Image.open(p)


def test_size_keeps_growing():
    for fmt in ((1080, 1080), (1920, 1080)):
        w = [b[2] - b[0] for b in (_shot(fmt, font_size=z).getbbox() for z in (80, 110, 140))]
        assert w[1] > w[0] * 1.3 and w[2] > w[1] * 1.2 and w[2] <= fmt[0]
    b = _shot((1080, 1080), font_size=140).getbbox()
    assert abs((b[0] + b[2]) / 2 - 540) < 6


def test_scrim_spans_the_frame():
    for col, x in (("center", .5), ("left", .17)):
        im = _shot((1920, 1080), cap_col=col, cap_x=x, scrim={"enabled": True, "color": [0, 0, 0, 150]}).getchannel("A")
        y = int(1080 - 700 * 1080 / 1920)
        assert im.getpixel((3, y)) > 120 and im.getpixel((1916, y)) > 120


def test_column_is_the_same_in_the_preview():
    js = open(os.path.join(ROOT, "web/js/01_caption_rules.js"), encoding="utf-8").read()
    fn = js[js.index("const CAP_COL_X="):js.index("let _scrimWide=null")]
    for W, H in ((1080, 1080), (1920, 1080)):
        for col, x in (("center", 50), ("center", 40), ("center", 90), ("left", 17), ("right", 83)):
            r = json.loads(subprocess.check_output(["node", "-e", "const cardApplies=()=>false;" + fn + "console.log(JSON.stringify(capColumn(%d,%d,{capCol:%r,capX:%d})))" % (W, H, col, x)]))
            assert (r["x0"], r["cw"]) == S.caption_column(W, H, {"cap_col": col, "cap_x": x / 100})
