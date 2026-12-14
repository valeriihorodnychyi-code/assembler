"""2.1.47: Dub / Voice-over — sentences, slots (VO starts after the original line), translation guard."""
import os, sys, json
sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
from engine import speechloc as S  # noqa: E402


def W(text, t=0.5, gap=0.9):
    out = []
    for sent in text.split("|"):
        for w in sent.split():
            out.append({"word": w, "start": round(t, 2), "end": round(t + 0.3, 2)}); t += 0.38
        t += gap
    return out


def test_sentences_split_on_punctuation_and_pauses():
    s = S.sentences(W("I do home workouts.|Ten minutes a day|It works!"))
    assert [x["text"] for x in s] == ["I do home workouts.", "Ten minutes a day", "It works!"]


def test_vo_lines_start_after_the_original_and_dub_on_it():
    s = S.sentences(W("One two three.|Four five six."))
    dub, vo = S.slots(s, 10, "dub"), S.slots(s, 10, "vo")
    assert dub[0][0] == s[0]["start"] and abs(vo[0][0] - (s[0]["start"] + S.VO_LAG)) < 1e-6
    assert dub[0][1] < s[1]["start"] - s[0]["start"] + 0.01, "a dub line never runs into the next sentence"


def test_translate_keeps_the_line_count():
    s = S.sentences(W("One.|Two.|Three."))
    calls = []
    def llm(p, system=None):
        calls.append(1)
        return '{"lines": ["Uno."]}' if len(calls) == 1 else '{"lines": ["Uno.", "Dos.", "Tres."]}'
    assert S.translate(s, "es", llm) == ["Uno.", "Dos.", "Tres."] and len(calls) == 2
