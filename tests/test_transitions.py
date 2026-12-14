"""2.1.46: soft scene changes (dissolve / slide) are found; a steady shot gives none."""
import os, sys, subprocess, tempfile
sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
from engine import ffmpeg_utils as F  # noqa: E402


def _mk(name, fc):
    d = tempfile.mkdtemp(); p = os.path.join(d, name)
    subprocess.run(["ffmpeg", "-v", "error", "-y"] + fc + ["-c:v", "libx264", "-preset", "ultrafast", "-pix_fmt", "yuv420p", p], check=True)
    return p


def test_dissolve_is_found_in_its_middle():
    p = _mk("d.mp4", ["-f", "lavfi", "-i", "testsrc2=s=270x480:r=30:d=4", "-f", "lavfi", "-i", "smptebars=s=270x480:r=30:d=4",
                      "-filter_complex", "[0][1]xfade=transition=dissolve:duration=0.8:offset=3[v]", "-map", "[v]"])
    assert F.detect_scene_cuts(p, 0.3) == [], "the hard-cut score misses a dissolve"
    t = F.detect_transitions(p, 0.3)
    assert len(t) == 1 and 3.1 <= t[0] <= 3.7, t


def test_steady_shot_has_no_transition():
    p = _mk("s.mp4", ["-f", "lavfi", "-i", "testsrc2=s=270x480:r=30:d=6"])
    assert F.detect_transitions(p, 0.2) == []
