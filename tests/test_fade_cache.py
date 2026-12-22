"""Packshot fade cache (2.6.2): «body + packshot» is encoded once per pack; the creative looks and lasts the same.

Run from the repo root:   python3 -m pytest -q tests/test_fade_cache.py
"""
import os, re, subprocess, sys, tempfile

TMP = tempfile.mkdtemp(prefix="fadecache_")
sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
from engine import compose as C, ffmpeg_utils as ff  # noqa: E402


def _clip(name, dur, src="testsrc2", freq=440, size="540x960", fps=30):
    p = os.path.join(TMP, name)
    subprocess.run(["ffmpeg", "-v", "error", "-y", "-f", "lavfi", "-i", f"{src}=s={size}:r={fps}:d={dur}", "-f", "lavfi",
                    "-i", f"sine=f={freq}:d={dur}", "-shortest", "-pix_fmt", "yuv420p", "-c:v", "libx264", "-preset", "ultrafast",
                    "-c:a", "aac", p], check=True)
    return p


def _count(monkeypatch):
    made, f0 = [], C.append_packshot_fade
    monkeypatch.setattr(C, "append_packshot_fade", lambda *a, **k: (made.append(1), f0(*a, **k))[1])
    return made


def _gaps(p):
    """Places where a frame is not 1/30 s after the one before it."""
    o = subprocess.run(["ffprobe", "-v", "error", "-select_streams", "v", "-show_entries", "packet=pts_time", "-of", "csv=p=0", p],
                       capture_output=True, text=True).stdout
    t = sorted(float(x.strip(",")) for x in o.split() if x.strip(",") not in ("", "N/A"))
    return [(i, round(b - a, 3)) for i, (a, b) in enumerate(zip(t, t[1:])) if abs(b - a - 1 / 30) > 0.002]


def _psnr(a, b):
    e = subprocess.run(["ffmpeg", "-i", a, "-i", b, "-lavfi", "[0:v]setpts=N/30/TB[a];[1:v]setpts=N/30/TB[b];[a][b]psnr", "-f", "null", "-"], capture_output=True, text=True).stderr
    v = re.search(r"min:(\S+)", e).group(1)
    return 99.0 if v == "inf" else float(v)


def test_one_fade_for_the_pack_and_a_new_one_when_something_changes(monkeypatch):
    monkeypatch.setenv("CS_CACHE_DIR", os.path.join(TMP, "c1"))
    made = _count(monkeypatch)
    body, pack = _clip("body.mp4", 12, fps=24), _clip("pack.mp4", 2, "smptebars", 600)
    hooks = [_clip(f"h{i}.mp4", 2, "testsrc", 300 + i * 50) for i in range(3)]

    def go(name, *segs):
        out = os.path.join(TMP, name)
        C.assemble_recipe([dict(s) for s in segs], "9:16", out)
        return out
    B, P = {"clip": body}, {"clip": pack, "fade_in": 0.5}
    outs = [go(f"o{i}.mp4", {"clip": h}, B, P) for i, h in enumerate(hooks)]
    assert len(made) == 1
    assert all(abs(ff.get_video_duration(o) - 15.5) < 0.1 for o in outs)
    # a trimmed body lives in a temp file: still one fade for every row with the same trim
    go("t1.mp4", {"clip": hooks[0]}, dict(B, trim=[1, 8]), P)
    go("t2.mp4", {"clip": hooks[1]}, dict(B, trim=[1, 8]), P)
    assert len(made) == 2
    go("s.mp4", {"clip": hooks[0]}, dict(B, speed=1.5), P)
    go("f.mp4", {"clip": hooks[0]}, B, dict(P, fade_in=1.0))
    assert len(made) == 4
    # no body at all: hook + packshot
    assert abs(ff.get_video_duration(go("n.mp4", {"clip": hooks[2]}, P)) - 3.5) < 0.1


def test_the_same_frames_as_a_fade_over_the_whole_creative(monkeypatch):
    monkeypatch.setenv("CS_CACHE_DIR", os.path.join(TMP, "c2"))
    hook, body, pack = _clip("a.mp4", 2, "testsrc"), _clip("b.mp4", 12), _clip("p.mp4", 2, "smptebars", 600)
    new = os.path.join(TMP, "new.mp4")
    C.assemble_recipe([{"clip": hook}, {"clip": body}, {"clip": pack, "fade_in": 0.5}], "9:16", new)
    base, old = os.path.join(TMP, "base.mp4"), os.path.join(TMP, "old.mp4")
    C.assemble_segments([hook, body], "9:16", base)          # the way it was done before 2.6.2
    C.append_packshot_fade(base, pack, old, "9:16", fade=0.5)
    assert C._count_frames(new) == C._count_frames(old) == int(15.5 * 30)
    assert _gaps(new) == _gaps(old) == []                      # no frozen frame where the encoded tail begins
    assert _psnr(new, old) > 30, _psnr(new, old)


def test_prune_knows_the_new_files(monkeypatch):
    d = os.path.join(TMP, "c3")
    os.makedirs(d)
    monkeypatch.setenv("CS_CACHE_DIR", d)
    open(os.path.join(d, "fade_a.mp4"), "wb").write(b"0" * 10)
    os.utime(os.path.join(d, "fade_a.mp4"), (1, 1))
    C.prune_cache(30, 20)
    assert os.listdir(d) == []
