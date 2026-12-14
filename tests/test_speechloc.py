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


def test_long_lines_never_overlap_or_run_past_the_clip(tmp_path):
    import subprocess
    def mp3(name, d):
        p = str(tmp_path / name)
        subprocess.run(["ffmpeg", "-v", "error", "-y", "-f", "lavfi", "-i", f"sine=f=500:d={d}", p], check=True)
        return p
    pieces = [{"path": mp3("a.mp3", 3.0), "t0": 0.5, "room": 1.5, "words": [{"word": "a", "start": 0.0, "end": 2.9}]},
              {"path": mp3("b.mp3", 2.0), "t0": 2.0, "room": 1.5, "words": []},
              {"path": mp3("c.mp3", 2.0), "t0": 3.5, "room": 1.5, "words": []}]
    out = S.place_lines(pieces, str(tmp_path), clip_dur=6.0, mode="dub")
    for x, y in zip(out, out[1:]):
        assert x["t0"] + x["dur"] <= y["t0"] + 1e-3, "no overlap"
    assert out[-1]["t0"] + out[-1]["dur"] <= 6.0 + out[-1]["extend"], "the clip is held long enough for the last line"
    assert out[0]["t0"] == 0.25, "the first line may start a little early"
    assert out[0]["words"][0]["end"] < 0.25 + 2.9, "caption words follow the sped-up line"


def test_a_last_line_past_the_end_holds_the_last_frame(tmp_path):
    import subprocess
    p = str(tmp_path / "a.mp3")
    subprocess.run(["ffmpeg", "-v", "error", "-y", "-f", "lavfi", "-i", "sine=f=500:d=2.5", p], check=True)
    out = S.place_lines([{"path": p, "t0": 4.5, "room": 1.0, "words": []}], str(tmp_path), clip_dur=5.0, mode="vo")
    assert out[0]["tempo"] == 1.0 and out[0]["extend"] > 1.5, "not squeezed — the picture is held instead"
