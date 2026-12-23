"""2.15 · vertical bodies / packshots in a wide project: a card on a blurred background, the hooks stay as they are.

Run from the repo root:   python3 -m pytest tests/test_part_card.py
"""
import os
import subprocess
import sys
import tempfile

TMP = tempfile.mkdtemp(prefix="partcard_")
os.environ["CS_CACHE_DIR"] = os.path.join(TMP, "cache")
sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
from engine import compose as C, ffmpeg_utils as ff  # noqa: E402


def clip(name, size, color):
    p = os.path.join(TMP, name)
    subprocess.run(["ffmpeg", "-v", "error", "-y", "-f", "lavfi", "-i", f"color={color}:s={size}:r=30:d=1", "-f", "lavfi", "-i",
                    "sine=f=440:d=1", "-shortest", "-pix_fmt", "yuv420p", "-c:v", "libx264", "-preset", "veryfast", "-c:a", "aac", p], check=True)
    return p


HOOK_V, BODY_V, BODY_W = clip("hook.mp4", "540x960", "red"), clip("body.mp4", "540x960", "red"), clip("wide.mp4", "960x540", "red")


def edge_red(path, t):
    """Red of a pixel near the left edge: bright = the clip fills the frame, dark = the blurred background is there."""
    raw = subprocess.run(["ffmpeg", "-v", "error", "-ss", str(t), "-i", path, "-frames:v", "1", "-vf", "crop=16:16:40:500,scale=1:1",
                          "-f", "rawvideo", "-pix_fmt", "rgb24", "-"], capture_output=True, check=True).stdout
    return raw[0]


def make(name, segs, card):
    out = os.path.join(TMP, name)
    C.assemble_recipe(segs, "16:9", out, card=card)
    assert ff.get_video_size(out) == (1920, 1080)
    return out


def segs(body=BODY_V):
    return [{"clip": HOOK_V, "part": False}, {"clip": body, "part": True}]


def test_only_the_library_parts_become_cards():
    out = make("parts.mp4", segs(), {"on": True, "only": "parts"})
    assert edge_red(out, 0.5) > 200      # the hook fills the frame, as before
    assert 60 < edge_red(out, 1.5) < 160  # the body: its own dark blurred copy at the side


def test_without_the_setting_nothing_changes():
    out = make("crop.mp4", segs(), None)
    assert edge_red(out, 0.5) > 200 and edge_red(out, 1.5) > 200


def test_the_card_of_the_project_takes_everything():
    out = make("all.mp4", segs(), {"on": True})
    assert edge_red(out, 0.5) < 160 and edge_red(out, 1.5) < 160


def test_a_wide_body_is_left_alone():
    out = make("wide_body.mp4", segs(BODY_W), {"on": True, "only": "parts"})
    assert edge_red(out, 1.5) > 200


LOOK = {"on": True, "h": 1.0, "radius": 0, "shadow": False, "bg": {"type": "color", "c1": "#00ff00"}}


def px(path, t, x, y):
    return tuple(subprocess.run(["ffmpeg", "-v", "error", "-ss", str(t), "-i", path, "-frames:v", "1", "-vf", f"crop=8:8:{x}:{y},scale=1:1",
                                 "-f", "rawvideo", "-pix_fmt", "rgb24", "-"], capture_output=True, check=True).stdout[:3])


def test_the_parts_have_their_own_look():
    """2.16: the hook keeps the card of Edit (a gap above it), the body stands at full height on its own background."""
    out = make("look.mp4", segs(), {"on": True, "bg": {"type": "color", "c1": "#0000ff"}, "radius": 28, "h": 0.8, "parts": LOOK})
    assert px(out, 0.5, 956, 4)[2] > 180      # above the hook's card: its blue background
    assert px(out, 1.5, 956, 4)[0] > 200      # the body reaches the top
    assert px(out, 1.5, 40, 500)[1] > 180     # and has its own green sides


def test_the_parts_can_be_cut_while_the_hook_is_a_card():
    out = make("cut.mp4", segs(), {"on": True, "parts": {"on": False}})
    assert edge_red(out, 0.5) < 160 and edge_red(out, 1.5) > 200


def test_a_part_can_go_past_the_frame():
    out = make("zoom.mp4", segs(), {"on": True, "only": "parts", "parts": dict(LOOK, h=1.3)})
    assert C.card_geometry("16:9", 540, 960, {"h": 1.3}) == (565, -162, 790, 1404)
    assert px(out, 1.5, 575, 4)[0] > 200 and px(out, 1.5, 540, 4)[1] > 180
