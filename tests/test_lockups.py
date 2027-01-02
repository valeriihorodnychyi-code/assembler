"""2.33.0 · Kinetic lockups (letter by letter entrances, one key word a block), one word on screen, the Snap entrance.

Run from the repo root:   python3 -m pytest tests/test_lockups.py
"""
import json
import os
import re
import subprocess
import sys
import tempfile

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, ROOT)
from PIL import Image  # noqa: E402
from engine import compose as C, lyrics as L, styles as st, subtitles as S  # noqa: E402

KIND = {"letter_trail": "trail", "slide_stack": "stack", "letter_blur": "blur", "mixed_lockup": "lockup", "gold_hero": "wipe", "reflection": "reflect", "difference": "blur"}


def words(t, d=.3):
    return [{"word": w, "start": round(i * d, 2), "end": round(i * d + d - .02, 2)} for i, w in enumerate(t.split())]


def style(look, anim="none", **k):
    return st.normalize({"lyrics": dict({"enabled": True, "look": look, "zone": [.5, .5]}, **k), "animation": {"type": anim, "speed": .3}})


def blocks(look, t):
    out = []
    for e, _ in C.build_timeline(words(t), [{"start": 0, "end": None, "style": style(look)}], fmt="9:16"):
        w = e["lyric"]["words"]
        k = [(x["text"].lower(), x["role"]) for x in w]
        if out and k[:len(out[-1])] == out[-1]:
            out[-1] = k
        else:
            out.append(k)
    return out


def test_fonts_are_there():
    for k in KIND:
        for f in L.LOOKS[k]["fonts"].values():
            assert os.path.exists(os.path.join(ROOT, "fonts", f)), f


def test_blocks_are_short_and_numbers_stay_with_their_unit():
    B = blocks("gold_hero", "I walk 15 minutes a day in my living room and I lost ten pounds in one month without any gym at all")
    assert all(len(b) <= 5 for b in B), B
    ends = [b[-1][0] for b in B]
    assert not set(ends) & {"a", "in", "my", "and", "i", "15", "ten", "one", "without", "any"}, ends
    assert all(any(r == "hero" for _, r in b) for b in B)
    assert [t for t, r in next(b for b in B if ("ten", "hero") in b) if r == "hero"] == ["ten", "pounds"]


def test_entrance_settles_and_starts_hidden():
    for kind in L.GLYPH_ANIMS:
        for hero in (True, False):
            n = 9
            T = L.glyph_len(kind, hero, n)
            for i in range(n):
                g = L.glyph_state(kind, hero, T, i)
                assert abs(g[0] - 1) < .02 and abs(g[1] - 1) < .02 and max(abs(v) for v in g[2:6]) < .6, (kind, hero, i, g)


def png(look, p=None):
    s = style(look, KIND[look])
    e, s2 = C.build_timeline(words("it starts with patience"), [{"start": 0, "end": None, "style": s}], fmt="9:16")[-1]
    f = tempfile.mktemp(suffix=".png")
    S.render_subtitle_png(e, f, 1080, 1920, st.resolve_font(s2["font_name"]), s2, 1.0, **({"anim": {"kind": KIND[look], "p": p}} if p is not None else {}))
    return Image.open(f).convert("RGBA")


def test_every_look_moves_and_lands_on_the_still_picture():
    ink = lambda im: sum(im.resize((270, 480)).getchannel("A").getdata())
    for k in KIND:
        still, end, mid = ink(png(k)), ink(png(k, 1.0)), ink(png(k, .15))
        assert abs(end - still) < still * .03, (k, still, end)
        assert mid < still * .97, (k, still, mid)


def test_js_has_the_same_numbers():
    js = open(os.path.join(ROOT, "web/js/02_kinetic.js"), encoding="utf-8").read()
    a = js.index("const GLYPH_ANIMS")
    code = js[a:js.index("let _glC", a)] + ";const o=[];for(const k of GLYPH_ANIMS)for(const h of [true,false]){o.push(glyphLen(k,h,7));for(const t of [0,.05,.13,.22,.4])for(const i of [0,3]){const g=glyphState(k,h,t,i);o.push(g.a,g.k,g.dx,g.dy,g.dye,g.b,g.be,g.red);}}console.log(JSON.stringify(o))"
    J = json.loads(subprocess.run(["node", "-e", code], capture_output=True, text=True, check=True).stdout)
    P = []
    for k in L.GLYPH_ANIMS:
        for h in (True, False):
            P.append(L.glyph_len(k, h, 7))
            for t in (0, .05, .13, .22, .4):
                for i in (0, 3):
                    P += [float(v) for v in L.glyph_state(k, h, t, i)[:8]]
    assert len(J) == len(P)
    for n, (x, y) in enumerate(zip(J, P)):
        assert abs(x - y) < .01, (n, x, y)


def test_js_looks_match():
    js = open(os.path.join(ROOT, "web/js/02_kinetic.js"), encoding="utf-8").read()
    for k in KIND:
        m = re.search(r"\n  %s:\{base:(\d+).*?fh:\"([^\"]+)\",fm:\"([^\"]+)\",fs:\"([^\"]+)\"" % k, js)
        L_ = L.LOOKS[k]
        assert (int(m[1]), m[2], m[3], m[4]) == (L_["base"], L_["fonts"]["hero"], L_["fonts"]["mid"], L_["fonts"]["small"]), k


def test_one_word_on_screen():
    s = st.normalize(json.load(open(os.path.join(ROOT, "styles", "Word Box.json"), encoding="utf-8")))
    t = "I walk 15 minutes a day in my living room"
    tl = C.build_timeline(words(t), [{"start": 0, "end": None, "style": s}])
    assert [[[w["text"] for w in ln] for ln in e["lines"]] for e, _ in tl] == [[[w]] for w in t.split()]


def test_snap_is_never_see_through():
    for p in (0, .2, .6, 1):
        assert S.caption_io_state("snap", "none", p, 1)[0] == 1.0
    assert abs(S.caption_io_state("snap", "none", 0, 1)[1] - .86) < 1e-6
