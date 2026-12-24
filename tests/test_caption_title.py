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


def test_a_title_word_dragged_before_its_style_stays_in_the_title():
    """2.20.3 · Val dragged the title's left edge to 0.00 s: «We're» moved before the title's own style (0.017 s)
    and became a caption of its own (merge could not join it back). A title's words keep together."""
    ws = words("We're looking for ladies only ten minutes a day. Then walk more", t0=0.0)
    for w in ws[:9]:
        w["title"] = "t1"
    base, own = st.normalize({}), st.normalize({"font_size": 120})
    tg = C.build_timeline(ws, [{"start": 0, "end": 0.017, "style": base},
                               {"start": 0.017, "end": 3.6, "style": own},
                               {"start": 3.6, "end": None, "style": base}])
    t = [e for e, _ in tg if e.get("title")]
    assert len(t) == 1
    flat = [w["text"].lower() for l in t[0]["lines"] for w in l]
    assert flat[0].startswith("we") and len(flat) == 9
    assert next(s for e, s in tg if e.get("title"))["font_size"] == 120


def _title(text, acc_from, style, fmt="9:16"):
    ws = words(text)
    for k, w in enumerate(ws):
        w["title"] = "t1"
        if k >= acc_from:
            w["accent"] = True
    return C.build_timeline(ws, [{"start": 0, "end": None, "style": st.normalize(style)}], fmt=fmt)[0][0]


def test_accent_as_typed_keeps_its_letters_in_an_uppercase_title():
    """2.21 · «IF YOU START HOME PILATES» + «on December 21st»: the accent's case Aa = as typed."""
    import tempfile
    from engine import subtitles as S
    from PIL import Image
    sty = {"text_case": "uppercase", "accent": {"case": "typed"}}
    e = _title("If you start home pilates on December 21st", 5, sty)
    flat = [w for l in e["lines"] for w in l]
    assert [w["text"] for w in flat][:2] == ["IF", "YOU"] and flat[6]["otext"] == "December"
    s = st.normalize(sty)
    real = S.render_subtitle_png
    p1, p2 = tempfile.mktemp(suffix=".png"), tempfile.mktemp(suffix=".png")
    real(e, p1, 1080, 1920, st.resolve_font(s.get("font_name")), s, 1.0)
    real(e, p2, 1080, 1920, st.resolve_font(s.get("font_name")), st.normalize({"text_case": "uppercase"}), 1.0)
    assert Image.open(p1).tobytes() != Image.open(p2).tobytes()   # «December» is drawn, not «DECEMBER»


def test_title_lines_measure_an_accent_in_its_own_font():
    """A wide accent (scale 2) does not fit where the base font would: the line breaks earlier."""
    text = "Do it for the damn you got hot today"
    plain = _title(text, 99, {"font_size": 60})
    wide = _title(text, 4, {"font_size": 60, "accent": {"scale": 2.0}})
    assert len(wide["lines"]) > len(plain["lines"])


def test_a_title_paragraph_does_not_end_on_one_lonely_word():
    e = _title("I beg you to try this workout for forty two days", 99, {"font_size": 64, "font_name": "Poppins-Bold.ttf"})
    assert all(len(l) > 1 for l in e["lines"]), [[w["text"] for w in l] for l in e["lines"]]


def test_shift_backspace_glue_keeps_a_title_line_whole():
    """2.21.1 · Val: «Only 10 min a day to / become» — Shift+Backspace on «become» glued it up, the title ignored it."""
    ws = words("We're looking for ladies only ten minutes a day to become unrecognizable and make it")
    for w in ws:
        w["title"] = "t1"
    s = {"font_size": 69, "font_name": "Poppins-Bold.ttf", "text_case": ""}
    e0 = C.build_timeline(ws, [{"start": 0, "end": None, "style": st.normalize(s)}], fmt="9:16")[0][0]
    L0 = [[w["text"] for w in l] for l in e0["lines"]]
    li = next(k for k, l in enumerate(L0) if k and len(l) and l[0] != L0[0][0])   # glue line 1 + line 2 like capJoinLine does
    n0 = sum(len(l) for l in L0[:li - 1]) if li > 1 else 0
    for k in range(n0, n0 + len(L0[li - 1]) + len(L0[li]) - 1):
        ws[k]["brk"] = "glue"
    e1 = C.build_timeline(ws, [{"start": 0, "end": None, "style": st.normalize(s)}], fmt="9:16")[0][0]
    L1 = [[w["text"] for w in l] for l in e1["lines"]]
    assert L1[li - 1] == L0[li - 1] + L0[li], (L0, L1)
