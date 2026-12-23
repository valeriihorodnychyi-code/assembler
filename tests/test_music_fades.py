"""2.11: the music of a row is cut and faded for real, not only on the picture."""
import array
import os
import subprocess
import sys

sys.path.insert(0, os.path.join(os.path.dirname(__file__), ".."))
from engine import compose  # noqa: E402


def _run(*a):
    subprocess.run(["ffmpeg", "-y", "-v", "error", *a], check=True)


def _level(path, t):
    raw = subprocess.run(["ffmpeg", "-v", "error", "-ss", str(t), "-t", "0.2", "-i", path, "-vn", "-ac", "1", "-f", "s16le", "-"],
                         capture_output=True, check=True).stdout
    a = array.array("h", raw)
    return max(abs(x) for x in a) if a else 0


def test_fades_and_own_end(tmp_path):
    v, m, o = (str(tmp_path / n) for n in ("v.mp4", "m.wav", "o.mp4"))
    _run("-f", "lavfi", "-i", "color=black:s=64x64:d=10:r=10", "-f", "lavfi", "-i", "anullsrc=r=44100:cl=stereo",
         "-t", "10", "-c:v", "libx264", "-pix_fmt", "yuv420p", "-c:a", "aac", v)
    _run("-f", "lavfi", "-i", "sine=440:d=30", m)
    t = {"path": m, "at": 1, "in": 2, "out": 8, "volume": 1, "duck": False, "fade_in": 2, "fade_out": 2}
    compose.mix_tracks(v, [t], o)                       # sounds 1 … 7
    full = _level(o, 4)
    assert full > 500
    assert _level(o, 0.4) < full * 0.05                 # not started
    assert _level(o, 1.3) < full * 0.45                 # fading in
    assert _level(o, 6.5) < full * 0.45                 # fading out
    assert _level(o, 7.5) < full * 0.05                 # over
    # a track longer than the creative fades at the end of the creative
    compose.mix_tracks(v, [dict(t, at=0, out=1e6, **{"in": 0})], o)
    assert _level(o, 5) > full * 0.8 and _level(o, 9.6) < full * 0.4
