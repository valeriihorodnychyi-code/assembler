"""🎵 Same song in several clips (2.2.23).

A pack often has 5 hooks over ONE song (each clip a different stretch of it, or the same stretch).
Instead of singing every clip × every language, the longest clip is the «master»: its song is
localized once per language and every other clip gets the matching stretch of that new song.

`match(master, others)` finds, for each other clip, where its audio sits inside the master's audio
(normalized cross-correlation of a 2 kHz mono decode) and how sure that is. Only local ffmpeg +
numpy; without numpy every clip simply counts as «own song» (the old per-clip path).
"""
import subprocess

RATE = 2000          # Hz — enough for a song's envelope / melody, small enough to be instant
MIN_SCORE = 0.6      # correlation above this = the same recording
MIN_COVER = 0.8      # at least 80 % of the clip must lie inside the master


def _pcm(path, rate=RATE):
    import numpy as np
    r = subprocess.run(["ffmpeg", "-nostdin", "-v", "error", "-i", path, "-vn", "-ac", "1", "-ar", str(rate),
                        "-f", "f32le", "-"], capture_output=True, timeout=180)
    a = np.frombuffer(r.stdout, dtype=np.float32).astype(np.float64)
    return a - a.mean() if a.size else a


def offset_of(a, b):
    """Where b (a clip) sits inside a (the master): (lag in samples, score, cover).
    lag < 0 = the clip starts before the master does."""
    import numpy as np
    na, nb = a.size, b.size
    if na < RATE // 2 or nb < RATE // 2:
        return 0, 0.0, 0.0
    n = 1 << int(np.ceil(np.log2(na + nb)))
    c = np.fft.irfft(np.fft.rfft(a, n) * np.conj(np.fft.rfft(b, n)), n)
    lags = np.arange(-(nb - 1), na)
    corr = np.concatenate([c[n - (nb - 1):], c[:na]])
    # exact normalization over the overlapping window of every lag
    ca = np.concatenate([[0.0], np.cumsum(a * a)])
    cb = np.concatenate([[0.0], np.cumsum(b * b)])
    a0 = np.clip(lags, 0, na); a1 = np.clip(lags + nb, 0, na)
    b0 = a0 - lags; b1 = a1 - lags
    ov = a1 - a0
    ea = ca[a1] - ca[a0]; eb = cb[b1] - cb[b0]
    ok = ov >= MIN_COVER * nb
    den = np.sqrt(np.maximum(ea * eb, 1e-12))
    sc = np.where(ok, corr / den, 0.0)
    k = int(np.argmax(sc))
    return int(lags[k]), float(sc[k]), float(ov[k] / nb)


def match(master_path, other_paths):
    """→ {path: {"offset": s, "score": 0..1, "cover": 0..1, "same": bool}}"""
    try:
        import numpy  # noqa: F401
    except Exception:  # noqa: BLE001
        return {p: {"offset": 0.0, "score": 0.0, "cover": 0.0, "same": False, "why": "numpy missing"} for p in other_paths}
    a = _pcm(master_path)
    out = {}
    for p in other_paths:
        try:
            b = _pcm(p)
            lag, sc, cov = offset_of(a, b)
            out[p] = {"offset": round(lag / RATE, 3), "score": round(sc, 3), "cover": round(cov, 3),
                      "same": sc >= MIN_SCORE and cov >= MIN_COVER}
        except Exception as e:  # noqa: BLE001
            out[p] = {"offset": 0.0, "score": 0.0, "cover": 0.0, "same": False, "why": str(e)[:120]}
    return out
