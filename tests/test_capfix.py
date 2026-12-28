"""✨ 2.24.0: Improve captions — the LLM's layout becomes the designer's breaks; a bad answer changes nothing."""
import os, re, sys
sys.path.insert(0, os.path.join(os.path.dirname(__file__), ".."))
from engine import subtitles as S, capfix


def _words(text, gaps=None):
    t, out = 0.0, []
    for i, w in enumerate(text.split()):
        out.append({"word": w, "start": t, "end": t + 0.3})
        t += 0.3 + ((gaps or {}).get(i, 0.02))
    return out


def _evs(ws):
    return S.build_events([dict(w, _i=k) for k, w in enumerate(ws)], 16, "none", max_lines=2, punctuation=True)


def _caps(ws):
    out, seen = [], None
    for e in S.build_events(ws, 16, "none", max_lines=2):
        if e["lines"] is not seen:
            seen = e["lines"]
            out.append(" / ".join(" ".join(x["text"] for x in ln) for ln in e["lines"]))
    return out


TEXT = "Today is day one of his Tai Chi walking challenge. His belly is inflamed, his knees are stiff."


def test_llm_layout_is_applied_as_breaks():
    ws = _words(TEXT)
    seen = {}

    def llm(prompt, system):
        seen["prompt"] = prompt
        return ("Today is day one || of his Tai Chi | walking challenge. || His belly is inflamed, || "
                "his knees are stiff.")
    new, st = capfix.improve(ws, _evs(ws), "en", llm)
    assert st["requests"] == 1 and st["kept"] == 0
    assert _caps(new) == ["Today is day one", "of his Tai Chi / walking challenge", "His belly is inflamed",
                          "his knees are stiff"], _caps(new)
    assert "Today" in seen["prompt"] and "||" in seen["prompt"]


def test_changed_words_are_refused():
    ws = _words(TEXT)
    new, st = capfix.improve(ws, _evs(ws), "en", lambda p, s: "Today is day 1 || of his Tai Chi walking challenge. "
                                                               "His belly is inflamed, his knees are stiff.")
    assert st["kept"] == 1 and [w.get("brk") for w in new] == [w.get("brk") for w in ws]


def test_llm_error_keeps_the_layout():
    ws = _words(TEXT)
    def boom(p, s): raise RuntimeError("down")
    new, st = capfix.improve(ws, _evs(ws), "en", boom)
    assert st["kept"] == 1 and _caps(new) == _caps(ws)


def test_pauses_are_shown_to_the_llm():
    ws = _words("Never, and I mean never, go to the gym", gaps={0: 0.6, 3: 0.46})
    got = {}
    capfix.improve(ws, _evs(ws), "en", lambda p, s: got.setdefault("p", p) and "")
    assert "[0.60]" in got["p"] and "[0.46]" in got["p"], got["p"]


def test_endpoint_with_a_stub_llm(monkeypatch):   # the server path, no credits spent
    from fastapi.testclient import TestClient
    import server.app as A
    from engine import wavespeed
    monkeypatch.setenv("WAVESPEED_API_KEY", "test")
    calls = []

    def fake(prompt, requests, system=None, **kw):
        calls.append(prompt)
        return ("Today is day one || of his Tai Chi | walking challenge. || His belly is inflamed, || "
                "his knees are stiff.")
    monkeypatch.setattr(wavespeed, "llm", fake)
    r = TestClient(A.app).post("/api/captions/improve", json={"words": _words(TEXT), "style": {"max_chars_per_line": 16}, "lang": "en"})
    d = r.json()
    assert r.status_code == 200 and d["changed"] == 1 and d["cost"] == 0.01 and len(calls) == 1, d
    assert _caps(d["words"])[0] == "Today is day one"
