"""🎵 Song localization (2.1.42): plan rows, singable-translation guard, localized plan shape."""
import os, sys, json
sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
from engine import songloc as S  # noqa: E402

PLAN = {"chunks": [
    {"text": "[Intro]", "duration_ms": 6000, "positive_styles": ["upbeat pop", "female vocal"], "negative_styles": []},
    {"text": "[Verse 1]\nWalk with me tonight\nEvery step feels right", "duration_ms": 12000, "positive_styles": ["upbeat pop"]},
    {"text": "[Chorus]\nWe go go go\n{ad lib}\nNever slow", "duration_ms": 40000, "positive_styles": ["anthemic"]},
]}


def test_rows_mark_lyrics_and_times():
    r = S.rows(PLAN)
    assert [x["start_ms"] for x in r] == [0, 6000, 18000]
    assert [x["lyrics"] for x in r] == [False, True, True]
    assert r[2]["lines"] == ["We go go go", "{ad lib}", "Never slow"]


def test_plan_keeps_intro_and_conditions_sung_parts():
    r = S.rows(PLAN)
    p = S.build_plan("SONG", r, [[], ["Camina conmigo hoy", "Cada paso va"], ["Vamos ya", "{ad lib}", "Sin parar"]], "xhigh", mode="mix")
    c = p["chunks"]
    assert c[0] == {"song_id": "SONG", "range": {"start_ms": 0, "end_ms": 6000}}, "intro copied untouched"
    assert c[1]["text"].startswith("[Verse 1]\nCamina") and c[1]["duration_ms"] == 12000
    assert c[1]["conditioning_ref"]["range"] == {"start_ms": 6000, "end_ms": 18000} and c[1]["condition_strength"] == "xhigh"
    assert c[2]["conditioning_ref"]["range"]["end_ms"] - c[2]["conditioning_ref"]["range"]["start_ms"] == 30000, "≤ 30 s reference"
    assert sum((x.get("duration_ms") or (x["range"]["end_ms"] - x["range"]["start_ms"])) for x in c) == 58000, "same length"


def test_beat_mode_conditions_on_the_instrumental_and_pushes_the_language():
    r = S.rows(PLAN)
    p = S.build_plan("SONG", r, [[], ["Camina conmigo hoy", "Cada paso va"], ["Vamos ya", "{ad lib}", "Sin parar"]],
                     "high", lang="es", mode="beat", cond_song_id="INST")
    c = p["chunks"]
    assert c[0]["song_id"] == "SONG", "the intro still comes from the original"
    assert c[1]["conditioning_ref"]["song_id"] == "INST", "sung parts lean on the beat, not on the English vocal"
    assert "lyrics sung in Spanish" in c[1]["positive_styles"] and "English lyrics" in c[1]["negative_styles"]


def test_fresh_mode_copies_nothing_and_conditions_nothing():
    r = S.rows(PLAN)
    c = S.build_plan("SONG", r, [[], ["a", "b"], ["c", "{ad lib}", "d"]], lang="de", mode="fresh")["chunks"]
    assert all("text" in x and "conditioning_ref" not in x for x in c), "a new song: generation chunks only"
    assert [x["duration_ms"] for x in c] == [6000, 12000, 40000], "same structure and lengths"


def test_translate_retries_until_the_shape_matches():
    r = S.rows(PLAN)
    calls = []
    def llm(p, system=None):
        calls.append(1)
        if len(calls) == 1:
            return '{"sections": [[], ["only one line"], ["a", "b", "c"]]}'      # wrong count → retry
        return 'Sure! {"sections": [[], ["Camina conmigo hoy", "Cada paso va"], ["Vamos ya", "{ad lib}", "Sin parar"]]}'
    out = S.translate(r, "es", llm)
    assert len(calls) == 2 and out[1] == ["Camina conmigo hoy", "Cada paso va"] and out[0] == []


if __name__ == "__main__":
    for k, f in list(globals().items()):
        if k.startswith("test_"):
            f(); print("ok", k)
