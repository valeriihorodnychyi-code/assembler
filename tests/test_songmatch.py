"""🎵 Same song in several clips: offset + score from the audio (engine/songmatch.py)."""
import os
import subprocess
import tempfile

import pytest

np = pytest.importorskip("numpy")
from engine import songmatch  # noqa: E402


def _wav(path, x, rate=8000):
    x = (np.clip(x, -1, 1) * 32767).astype("<i2")
    import wave
    with wave.open(path, "wb") as w:
        w.setnchannels(1); w.setsampwidth(2); w.setframerate(rate); w.writeframes(x.tobytes())


def _song(sec, seed, rate=8000):
    rng = np.random.default_rng(seed)
    t = np.arange(int(sec * rate)) / rate
    notes = rng.uniform(200, 800, int(sec * 4) + 1)
    f = notes[(t * 4).astype(int)]
    return 0.4 * np.sin(2 * np.pi * np.cumsum(f) / rate) + 0.05 * rng.standard_normal(t.size)


def test_finds_stretch_and_rejects_other_song():
    d = tempfile.mkdtemp()
    s = _song(20, 1)
    m, c, o, e = (os.path.join(d, n) for n in ("m.wav", "c.wav", "o.wav", "e.wav"))
    _wav(m, s)
    _wav(c, s[int(5.5 * 8000):int(12 * 8000)] + 0.03 * np.random.default_rng(3).standard_normal(int(6.5 * 8000)))  # + a little SFX / noise
    _wav(o, _song(7, 2))
    _wav(e, np.concatenate([np.zeros(8000), s[:int(6 * 8000)]]))   # starts 1 s BEFORE the song
    r = songmatch.match(m, [c, o, e])
    assert r[c]["same"] and abs(r[c]["offset"] - 5.5) < 0.02, r[c]
    assert not r[o]["same"], r[o]
    assert r[e]["same"] and abs(r[e]["offset"] + 1.0) < 0.02, r[e]


def test_apply_puts_the_stretch_on_the_clip():
    from server import app as A
    d = tempfile.mkdtemp()
    s = _song(12, 4)
    _wav(os.path.join(d, "song.wav"), s)
    subprocess.run(["ffmpeg", "-nostdin", "-v", "error", "-y", "-i", os.path.join(d, "song.wav"), os.path.join(d, "song_k_es_1.mp3")], check=True)
    subprocess.run(["ffmpeg", "-nostdin", "-v", "error", "-y", "-f", "lavfi", "-i", "color=c=black:s=64x112:r=30:d=4",
                    "-c:v", "libx264", "-pix_fmt", "yuv420p", os.path.join(d, "WF_1_EN_hook.mp4")], check=True)
    vid = A._song_onto_clip(d, "WF_1_EN_hook.mp4", "song_k_es_1.mp3", "es", None, 3.0)
    assert vid == "WF_1_ES_hook.mp4"
    got = songmatch.match(os.path.join(d, "song.wav"), [os.path.join(d, vid)])[os.path.join(d, vid)]
    assert got["same"] and abs(got["offset"] - 3.0) < 0.05, got
    assert A._song_onto_clip(d, "WF_1_EN_hook.mp4", "song_k_es_1.mp3", "es", None, 3.0) == "WF_1_ES_hook_v2.mp4"
