"""¶ 2.23.0: captions cut by phrases (subtitles._phrase_wrap via build_events)."""
import os, sys
sys.path.insert(0, os.path.join(os.path.dirname(__file__), ".."))
from engine import subtitles as S


def _say(text, gaps=None):
    t, out = 0.0, []
    for i, w in enumerate(text.split()):
        out.append({"text": w, "start": t, "end": t + 0.3})
        t += 0.3 + ((gaps or {}).get(i, 0.02))
    return out


def _caps(text, lim=16, gaps=None, on=True):
    r = dict(S.load_rules()); r["phrase_wrap"] = dict(r.get("phrase_wrap") or {}, on=on)
    ev = S.build_events(_say(text, gaps), lim, text_case="none", max_lines=2, rules=r)
    out, seen = [], None
    for e in ev:
        if e["lines"] is seen:
            continue
        seen = e["lines"]
        out.append(" / ".join(" ".join(w["text"] for w in ln) for ln in e["lines"]))
    return out


def test_breaks_before_purpose_clause():
    c = _caps("go to the gym to fix your cortisol belly.")
    assert any(x.startswith("to fix") for x in c), c
    assert not any(x.endswith(" to") or " to /" in x for x in c), c


def test_no_word_torn_off_alone():
    for s in ("The inflammation is already dropping.", "I didn't expect it to feel this good.",
              "That's how you build something that actually sticks."):
        c = _caps(s)
        assert len(c[-1].split(" / ")[-1].split()) > 1, c   # the sentence's last word never hangs alone


def test_comma_and_breath_are_breaks():
    c = _caps("Work runs long, backs acting up, life gets in the way.")
    assert c[0].startswith("Work runs long") and "long /" in c[0] or c[0] == "Work runs long", c
    c2 = _caps("He thinks it's just age", gaps={1: 0.3})   # a breath after «thinks»
    assert c2[0].startswith("He thinks /") or c2[0] == "He thinks", c2


def test_word_number_keeps_its_unit():
    c = _caps("and you think seven min of slow walking is going to do something?")
    assert all(not x.endswith("seven") and "seven /" not in x for x in c), c


def test_sentence_never_shares_a_caption():
    c = _caps("Meet James. He's 64. Today is day one.")
    assert c[:2] == ["Meet James", "He's 64"], c


def test_designer_line_break_still_wins():
    w = _say("If your belly looks like this")
    w[2]["brk"] = "nl"
    ev = S.build_events(w, 16, text_case="none", max_lines=2)
    assert [x["text"] for x in ev[0]["lines"][0]] == ["If", "your", "belly"]


def test_off_brings_back_the_old_wrap():
    assert _caps("go to the gym to fix your cortisol belly.", on=False) != _caps("go to the gym to fix your cortisol belly.")


def test_designer_line_break_keeps_one_caption():   # 2.23.1: Val — «on Friday ↵ January 1st», Friday jumped up
    w = _say("If you start Tai Chi walking on Friday January 1st")
    w[7]["brk"] = "nl"   # after «Friday»
    ev = S.build_events(w, 16, text_case="none", max_lines=2)
    cap = next(e["lines"] for e in ev if any(x["text"] == "January" for ln in e["lines"] for x in ln))
    assert [" ".join(x["text"] for x in ln) for ln in cap][-2].endswith("Friday"), cap


def test_pauses_lead_the_cut():   # 2.23.2: Val — «Today is day / one»: a normal 0.14 s gap between words is no pause
    gaps = {2: 0.12}                                 # day → one, as said
    c = _caps("Today is day one of his Tai Chi walking challenge.", gaps=gaps)
    assert not any(x.endswith("day") for x in c), c
    c2 = _caps("and I mean never, go to the gym", gaps={2: 0.46, 3: 0.46})   # pauses around «never»
    assert c2[:2] == ["and I mean", "never"], c2


def test_phrasal_verb_stays_together():   # 2.23.4: Val — «knees give / out», «belly holds / on»
    for s_, a, b in (("when your knees give out halfway through", "give", "out"),
                     ("of why the belly holds on and slow", "holds", "on")):
        c = _caps(s_, lim=20)
        assert not any(x.split(" / ")[0].endswith(a) for x in c) and not any(f"{a} / {b}" in x for x in c), c
