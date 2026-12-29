"""2.27.0: Apple style (words float up one after another) and the Frame rate of plain captions; engine = preview."""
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


def test_time_adds_up_and_ends_settled():
    style = st.normalize({"font_size": 90, "karaoke": {"enabled": True}, "plate": {"enabled": True, "color": [0, 0, 0, 255]}, "animation": {"type": "apple", "speed": 0.24}})
    for fps in (0, 12):
        d, tl, out = _segs(style, fps)
        for (e, _), sg in zip(tl, out):
            assert abs(sum(x[1] for x in sg) - (e["end"] - e["start"])) < 2e-3
        assert out[-1][-1][0] == f"sub_{len(tl)-1}.png"
        first, last = (Image.open(os.path.join(d, x)).getchannel("A") for x in (out[0][0][0], f"sub_{len(tl)-1}.png"))
        assert sum(first.histogram()[200:]) < sum(last.histogram()[200:]) * 0.5
    assert len(_segs(style, 8)[2][0]) < len(_segs(style, 0)[2][0])


def test_last_apple_frame_is_the_still_caption():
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
    S.render_subtitle_png(e, d + "/b.png", 1080, 1920, f, s, 1.0, draw_scrim=False, plate_only=True, word_filter=lambda i, a: False)
    S.compose_apple_frame(Image.open(d + "/b.png").convert("RGBA"), ims, [(1.0, 0.0)] * n, d + "/j.png")
    S.render_subtitle_png(e, d + "/full.png", 1080, 1920, f, s, 1.0, draw_scrim=False)
    from PIL import ImageChops
    df = ImageChops.difference(Image.open(d + "/j.png").convert("RGB"), Image.open(d + "/full.png").convert("RGB")).convert("L")
    assert sum(df.histogram()[40:]) < 200


def test_short_caption_is_faster_and_title_keeps_it():
    assert abs(S.apple_fit(4, 10, 0.24)[2] - (3 * 0.075 + 0.24 * 2.9)) < 1e-9
    assert S.apple_fit(4, 0.8, 0.24)[2] <= 0.8 * 0.6 + 1e-9
    assert compose._title_style({"animation": {"type": "apple"}})["animation"]["type"] == "apple"
    assert compose._title_style({"animation": {"type": "pop"}})["animation"]["type"] == "none"


def test_same_numbers_as_the_preview():
    js = open(os.path.join(ROOT, "web/js/01_caption_rules.js"), encoding="utf-8").read()
    span = js[js.index("function appleSpan"):js.index("// 🎬 the caption In / Out state at t")]
    at = js[js.index("  const appleAt=i=>{"):js.index("  function animAt(p){")]
    code = ("const _capKey=e=>'k';" + span + "const ev={start:1,end:2.4},events=[ev],s={animStrength:0.8,fontSize:90},scale=1,aFps=%d,t=%r,APL=appleSpan(events,ev,5,0.3);" + at
            + "console.log(JSON.stringify([0,1,2,3,4].map(i=>{const x=appleAt(i);return [x.a,x.dy]})))")
    for fps, t in ((0, 1.13), (0, 1.5), (12, 1.13), (8, 1.4)):
        r = json.loads(subprocess.check_output(["node", "-e", code % (fps, t)]))
        T = t - 1 if not fps else (int((t - 1) * fps + 1e-6) + 1) / fps
        for i, (a, dy) in enumerate(r):
            pa, pdy = S.apple_state(i, 5, T, 1.4, 0.3, 0.8, 90)
            assert abs(a - pa) < 1e-6 and abs(dy - pdy) < 1e-6
