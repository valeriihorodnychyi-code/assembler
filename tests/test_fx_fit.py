"""✦ 2.24.3: word effects of a Kinetic block finish by the block's end (Val: Ladder on the last word, then a cut)."""
import os, sys
sys.path.insert(0, os.path.join(os.path.dirname(__file__), ".."))
from engine import lyrics as L


def _lay(words):
    return {"words": [dict(w) for w in words]}


def test_whole_block_speeds_up_by_one_factor():
    lay = _lay([{"text": "indoor", "t0": 1.0, "fx": "shake", "fxo": True},
                {"text": "challenge", "t0": 1.4, "fx": "ladder", "fxo": True}])
    need = L._fit_fx(lay, 1.8)    # ladder on «challenge» needs ~1.28 s, only 0.4 s is left
    real = L.fx_pass("ladder", 9) / lay["words"][1]["fxs"]
    assert need > 1 and abs(1.4 + real - 1.8) < 1e-2, (need, real)
    assert abs(lay["words"][0]["fxs"] - lay["words"][1]["fxs"]) < 1e-9   # the same factor for every word


def test_a_block_with_room_is_left_alone():
    lay = _lay([{"text": "gym", "t0": 1.0, "fx": "ladder", "fxo": True}])
    assert L._fit_fx(lay, 5.0) == 1.0 and "fxs" not in lay["words"][0]


def test_looping_effect_alone_is_not_forced():
    lay = _lay([{"text": "gym", "t0": 1.0, "fx": "shake"}])   # loops: nothing to finish
    assert L._fit_fx(lay, 1.1) == 1.0


def test_plain_caption_last_word_gets_time_to_be_read():   # 2.24.4: Pop / Rise, the last word right before the end
    from engine import compose, styles as st
    s = st.normalize({"animation": {"type": "pop", "speed": 0.4}})
    w = [{"word": "What", "start": 0.2, "end": 0.5}, {"word": "gym?", "start": 0.9, "end": 1.1}]
    tl = compose.build_timeline(w, [{"start": 0, "end": 99, "style": s}], cuts=[1.1])
    evs = [e for e, _ in tl]
    ce = max(e["end"] for e in evs)
    fit = evs[-1]["afit"]
    assert evs[0]["afit"] == fit and fit <= (ce - 0.9) * 0.5 + 1e-6 and fit < 0.4, (fit, ce)
