"""2.36.0 · Typewriter letter by letter with a cursor; the last word before a scene cut gets time to be read.

Run from the repo root:   python3 -m pytest tests/test_typing.py
"""
import json
import os
import subprocess
import sys
import tempfile

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, ROOT)
from PIL import Image  # noqa: E402
from engine import compose as C, styles as st, subtitles as S  # noqa: E402

W = [("for", 3.67), ("women", 3.77), ("over", 4.0), ("50", 4.27)]


def words(extra=()):
    return [{"word": w, "start": a, "end": round(a + .15, 2)} for w, a in list(W) + list(extra)]


def last(ws, cut=4.367, **k):
    s = st.normalize(dict({"max_chars_per_line": 22, "max_lines": 1}, **k))
    return [e for e, _ in C.build_timeline(ws, [{"start": 0, "end": None, "style": s}], cuts=[cut]) if e["start"] < cut][-1]


def test_old_projects_end_on_the_cut():
    assert abs(last(words())["end"] - 4.367) < .01
    assert not last(words()).get("soft_out")


def test_the_last_word_is_read_over_the_cut():
    e = last(words(), cut_finish=True)
    assert abs(e["end"] - 4.97) < .02 and e["soft_out"]
    e = last(words([("Wow", 4.7)]), cut_finish=True)   # never over the next caption
    assert e["end"] <= 4.701
    e = last(words([("Later", 9.0)]), cut_finish=True)
    assert abs(e["end"] - 4.97) < .02
    assert abs(last(words(), cut=4.9, cut_finish=True)["end"] - 4.67) < .3   # it had its time: nothing changes


def test_kinetic_too():
    ly = {"lyrics": {"enabled": True, "look": "poster", "zone": [.5, .5], "cut_split": True}}
    assert last(words([("Later", 5.6)]), **ly)["end"] <= 4.368
    e = last(words([("Later", 5.6)]), cut_finish=True, **ly)
    assert abs(e["end"] - 4.97) < .02 and e["soft_out"]


def test_letters_come_one_by_one():
    n = lambda t, **k: S.typed_state([0, 1.0], [5, 4], 0, 2.0, t, .25, **k)[0]
    assert n(0.0) == [1, 0] and n(.1)[0] == 3 and n(.5) == [5, 0] and n(1.0) == [5, 1] and n(1.9) == [5, 4]
    fast = S.typed_state([0, .1], [10, 3], 0, .4, .09, .25)[0]   # said fast: still done before the next word
    assert fast[0] == 10
    assert S.typed_state([0, .01], [5, 4], 0, 3, .1, .25, title=True)[0][1] == 0   # a title: straight through
    assert S.typed_state([0], [2], 0, 3, 1.0, .25, cursor=False)[1] is False
    assert len({S.typed_state([0], [2], 0, 3, t / 10, .25)[1] for t in range(5, 25)}) == 2   # it blinks


def ink(style, t, title=False):
    ws = [dict(w, start=w["start"] - 3.6, end=w["end"] - 3.6, **({"title": "t"} if title else {})) for w in words()]
    s = st.normalize(dict({"font_size": 80, "max_chars_per_line": 22, "max_lines": 1, "animation": {"type": "typing", "speed": .25}}, **style))
    e, s2 = C.build_timeline(ws, [{"start": 0, "end": None, "style": s}])[-1]
    f = tempfile.mktemp(suffix=".png")
    fl = [w for ln in e["lines"] for w in ln]
    a = None if t is None else {"kind": "typing", "p": 1.0, "typed": S.typed_state([w["start"] for w in fl], [len(w["text"]) for w in fl], fl[0]["start"], 2, t, .25, title)[0], "cursor": False}
    S.render_subtitle_png(e, f, 1080, 1920, st.resolve_font(s2["font_name"]), s2, 1.0, anim=a)
    return Image.open(f).convert("RGBA").getchannel("A").getbbox()


def test_picture_grows_to_the_right_and_never_shifts():
    for style, ti in (({}, False), ({"plate": {"enabled": True, "per_line": True}}, False), ({}, True)):
        a, b, full = ink(style, .2, ti), ink(style, .5, ti), ink(style, None, ti)
        assert a[2] < b[2] <= full[2] and abs(a[0] - full[0]) <= 2, (a, b, full)
    k = {"lyrics": {"enabled": True, "look": "poster", "zone": [.5, .5]}}
    assert ink(k, .2)[3] <= ink(k, None)[3]


def test_js_has_the_same_numbers():
    js = open(os.path.join(ROOT, "web/js/30_typing.js"), encoding="utf-8").read()
    code = js[js.index("function typedState"):js.index("// when the caption")]
    cases = [([0, .2, .9], [3, 5, 9], 0, 1.4, .25, False), ([1, 1.05, 1.1], [4, 8, 3], 1, 3, .4, True)]
    ts = [i * .031 for i in range(110)]
    code += "const R=[];for(const c of %s)for(const t of %s){const s=typedState(c[0],c[1],c[2],c[3],t,c[4],c[5],true);R.push([s.n,s.cur])}console.log(JSON.stringify(R))" % (json.dumps(cases), json.dumps(ts))
    J = json.loads(subprocess.run(["node", "-e", code], capture_output=True, text=True, check=True).stdout)
    P = [list(S.typed_state(c[0], c[1], c[2], c[3], t, c[4], c[5], True)) for c in cases for t in ts]
    assert J == P
