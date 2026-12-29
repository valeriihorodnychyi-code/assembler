"""2.34.0 · Chat bubbles: whose message, typing dots, the bubble grows word by word, the last one goes up; preview = render.

Run from the repo root:   python3 -m pytest tests/test_chat.py
"""
import json
import os
import subprocess
import sys
import tempfile

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, ROOT)
from PIL import Image  # noqa: E402
from engine import chat as K, compose as C, styles as st, subtitles as S  # noqa: E402

TALK = [("Wait,", .42), ("you", .66), ("posted", .8), ("it?", 1.12), ("Before", 1.9), ("it", 2.2), ("was", 2.34), ("ready.", 2.52)]


def words(t=TALK, sp=None):
    return [dict({"word": w, "start": a, "end": round(a + .18, 2)}, **({"speaker": sp[i]} if sp else {})) for i, (w, a) in enumerate(t)]


def style(**p):
    s = json.load(open(os.path.join(ROOT, "styles", "Chat Bubble.json"), encoding="utf-8"))
    s["plate"].update(p)
    return st.normalize(s)


def line(ws, s, **k):
    return C.build_timeline(ws, [{"start": 0, "end": None, "style": s}], **k)


def sides(A):
    out = {}
    for e, _ in A:
        out[e["lines"][0][0]["text"]] = e["chat"]["me"]
    return list(out.values())


def test_turns_sides_and_voices():
    assert sides(line(words(), style())) == [False, True]
    assert sides(line(words(), style(side="right"))) == [True, True]
    assert sides(line(words(sp=["a"] * 4 + ["b"] * 4 ), style(side="left"))) == [False, False]
    more = words(sp=["a"] * 4 + ["b"] * 4) + [{"word": "Oh", "start": 3.4, "end": 3.6, "speaker": "a"}]
    assert sides(line(more, style())) == [False, True, False]   # 2.35.0: whoever speaks first is on the side where it starts
    assert sides(line(more, style(side="start-right"))) == [True, False, True]
    assert sides(line(words(), style(side="start-right"))) == [True, False]


def test_dots_need_a_pause():
    A = line(words(), style())
    a = next(e for e, _ in A if e["lines"][0][0]["text"] == "Before")
    assert abs(a["chat"]["dots"] - .4) < .01 and abs(a["start"] - 1.5) < .01
    before = [e for e, _ in A if e["lines"][0][0]["text"].startswith("Wait")][-1]
    assert before["end"] <= a["start"] + 1e-6 and a["chat"]["prev"]
    fast = [("Wait?", .3), ("Yes", .52), ("sure.", .7)]
    e = line(words(fast), style())[-1][0]
    assert e["chat"]["dots"] == 0 and e["chat"]["me"]


def test_last_message_stays_to_be_read():
    A = line(words(), style())
    assert A[-1][0]["chat"].get("leave") and A[-1][0]["end"] >= 2.52 + .18 + .39
    assert line(words(), style(), cuts=[2.8])[-1][0]["end"] <= 2.8001


def test_no_chat_in_other_styles():
    for e, _ in line(words(), st.normalize({"plate": {"enabled": True}})):
        assert "chat" not in e


def px(e, s, t=None, W=1080, H=1920):
    f = tempfile.mktemp(suffix=".png")
    S.render_subtitle_png(e, f, W, H, st.resolve_font(s["font_name"]), s, 1.0, anim={"chat_t": t} if t is not None else None)
    return Image.open(f).convert("RGBA")


def test_picture_grows_and_stays_inside():
    s = style()
    e = line(words(), s)[-1][0]
    bar = lambda im: sum(1 for x in range(0, 1080, 4) if any(im.getpixel((x, y))[:3] == (90, 84, 244) and im.getpixel((x, y))[3] == 255 for y in (1310,)))
    w1, w2 = bar(px(e, s, 2.1)), bar(px(e, s))
    assert 0 < w1 < w2
    long = [("Unbelievably", .2), ("complicated", .3), ("internationalisation", .4)]
    b = px(line([dict(w, brk="glue") for w in words(long)], s)[-1][0], s).getbbox()
    assert b[0] >= 0 and b[2] <= 1080
    assert px(e, s, None, 1920, 1080).getbbox()


def test_trim_keeps_the_same_picture():
    s = style()
    A = line(words(), s)
    e = A[-1][0]
    B = C.trim_tagged([(e, s)], 1.0, 9.0)[0][0]
    assert K.state_key(e, 2.6) == K.state_key(B, 1.6)


def test_js_has_the_same_numbers():
    js = open(os.path.join(ROOT, "web/js/29_chat.js"), encoding="utf-8").read()
    code = js[js.index("const CHAT="):js.index("function chatMeasure")]
    cases = [(1.5, [1.9, 2.2, 2.34, 2.5], [200, 260, 380, 590], .4, 3.0, True), (1.0, [1.0, 1.1, 1.15], [150, 300, 420], 0, 2.0, False)]
    ts = [None] + [1 + i * .037 for i in range(56)]
    code += ";const R=[];for(const c of %s)for(const t of %s){const s=chatState(c[0],c[1],c[2],c[3],c[4],c[5],t);R.push([s.a,s.sc,s.w,s.push,s.out,...s.words.flat(),...(s.dots?[s.dots[0],...s.dots[1]]:[])])}console.log(JSON.stringify(R))" % (json.dumps(cases), json.dumps(ts))
    J = json.loads(subprocess.run(["node", "-e", code], capture_output=True, text=True, check=True).stdout)
    P = []
    for c in cases:
        for t in ts:
            s = K.chat_state(*c, t)
            P.append([s["a"], s["sc"], s["w"], s["push"], s["out"], *[v for q in s["words"] for v in q], *([s["dots"][0], *s["dots"][1]] if s["dots"] else [])])
    for a, b in zip(J, P):
        assert len(a) == len(b) and all(abs(x - y) < 1e-6 for x, y in zip(a, b)), (a, b)
