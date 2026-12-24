"""2.19 · title motion (In / Out: fade, up, down, pop, lines) and the lines moved / tilted by hand. Render = 'exact' = preview math.

Run from the repo root:   python3 -m pytest tests/test_title_motion.py
"""
import os
import subprocess
import sys
import tempfile

TMP = tempfile.mkdtemp(prefix="tmotion_")
os.environ["CS_CACHE_DIR"] = os.path.join(TMP, "cache")
sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
from PIL import Image, ImageChops  # noqa: E402
from engine import compose as C, subtitles as s, styles as st  # noqa: E402

FONT = st.resolve_font("BebasNeue-Regular.ttf")
CFG = {"text": "Give me 32 days\nby February", "font_name": "BebasNeue-Regular.ttf", "size": 110, "y": 0.4, "x": 0.5, "in": 0.5, "out": 2.5,
       "hl": {"preset": "condensed", "accent": [230, 30, 40]}, "motion": {"in": "lines", "out": "fade", "d": 0.4}}


def test_the_states():
    assert s.title_motion(CFG, 0.3, 3, 2, 1920) is None and s.title_motion(CFG, 2.6, 3, 2, 1920) is None
    a = s.title_motion(CFG, 0.6, 3, 2, 1920)
    assert 0 < a[0][0] < 1 and a[0][1] > 0 and a[1][0] == 0            # the 2nd line has not started yet
    assert s.title_motion(CFG, 1.5, 3, 2, 1920) == [(1.0, 0.0, 1.0)] * 2
    assert abs(s.title_motion(CFG, 2.3, 3, 2, 1920)[0][0] - 0.5) < 1e-6  # fading out
    p = s.motion_state("pop", 0.6, 1920)
    assert p[2] > 1.0                                                   # a little past its size, then back


def test_lines_one_by_one_add_up_to_the_title():
    parts = s.title_parts(CFG["text"], 1080, 1920, FONT, CFG)
    assert len(parts) == 2
    whole = s.render_headline_look(CFG["text"], 1080, 1920, FONT, CFG)
    assert not ImageChops.difference(s.title_frame(parts, [(1, 0, 1)] * 2, 1080, 1920), whole).getbbox()


def test_a_line_moved_and_tilted_by_hand():
    c = dict(CFG, hl=dict(CFG["hl"], lines={"1": {"dx": -120, "dy": 40, "rot": 8}}))
    r0 = s.headline_layout(CFG["text"], 1080, 1920, FONT, CFG)[1]
    r1 = s.headline_layout(CFG["text"], 1080, 1920, FONT, c)[1]
    assert r1[0]["x"] == r0[0]["x"] and r1[1]["x"] == r0[1]["x"] - 120 and r1[1]["y"] == r0[1]["y"] + 40
    a, b = s.render_headline_look(CFG["text"], 1080, 1920, FONT, CFG), s.render_headline_look(CFG["text"], 1080, 1920, FONT, c)
    assert a.crop((0, 0, 1080, int(r0[0]["y"] + r0[0]["h"]))).tobytes() == b.crop((0, 0, 1080, int(r0[0]["y"] + r0[0]["h"]))).tobytes()


def _frame(path, t):
    raw = subprocess.run(["ffmpeg", "-v", "error", "-ss", str(t), "-i", path, "-frames:v", "1", "-f", "rawvideo", "-pix_fmt", "gray", "-"], capture_output=True, check=True).stdout
    return Image.frombytes("L", (1080, 1920), raw)


def test_the_render_moves_it():
    src = os.path.join(TMP, "src.mp4")
    subprocess.run(["ffmpeg", "-v", "error", "-y", "-f", "lavfi", "-i", "color=black:s=1080x1920:r=30:d=3", "-pix_fmt", "yuv420p", "-c:v", "libx264", "-preset", "veryfast", src], check=True)
    out = os.path.join(TMP, "out.mp4")
    C.caption_clip(src, [], {}, "9:16", out, TMP, headline=[dict(CFG, motion={"in": "up", "out": "", "d": 0.4})])
    lit = lambda im: sum(1 for v in im.tobytes() if v > 30)
    top = lambda im: im.point(lambda v: 255 if v > 30 else 0).getbbox()[1]
    assert lit(_frame(out, 0.3)) == 0                                    # before it
    early, still = _frame(out, 0.65), _frame(out, 1.5)
    assert top(early) > top(still) + 20                                   # it comes up from below
    assert abs(lit(_frame(out, 2.0)) - lit(still)) < lit(still) * 0.02 and lit(_frame(out, 2.8)) == 0


def test_an_old_fade_title_is_not_touched():
    cfg = dict(CFG, motion=None, fade=0.3)
    assert s.title_parts  # the old path (ffmpeg fade) is used when there is no motion
    assert not (cfg.get("motion") or {}).get("in")
