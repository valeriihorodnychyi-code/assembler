"""🎬 caption In / Out + word Pulse: the render's frames follow the same curves as the preview."""
import os, sys, tempfile
sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
from PIL import Image
from engine import compose, styles as st, subtitles as S

WS = [{"word": w, "start": s, "end": s + 0.3} for w, s in
      [("She", 0.3), ("talks", 0.66), ("about", 1.0), ("him.", 1.4), ("Then", 3.4), ("we", 3.8), ("go.", 4.2)]]


def test_caption_spans_group_karaoke_events_and_mark_gaps():
    style = st.normalize({"karaoke": {"enabled": False}})
    tl = compose.build_timeline(WS, [{"start": 0, "end": None, "style": style}])
    spans = sorted(set(compose._caption_spans(tl)))
    assert spans == [(0.3, 2.1, True), (3.4, 4.5, True)]


def test_io_frames_keep_the_total_duration_and_fade():
    d = tempfile.mkdtemp()
    ev = {"start": 0, "end": 1, "lines": [[{"text": "HELLO", "start": 0, "end": 0.5}]], "active_word_index": 0}
    style = st.normalize({"karaoke": {"enabled": False}})
    S.render_subtitle_png(ev, d + "/a.png", 1080, 1920, st.resolve_font(style.get("font_name")), style, 1.0)
    segs = compose._caption_io([("a.png", 1.0)], 0.0, (0.0, 1.0, True), {"in": "pop", "out": "fade", "io": 0.2}, d, 0, 1.0)
    assert abs(sum(x[1] for x in segs) - 1.0) < 1e-6
    assert segs[0][0] != "a.png" and segs[-1][0] != "a.png" and any(x[0] == "a.png" for x in segs)
    first = Image.open(os.path.join(d, segs[0][0])).getchannel("A").getextrema()[1]
    assert 0 < first < 120, "the first In frame is mostly transparent"
    # no gap after the caption → the Out still plays (2.2.44), the total stays the same
    segs2 = compose._caption_io([("a.png", 1.0)], 0.0, (0.0, 1.0, False), {"in": "none", "out": "fade", "io": 0.2}, d, 0, 1.0)
    assert segs2[0][0] == "a.png" and segs2[-1][0] != "a.png" and abs(sum(x[1] for x in segs2) - 1.0) < 1e-6


def test_curves():
    assert S.caption_io_state("none", "none", 0.3, 0.3) == (1.0, 1.0, 0.0)
    a, sc, dy = S.caption_io_state("rise", "none", 0.5, 1.0)
    assert 0.8 < a < 0.95 and dy > 0
    a, sc, dy = S.caption_io_state("none", "shrink", 1.0, 0.5)
    assert a == 0.5 and abs(sc - 0.9) < 1e-9
    assert S.anim_word_state("pulse", 0.5)[1] > 1.2 and S.anim_word_state("pulse", 1.0)[1] < 1.0001


if __name__ == "__main__":
    n = 0
    for k, f in list(globals().items()):
        if k.startswith("test_"):
            f(); print("✓", k); n += 1
    print(f"{n}/{n} passed")


def test_word_strength_softens_kick_pop_rise():
    """2.22.13 · Style → Animation → Word strength: 1 = as before, smaller = a lighter move (Val: Kick is too strong)."""
    from engine.subtitles import anim_word_state as A
    assert A("pulse", 0.5) == A("pulse", 0.5, strength=1.0)
    full, soft = A("pulse", 0.5)[1] - 1, A("pulse", 0.5, strength=0.3)[1] - 1
    assert abs(soft - 0.3 * full) < 1e-6
    assert abs((1 - A("pop", 0.2, strength=0.3)[1]) - 0.3 * (1 - A("pop", 0.2)[1])) < 1e-6
    assert abs(A("rise", 0.2, strength=0.5)[2] - 0.5 * A("rise", 0.2)[2]) < 1e-6
