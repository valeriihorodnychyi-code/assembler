"""2.27.1: every clip keeps its proportions: a 1:1 clip in 1:1 / 16:9 is not squeezed to 9:16."""
import os, subprocess, sys, tempfile
sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
from PIL import Image
from engine import compose, styles as st


def test_pillar_width():
    P = compose.pillar_width
    assert P("1:1", 1080, 1080) is None and P("16:9", 1920, 1080) is None and P("9:16", 1080, 1920) is None
    assert P("1:1", 1920, 1080) is None
    assert P("1:1", 1080, 1920) == 607 and P("16:9", 1080, 1920) == 607 and P("16:9", 1080, 1080) == 1080


def test_a_circle_stays_a_circle():
    d = tempfile.mkdtemp()
    src = os.path.join(d, "s.mp4")   # a white 400 px circle in a grey 1:1 clip
    subprocess.check_call(["ffmpeg", "-v", "error", "-f", "lavfi", "-i", "color=c=0x404040:s=1080x1080:r=30:d=1", "-f", "lavfi", "-i", "anullsrc",
                           "-vf", "geq=lum='if(lt(hypot(X-540,Y-540),200),235,60)':cb=128:cr=128", "-shortest", "-t", "1", "-pix_fmt", "yuv420p", src, "-y"])
    style = st.normalize({"font_size": 40, "margin_bottom": 100})
    for fmt, W in (("1:1", 1080), ("16:9", 1920)):
        out = os.path.join(d, "o.mp4")
        compose.caption_clip(src, [{"word": "x", "start": 0.1, "end": 0.4}], style, fmt, out, d)
        subprocess.check_call(["ffmpeg", "-v", "error", "-ss", "0.7", "-i", out, "-frames:v", "1", d + "/f.png", "-y"])
        im = Image.open(d + "/f.png").convert("L")
        assert im.size == (W, 1080)
        x0, y0, x1, y1 = im.point(lambda v: 255 if v > 180 else 0).getbbox()
        assert abs((x1 - x0) - (y1 - y0)) < 6 and abs((x1 - x0) - 400) < 8
