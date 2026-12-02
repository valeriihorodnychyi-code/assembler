"""✂ a word that starts just before a scene cut belongs to the new shot (no lone first-word caption)."""
import os, sys
sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
from engine import compose, styles as st


def W(spec):
    return [{"word": w, "start": s, "end": e} for w, s, e in spec]


def caps(events):
    out = []
    for e in events:
        t = " ".join(w["text"] for l in e["lines"] for w in l)
        if not out or out[-1][0] != t:
            out.append([t, e["start"], e["end"]])
        else:
            out[-1][2] = e["end"]
    return out


def test_first_word_just_before_a_cut_joins_the_words_after_it():
    ws = W([("That", 0.2, 0.5), ("was", 0.55, 0.8), ("great.", 0.85, 1.2), ("Week", 1.9, 2.15), ("one", 2.3, 2.6), ("done", 2.7, 3.0)])
    style = st.normalize({"text_case": ""})
    tl = compose.build_timeline(ws, [{"start": 0, "end": None, "style": style}], cuts=[2.0])
    c = caps([e for e, _ in tl])
    texts = [x[0] for x in c]
    assert not any(t.strip() == "Week" for t in texts), texts
    wk = [x for x in c if x[0].startswith("Week")][0]
    assert abs(wk[1] - 2.0) < 1e-6, "switches on the cut, not before it"
    prev = [x for x in c if "great" in x[0]][0]
    assert prev[2] <= 2.0 + 1e-6


def test_a_real_split_still_happens_far_from_the_cut():
    ws = W([("We", 0.2, 0.5), ("walk", 0.6, 0.9), ("every", 1.0, 1.3), ("day", 1.4, 1.7), ("and", 2.1, 2.3), ("smile", 2.4, 2.7)])
    style = st.normalize({"text_case": ""})
    tl = compose.build_timeline(ws, [{"start": 0, "end": None, "style": style}], cuts=[2.0])
    texts = [x[0] for x in caps([e for e, _ in tl])]
    assert any("day" in t and "and" not in t for t in texts) and any(t.startswith("and") for t in texts), texts


if __name__ == "__main__":
    n = 0
    for k, f in list(globals().items()):
        if k.startswith("test_"):
            f(); print("✓", k); n += 1
    print(f"{n}/{n} passed")
