"""2.27.0: Apple style (words float up as they are said) and the Frame rate of plain captions; engine = preview."""
import os, re, subprocess, sys, tempfile, json
sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
from PIL import Image
from engine import compose, styles as st, subtitles as S
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
WS = [{"word": w, "start": s, "end": s + 0.3} for w, s in [("Start", 0.3), ("walking", 0.7), ("every", 1.2), ("day", 1.8)]]


def _segs(style, fps=0, ws=WS):
    d = tempfile.mkdtemp()
    tl = compose.build_timeline(ws, [{"start": 0, "end": None, "style": style}])
    sp = compose._caption_spans(tl)
    out = [compose._apple_segs(e, s, sp[i], S.render_subtitle_png, d, i, (1080, 1920), st.resolve_font(s.get("font_name")), 1.0, False, fps)
           for i, (e, s) in enumerate(tl)]
    return d, tl, out


def _ink(p):
    return sum(Image.open(p).getchannel("A").histogram()[200:])


def test_time_adds_up_and_words_come_when_said():
    style = st.normalize({"font_size": 90, "karaoke": {"enabled": True}, "animation": {"type": "apple", "speed": 0.24}})
    for fps in (0, 12):
        d, tl, out = _segs(style, fps)
        for (e, _), sg in zip(tl, out):
            assert abs(sum(x[1] for x in sg) - (e["end"] - e["start"])) < 4e-3
        t, seen = tl[0][0]["start"], {}
        for sg in out:
            for f, dd in sg:
                seen[round(t, 3)] = os.path.join(d, f)
                t += dd
        at = lambda x: _ink(seen[max(k for k in seen if k <= x)])
        assert at(0.65) < at(1.15) < at(1.75) < at(2.3)   # one more word after each one is said
        assert abs(at(2.35) - _ink(os.path.join(d, f"sub_{len(tl)-1}.png"))) < 3000
    assert len(_segs(style, 8)[2][1]) < len(_segs(style, 0)[2][1])


def test_layers_together_are_the_still_caption():
    style = st.normalize({"font_size": 90, "animation": {"type": "apple", "speed": 0.24}, "plate": {"enabled": True, "color": [200, 0, 0, 255]}})
    n = 4
    d, tl, _ = _segs(style)
    e, s = tl[0]
    f = st.resolve_font(s.get("font_name"))
    bare = dict(s, plate=dict(s["plate"], enabled=False))
    ims = []
    for q in range(n):
        S.render_subtitle_png(e, d + "/w.png", 1080, 1920, f, bare, 1.0, draw_scrim=False, word_filter=lambda i, a, _q=q: i == _q)
        ims.append(Image.open(d + "/w.png").convert("RGBA").copy())
    S.render_subtitle_png(e, d + "/b.png", 1080, 1920, f, s, 1.0, draw_scrim=False, plate_only=True)
    S.compose_apple_frame(Image.open(d + "/b.png").convert("RGBA"), ims, [(1.0, 0.0)] * n, d + "/j.png")
    S.render_subtitle_png(e, d + "/full.png", 1080, 1920, f, s, 1.0, draw_scrim=False)
    from PIL import ImageChops
    df = ImageChops.difference(Image.open(d + "/j.png").convert("RGB"), Image.open(d + "/full.png").convert("RGB")).convert("L")
    assert sum(df.histogram()[40:]) < 200


def test_late_last_word_is_faster_and_a_title_keeps_the_move():
    assert abs(S.apple_plan([0, .5], 10, 0.24)[1] - 0.24 * 2.9) < 1e-9
    assert abs(S.apple_plan([0, .5], 0.8, 0.24)[1] - 0.24) < 1e-9
    t0, d = S.apple_plan([9, 9, 9, 9], 0.8, 0.24, title=True)
    assert t0[0] == 0 and t0[-1] + d <= 0.8 * 0.6 + 1e-9
    assert compose._title_style({"animation": {"type": "apple"}})["animation"]["type"] == "apple"
    assert compose._title_style({"animation": {"type": "pop"}})["animation"]["type"] == "none"


def test_same_numbers_as_the_preview():
    js = open(os.path.join(ROOT, "web/js/01_caption_rules.js"), encoding="utf-8").read()
    span = js[js.index("function appleSpan"):js.index("// 🎬 the caption In / Out state at t")]
    at = js[js.index("  const appleAt=i=>{"):js.index("  function animAt(p){")]
    stt = [1.0, 1.2, 1.5, 1.7, 2.1]
    code = ("const _capKey=e=>'k';" + span + "const ev={start:1,end:2.4},events=[ev],s={animStrength:0.8,fontSize:90},scale=1,aFps=%d,t=%r,APL=appleSpan(events,ev,%s,0.3,%s);" + at
            + "console.log(JSON.stringify([0,1,2,3,4].map(i=>{const x=appleAt(i);return [x.a,x.dy]})))")
    for title in (False, True):
        for fps, t in ((0, 1.13), (0, 1.6), (12, 1.33), (8, 2.2)):
            r = json.loads(subprocess.check_output(["node", "-e", code % (fps, t, stt, "true" if title else "false")]))
            T = t - 1 if not fps else (int((t - 1) * fps + 1e-6) + 1) / fps
            t0, d = S.apple_plan([x - 1 for x in stt], 1.4, 0.3, title)
            for i, (a, dy) in enumerate(r):
                pa, pdy = S.apple_state(T, t0[i], d, 0.8, 90)
                assert abs(a - pa) < 1e-6 and abs(dy - pdy) < 1e-6
