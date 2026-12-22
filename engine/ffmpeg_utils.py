"""Low-level ffmpeg/ffprobe helpers and platform-aware codec selection.

The whole point of keeping renders "seconds fast" on the team's M3 MacBooks is
h264_videotoolbox (Apple hardware encoding). On non-Mac machines we transparently
fall back to libx264 so the same code still runs everywhere.
"""
import os
import platform
import subprocess
import functools
import threading
from contextlib import contextmanager

# Binary names. In a packaged .app the launcher puts the bundled ffmpeg/ffprobe
# first on PATH, so the bare names resolve to them. CS_FFMPEG / CS_FFPROBE allow
# an explicit absolute-path override if PATH can't be relied on.
FFMPEG = os.environ.get("CS_FFMPEG") or "ffmpeg"
FFPROBE = os.environ.get("CS_FFPROBE") or "ffprobe"


@functools.lru_cache(maxsize=1)
def video_encoder() -> str:
    """Return the best available H.264 encoder for this machine."""
    if platform.system() == "Darwin":
        try:
            out = subprocess.run(
                [FFMPEG, "-hide_banner", "-encoders"],
                capture_output=True, text=True, check=False,
            ).stdout
            if "h264_videotoolbox" in out:
                return "h264_videotoolbox"
        except FileNotFoundError:
            pass
    return "libx264"


def encoder_quality_args(bitrate: str) -> list:
    """Encoder-specific quality flags.

    videotoolbox uses bitrate targeting; libx264 is happier with CRF, but we keep
    a bitrate target for predictable file sizes across the team.
    """
    enc = video_encoder()
    if enc == "libx264":
        return ["-c:v", "libx264", "-preset", "veryfast", "-b:v", bitrate, "-pix_fmt", "yuv420p"]
    return ["-c:v", enc, "-b:v", bitrate, "-pix_fmt", "yuv420p"]


def get_video_size(path: str):
    cmd = [FFPROBE, "-v", "error", "-select_streams", "v:0",
           "-show_entries", "stream=width,height", "-of", "csv=s=x:p=0", path]
    w, h = subprocess.check_output(cmd).decode("utf-8").strip().split("x")
    return int(w), int(h)


def get_video_duration(path: str) -> float:
    cmd = [FFPROBE, "-v", "error", "-show_entries", "format=duration",
           "-of", "default=noprint_wrappers=1:nokey=1", path]
    return float(subprocess.check_output(cmd).decode("utf-8").strip())


def video_stream_duration(path: str) -> float:
    """Length of the PICTURE (not the container): generators often ship audio a few frames
    longer than the video, and the container duration is the longer of the two — building on
    it is what left a black / frozen frame at the end of exports."""
    try:
        out = subprocess.check_output([FFPROBE, "-v", "error", "-select_streams", "v:0", "-show_entries",
                                       "stream=duration,nb_frames,r_frame_rate", "-of", "json", path]).decode()
        import json as _j
        st = (_j.loads(out).get("streams") or [{}])[0]
        d = float(st.get("duration") or 0)
        if d > 0:
            return d
        num, den = (st.get("r_frame_rate", "30/1").split("/") + ["1"])[:2]
        n = int(st.get("nb_frames") or 0)
        if n and float(num) > 0:
            return n * float(den or 1) / float(num)
    except Exception:
        pass
    return get_video_duration(path)


FPS_OUT = 30


def frames_out(seconds: float) -> int:
    """Whole frames at the output rate — every render is N frames long, the audio N/30 s."""
    return max(1, int(round(float(seconds) * FPS_OUT)))


def has_audio_stream(path: str) -> bool:
    cmd = [FFPROBE, "-v", "error", "-select_streams", "a",
           "-show_entries", "stream=index", "-of", "csv=p=0", path]
    return bool(subprocess.check_output(cmd).decode("utf-8").strip())


# ----- cancelling a render (2.6.0) -----
# The render queue runs every job in its own thread under `cancellable(token)`. token.cancel() kills the
# ffmpeg that is running now and stops the job at its next step. Without a token nothing changes.
class Cancelled(BaseException):
    """The render was cancelled. A BaseException, so the engine's «except Exception → slow fallback»
    paths don't take a killed ffmpeg for a broken one and start encoding again."""


class CancelToken:
    def __init__(self):
        self._lock = threading.Lock()
        self._procs = set()
        self.cancelled = False

    def cancel(self):
        with self._lock:
            self.cancelled = True
            for p in self._procs:
                try:
                    p.kill()
                except OSError:
                    pass

    def _popen(self, cmd, **kw):
        with self._lock:          # under the lock: a cancel can't slip between the check and the start
            if self.cancelled:
                raise Cancelled()
            p = subprocess.Popen(cmd, **kw)
            self._procs.add(p)
            return p

    def _done(self, p):
        with self._lock:
            self._procs.discard(p)


_CANCEL = threading.local()


@contextmanager
def cancellable(token):
    prev = getattr(_CANCEL, "token", None)
    _CANCEL.token = token
    try:
        yield token
    finally:
        _CANCEL.token = prev


def check_cancelled():
    """Call it in long Python loops (drawing frames, waiting for a lock)."""
    t = getattr(_CANCEL, "token", None)
    if t is not None and t.cancelled:
        raise Cancelled()


def run(cmd: list, quiet: bool = True):
    """Run an ffmpeg command, raising with captured stderr on failure."""
    kwargs = {}
    if quiet:
        kwargs = {"stdout": subprocess.DEVNULL, "stderr": subprocess.PIPE}
    token = getattr(_CANCEL, "token", None)
    if token is None:
        proc = subprocess.run(cmd, **kwargs)
    else:
        p = token._popen(cmd, stdin=subprocess.DEVNULL, **kwargs)
        try:
            out, errb = p.communicate()
        finally:
            token._done(p)
        if token.cancelled:
            raise Cancelled()
        proc = subprocess.CompletedProcess(cmd, p.returncode, out, errb)
    if proc.returncode != 0:
        err = proc.stderr.decode("utf-8", "ignore") if proc.stderr else ""
        raise RuntimeError(f"ffmpeg failed (code {proc.returncode}):\n{err[-2000:]}")
    return proc


def collapse_bursts(cuts, close=0.5, pair=0.25):
    """2.2.19 · A whip pan / a smeared blur / a fast transition fires the scene score on frame after
    frame — 6–10 «cuts» in half a second where there is ONE change of shot. A run of 3+ cuts each
    under `close` s apart, or 2 under `pair` s, is one event: keep its LAST cut (where the new shot has
    settled). A real fast montage (shots ≥ ~0.5 s) is left alone. Returns (cuts, n_removed)."""
    cs = sorted(float(c) for c in (cuts or []))
    if not cs:
        return [], 0
    out, run = [], [cs[0]]
    for c in cs[1:]:
        if c - run[-1] < close:
            run.append(c)
        else:
            out.append(run)
            run = [c]
    out.append(run)
    keep = []
    for r in out:
        if len(r) >= 3 or (len(r) == 2 and r[1] - r[0] < pair):
            keep.append(r[-1])
        else:
            keep.extend(r)
    return keep, len(cs) - len(keep)


def detect_scene_cuts(path: str, threshold: float = 0.3) -> list:
    """Return scene-cut timestamps (seconds) via ffmpeg's scene-score filter.

    One decode-only pass (no encode) — cheap. `threshold` 0..1: lower = more
    sensitive (catches softer transitions), higher = only hard cuts.
    """
    import re
    # full resolution: a 320-px copy (1.9.87) was faster but visibly worse on AI footage —
    # soft dissolves and motion read as cuts, real cuts got missed
    cmd = [FFMPEG, "-i", path, "-filter:v",
           f"select='gt(scene,{float(threshold)})',metadata=print:file=-",
           "-an", "-f", "null", "-"]
    proc = subprocess.run(cmd, stdout=subprocess.PIPE, stderr=subprocess.PIPE)
    blob = (proc.stdout or b"").decode("utf-8", "ignore") + (proc.stderr or b"").decode("utf-8", "ignore")
    cuts = sorted({round(float(m), 3) for m in re.findall(r"pts_time:([0-9.]+)", blob)})
    return [c for c in cuts if c > 0.05]   # ignore a "cut" at the very first frame


def detect_transitions(path: str, threshold: float = 0.3, fps: int = 10, span: float = 0.5) -> list:
    """Soft scene changes — dissolves, fades, whips, zoom transitions — that the scene score above
    misses because no SINGLE frame differs much from the previous one (2.1.46).

    Small colour thumbnails at `fps`; for every moment t compare the picture `span` seconds BEFORE
    with the picture `span` seconds AFTER (colour-histogram distance). A transition = a big change
    across the window while each side on its own is steady (so a pan or a dancer moving inside one
    shot doesn't count). The cut is put in the middle of the transition. Pure Python — no numpy."""
    W, H, B = 32, 32, 4                      # thumbnail size, histogram bins per channel
    cmd = [FFMPEG, "-v", "error", "-i", path, "-vf", f"fps={fps},scale={W}:{H}:flags=area",
           "-f", "rawvideo", "-pix_fmt", "rgb24", "-"]
    proc = subprocess.run(cmd, stdout=subprocess.PIPE, stderr=subprocess.PIPE)
    raw = proc.stdout or b""
    fsz = W * H * 3
    n = len(raw) // fsz
    if n < 6:
        return []
    step = 256 // B
    hists = []
    for i in range(n):
        h = [0] * (B * B * B)
        fr = raw[i * fsz:(i + 1) * fsz]
        for j in range(0, fsz, 3):
            h[(fr[j] // step) * B * B + (fr[j + 1] // step) * B + fr[j + 2] // step] += 1
        hists.append(h)
    tot = float(W * H)

    def dist(a, b):
        return sum(abs(x - y) for x, y in zip(hists[a], hists[b])) / (2 * tot)   # 0 = same colours, 1 = nothing in common

    k = max(2, int(round(span * fps)))
    score = [0.0] * n
    for i in range(k + 1, n - k - 1):
        across = dist(i - k, i + k)
        steady = max(dist(i - k - 1, i - k + 1), dist(i + k - 1, i + k + 1))   # each side on its own
        score[i] = across - 2.0 * steady
    thr = 0.22 + 0.6 * max(0.05, min(0.6, float(threshold)))   # sensitivity slider 0.1..0.6 → 0.28..0.58
    out, last = [], -1e9
    for i in range(1, n - 1):
        if score[i] >= thr and score[i] >= score[i - 1] and score[i] >= score[i + 1]:
            t = i / float(fps)
            if t - last >= 2 * span:                   # one transition = one cut
                out.append(round(t, 3))
                last = t
    return [t for t in out if t > 0.3]


# Target dimensions per aspect ratio
DIMS = {
    "9:16": (1080, 1920),
    "1:1": (1080, 1080),
    "16:9": (1920, 1080),
}
