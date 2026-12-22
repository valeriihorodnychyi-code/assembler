"""Several renders at once share one cached clip (2.5.1): encoded once, never half-written, never fails.

Run from the repo root:   python3 -m pytest -q tests/test_parallel_cache.py
"""
import os, ssl, subprocess, sys, tempfile, time
from concurrent.futures import ThreadPoolExecutor

TMP = tempfile.mkdtemp(prefix="parcache_")
sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
from engine import compose as C, ffmpeg_utils as ff  # noqa: E402


def _clip(name, dur, size="540x960"):
    p = os.path.join(TMP, name)
    subprocess.run(["ffmpeg", "-v", "error", "-y", "-f", "lavfi", "-i", f"testsrc2=s={size}:r=30:d={dur}", "-f", "lavfi",
                    "-i", f"sine=f=440:d={dur}", "-shortest", "-pix_fmt", "yuv420p", "-c:v", "libx264", "-preset", "ultrafast",
                    "-c:a", "aac", p], check=True)
    return p


def test_four_creatives_share_body_and_hook(monkeypatch):
    cache = os.path.join(TMP, "cache")
    monkeypatch.setenv("CS_CACHE_DIR", cache)
    hook, body = _clip("hook.mp4", 2), _clip("body.mp4", 3)
    made = {"norm": 0, "bake": 0}
    n0, b0 = C._normalize_to, C._bake_segment

    def norm(path, *a):
        made["norm"] += path == body
        return n0(path, *a)

    def bake(*a):
        made["bake"] += bool(a[-1])
        return b0(*a)
    monkeypatch.setattr(C, "_normalize_to", norm)
    monkeypatch.setattr(C, "_bake_segment", bake)
    C.reset_concat_stats()
    segs = [{"clip": hook, "words": [{"word": "Hello", "start": 0.2, "end": 0.9}], "style": {"font_size": 80}}, {"clip": body}]
    outs = [os.path.join(TMP, f"out{i}.mp4") for i in range(4)]
    with ThreadPoolExecutor(4) as ex:
        list(ex.map(lambda o: C.assemble_recipe([dict(s) for s in segs], "9:16", o), outs))
    assert made == {"norm": 1, "bake": 1}
    assert C.CONCAT_STATS["reencode"] == 0, C.CONCAT_STATS
    assert all(abs(ff.get_video_duration(o) - 5.0) < 0.15 for o in outs)
    assert not [f for f in os.listdir(cache) if ".part" in f]


def test_failed_encode_leaves_nothing_and_can_be_retried():
    out = os.path.join(TMP, "norm_x.mp4")

    def bad(tmp):
        open(tmp, "wb").write(b"half")
        raise RuntimeError("ffmpeg died")
    try:
        C._cache_make(out, bad)
        assert False
    except RuntimeError:
        pass
    assert not [f for f in os.listdir(TMP) if f.startswith("norm_x")]
    assert C._cache_make(out, lambda tmp: open(tmp, "wb").write(b"0" * 2000)) == out


def test_prune_covers_hooks_cards_and_old_parts(monkeypatch):
    d = os.path.join(TMP, "prune")
    os.makedirs(d)
    monkeypatch.setenv("CS_CACHE_DIR", d)
    old = time.time() - 40 * 86400
    for f in ("norm_a.mp4", "hook_a.mp4", "card_a.mp4", "hook_b.1.part.mp4"):
        open(os.path.join(d, f), "wb").write(b"0" * 10)
        os.utime(os.path.join(d, f), (old, old))
    for f in ("hook_new.mp4", "norm_live.2.part.mp4"):
        open(os.path.join(d, f), "wb").write(b"0" * 10)
    C.prune_cache(30, 20)
    assert sorted(os.listdir(d)) == ["hook_new.mp4", "norm_live.2.part.mp4"]


def test_updater_always_verifies_the_certificate():
    root = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
    sys.path.insert(0, os.path.join(root, "packaging"))
    import update
    ctx = update._ssl_context()
    assert ctx.verify_mode == ssl.CERT_REQUIRED and ctx.check_hostname
    assert "unverified" not in open(update.__file__, encoding="utf-8").read()
