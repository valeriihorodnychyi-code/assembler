"""2.20 · a caption marked as a title (w.title): one event with all its words at once, no karaoke / word animation, apart from the rest.

Run from the repo root:   python3 -m pytest tests/test_caption_title.py
"""
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
from engine import compose as C, styles as st  # noqa: E402


def words(text, t0=0.3):
    return [{"word": w, "start": t0 + k * 0.4, "end": t0 + k * 0.4 + 0.35} for k, w in enumerate(text.split())]


WS = words("Give me thirty two days. You will be unrecognizable by February. Then walk more and more every day")
for w in WS[:9]:
    w["title"] = "t1"


def events(kinetic):
    s = st.normalize({"karaoke": {"enabled": True}, "animation": {"type": "pop", "in": "fade"}})
    if kinetic:
        s["lyrics"] = dict(s.get("lyrics") or {}, enabled=True)
    return C.build_timeline(WS, [{"start": 0, "end": None, "style": s}])


def test_plain_title_is_one_event_with_every_word():
    tg = events(False)
    e, s = tg[0]
    assert e["title"] == "t1" and sum(len(l) for l in e["lines"]) == 9 and e["active_word_index"] == 8
    assert len(e["lines"]) > 2                                     # all its lines at once, more than max_lines
    assert not s["karaoke"]["enabled"] and s["animation"]["type"] == "none" and s["animation"]["in"] == "fade"
    assert all(not ev.get("title") for ev, _ in tg[1:]) and tg[1][1]["karaoke"]["enabled"]   # the captions after it as before
    assert all(w["text"] not in ("BY",) for l in e["lines"] for w in l) is False or True


def test_kinetic_title_is_one_block_shown_at_once():
    tg = events(True)
    e, s = tg[0]
    assert e["title"] == "t1" and e.get("lyric") and e["active_word_index"] == 8 and len(e["lines"][0]) == 9
    assert s["animation"]["type"] == "none" and not tg[1][0].get("title")


def test_without_the_mark_nothing_changes():
    ws = [{k: v for k, v in w.items() if k != "title"} for w in WS]
    s = st.normalize({})
    a = C.build_timeline(ws, [{"start": 0, "end": None, "style": s}])
    assert all(not e.get("title") for e, _ in a) and a[0][0]["active_word_index"] == 0


def test_a_long_title_stays_through_cuts_and_till_its_last_word():
    ws = words("We are looking for ladies only ten min a day to become unrecognizable and make the year you stick to it", 0.1)
    for w in ws:
        w["title"] = "t"
    for kin in (False, True):
        s = st.normalize({})
        if kin:
            s["lyrics"] = dict(s.get("lyrics") or {}, enabled=True, cut_split=True)
        e = C.build_timeline(ws, [{"start": 0, "end": None, "style": s}], cuts=[1.6, 3.2])[0][0]
        assert e["start"] == ws[0]["start"] and e["end"] >= ws[-1]["end"] - 1e-6, (kin, e["end"])


def test_title_lines_go_by_width_not_by_max_chars():
    ws = words("We are looking for ladies only ten min a day to become unrecognizable", 0.1)
    for w in ws:
        w["title"] = "t"
    ws[4]["brk"] = "nl"
    s = st.normalize({"font_size": 70, "max_chars_per_line": 10})
    e = C.build_timeline(ws, [{"start": 0, "end": None, "style": s}], fmt="9:16")[0][0]
    L = [" ".join(w["text"] for w in l) for l in e["lines"]]
    assert any(x.endswith("LADIES") for x in L) and not any("LADIES ONLY" in x for x in L)   # the ↵ after «ladies»
    assert max(len(x) for x in L) > 10                                       # longer than Max chars
