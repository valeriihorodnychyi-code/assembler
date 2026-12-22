"""📌 A held kinetic word must not blink where the next block starts, whatever In / Out is set (2.6.4).

Run from the repo root:   python3 -m pytest -q tests/test_hold_join.py
"""
import os, subprocess, sys, tempfile

import numpy as np
import pytest

TMP = tempfile.mkdtemp(prefix="hold_")
sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
from engine import compose as C, lyrics as L, styles as st  # noqa: E402


def W(t, a, b, **k):
    return dict({"word": t, "start": a, "end": b}, **k)


WORDS = [W("Week", 0.3, 0.6, lhold=1), W("2", 0.6, 1.0), W("I", 1.4, 1.6), W("noticed", 1.6, 2.0), W("later", 2.6, 3.0)]


def _style(**anim):
    return st.normalize({"lyrics": {"enabled": True, "pause": 0.3}, "animation": dict({"type": "none", "io": 0.2}, **anim)})


def _events(style, words=WORDS, cuts=None):
    return [e for e, _ in C.build_timeline([dict(w) for w in words], [{"start": 0, "end": None, "style": style}], cuts=cuts, fmt="9:16")]


def _txt(e):
    return " ".join(w["text"] for ln in e["lines"] for w in ln)


def test_which_words_move():
    ev = _events(_style(out="fade"))
    first = next(e for e in ev if _txt(e) == "Week 2")["lyric"]["words"]
    second = next(e for e in ev if "noticed" in _txt(e))["lyric"]["words"]
    assert {L.io_group(p) for p in first} == {(True, False)}                       # comes in, stays at the join
    assert {(bool(p.get("held")), L.io_group(p)) for p in second} == {(True, (False, True)), (False, (True, True))}


def test_a_held_block_reaches_the_next_one_over_a_cut_or_a_pause():
    s = _style()
    s["lyrics"]["cut_split"] = True
    ev = [e for e in _events(s, cuts=[1.15])]
    end = max(e["end"] for e in ev if _txt(e) == "Week 2")
    assert abs(end - 1.4) < 1e-3
    free = [dict(w) for w in WORDS]
    free[0].pop("lhold")
    assert abs(max(e["end"] for e in _events(s, free, [1.15]) if _txt(e) == "Week 2") - 1.15) < 1e-3   # without 📌 as before


@pytest.mark.parametrize("anim", [dict(out="fade"), {"in": "pop", "out": "shrink"}, {"in": "rise", "out": "fade", "type": "pop"},
                                  {"in": "fade", "out": "sink", "type": "slam"}])
def test_no_blink_in_the_render(anim):
    src = os.path.join(TMP, "black.mp4")
    if not os.path.exists(src):
        subprocess.run(["ffmpeg", "-v", "error", "-y", "-f", "lavfi", "-i", "color=black:s=540x960:r=30:d=3.4", "-pix_fmt", "yuv420p", src], check=True)
    style, out = _style(**anim), os.path.join(TMP, "o.mp4")
    C.caption_clip(src, [dict(w) for w in WORDS], style, "9:16", out, tempfile.mkdtemp(dir=TMP))
    fr = np.frombuffer(subprocess.run(["ffmpeg", "-v", "error", "-i", out, "-vf", "scale=270:480", "-f", "rawvideo", "-pix_fmt", "gray", "-"],
                                      capture_output=True).stdout, np.uint8).reshape(-1, 480, 270).astype(float)
    ref = fr[33]                                                                   # 1.1 s: «Week 2» settled
    box = np.argwhere(ref > 60)
    (y0, x0), (y1, x1) = box.min(0), box.max(0) + 1
    lum = fr[:, y0:y1, x0:x1].mean((1, 2)) / ref[y0:y1, x0:x1].mean()
    assert lum[33:50].min() > 0.93, np.round(lum[33:50], 2)                        # over the join (1.4 s = frame 42) it stands still
    assert lum[76] < 0.8, np.round(lum[70:80], 2)                                  # and it does leave with the next block
