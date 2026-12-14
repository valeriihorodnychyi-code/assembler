"""🎵 Song localization TEST (2.1.42) — the same song, other words, via ElevenLabs Music (music_v2_5).

The idea: keep the MOTIF. Upload the original song once (ElevenLabs stores it and extracts its
composition plan = the song's sections with their lyrics, lengths and styles). Then build a new plan
section by section:
  * a section without lyrics (intro, instrumental break, outro) → an AUDIO REFERENCE chunk: the
    original audio, untouched — the intro is literally the same;
  * a section with lyrics → a GENERATION chunk with the translated lines, the SAME duration and
    styles, CONDITIONED on the same slice of the original (condition_strength high / xhigh) so the
    melody, timbre and arrangement follow the original.
Every section keeps its length, so the localized song is exactly as long as the original — no
retiming of the picture.

API: POST /v1/music/upload (multipart) · POST /v1/music (composition_plan, model music_v2_5).
Docs: elevenlabs.io/docs/eleven-api/guides/how-to/music/inpainting
"""
import json
import os
import re

from .music11 import API, MusicError, _auth, _key

MODEL = "music_v2_5"
COND_MAX_MS = 30000          # a conditioning reference can be at most 30 s
MIN_CHUNK_MS = 3000

LANG_NAMES = {"es": "Spanish", "de": "German", "fr": "French", "it": "Italian", "pt": "Portuguese (Brazil)",
              "en": "English", "pl": "Polish", "uk": "Ukrainian"}


def upload(audio_path, requests, api_key=None, plan=True):
    """→ {"song_id", "plan", "words"} — the song stored for inpainting (+ its composition plan)."""
    data = {"extract_composition_plan": MODEL, "with_timestamps": "true"} if plan else {}
    with open(audio_path, "rb") as fh:
        r = requests.post(f"{API}/v1/music/upload", headers={"xi-api-key": _key(api_key)},
                          files={"file": (os.path.basename(audio_path), fh, "audio/mpeg")},
                          data=data, timeout=600)
    if r.status_code != 200:
        raise MusicError(_auth(r, "Music Generation"))
    d = r.json() or {}
    if not d.get("song_id"):
        raise MusicError("ElevenLabs stored nothing (no song_id).")
    return {"song_id": d["song_id"], "plan": d.get("composition_plan") or {}, "words": d.get("words_timestamps") or []}


def _is_tag(line):
    s = line.strip()
    return (s.startswith("[") and s.endswith("]")) or (s.startswith("{") and s.endswith("}"))


def rows(plan):
    """The plan as editable rows: [{i, start_ms, dur_ms, header, lines, styles, neg, lyrics}].
    Accepts the v2 shape ({"chunks": [...]}) and the v1 shape ({"sections": [...]}) just in case."""
    out, t = [], 0
    chunks = (plan or {}).get("chunks")
    if chunks is None and (plan or {}).get("sections"):
        chunks = [{"text": "[" + s.get("section_name", "") + "]\n" + "\n".join(s.get("lines") or []),
                   "duration_ms": s.get("duration_ms"), "positive_styles": s.get("positive_local_styles") or [],
                   "negative_styles": s.get("negative_local_styles") or []} for s in plan["sections"]]
    for i, c in enumerate(chunks or []):
        if "range" in c and "text" not in c:           # an audio reference chunk in the extracted plan
            dur = int(c["range"]["end_ms"]) - int(c["range"]["start_ms"])
            out.append({"i": i, "start_ms": t, "dur_ms": dur, "header": "[Original audio]", "lines": [],
                        "styles": [], "neg": [], "lyrics": False})
            t += dur
            continue
        dur = int(c.get("duration_ms") or 0)
        txt = str(c.get("text") or "")
        ls = [x for x in txt.split("\n")]
        header = ls[0].strip() if ls and ls[0].strip().startswith("[") else ""
        body = [x for x in (ls[1:] if header else ls) if x.strip()]
        lyr = [x for x in body if not _is_tag(x)]
        out.append({"i": i, "start_ms": t, "dur_ms": dur, "header": header, "lines": body,
                    "styles": list(c.get("positive_styles") or []), "neg": list(c.get("negative_styles") or []),
                    "lyrics": bool(lyr)})
        t += dur
    return out


SING_SYSTEM = (
    "You translate SONG LYRICS for singing, not for reading. The new words are sung to the SAME melody.\n"
    "Rules:\n"
    "1. Keep EXACTLY the same number of lines in every section, in the same order.\n"
    "2. Each line must have about the same number of syllables as the original line (±1) and natural stress "
    "on the strong beats. Prefer short, singable words.\n"
    "3. Keep the rhyme scheme where you can; meaning may be adapted, the hook phrase should stay catchy.\n"
    "4. Lines that are tags like [Chorus] or {directions} stay exactly as they are.\n"
    "5. Keep brand and product names unchanged. Do not add any new promises, numbers or claims.\n"
    "Answer ONLY with JSON: {\"sections\": [[\"line\", ...], ...]} — one list per section, same count as given.")


def translate(rows_, lang, llm):
    """→ [[lines] per row] — singable translation of every row that has lyrics (others stay [])."""
    name = LANG_NAMES.get(lang, lang)
    secs = [r["lines"] if r["lyrics"] else [] for r in rows_]
    prompt = (f"Target language: {name}.\nSections (JSON, one list of lines per section; empty = instrumental, "
              f"return it empty):\n" + json.dumps(secs, ensure_ascii=False))
    for _try in range(3):
        txt = llm(prompt, system=SING_SYSTEM)
        m = re.search(r"\{.*\}", txt or "", re.S)
        try:
            d = json.loads(m.group(0)) if m else None
        except ValueError:
            d = None
        got = (d or {}).get("sections")
        if isinstance(got, list) and len(got) == len(secs) and all(
                isinstance(g, list) and (len(g) == len(s)) for g, s in zip(got, secs)):
            return [[str(x) for x in g] for g in got]
    raise MusicError("The lyrics translation came back malformed three times — try again.")


def lang_styles(lang):
    """Push the VOCAL into the target language — without this the model happily keeps singing the
    reference's English (test 1: Verse 1 came back in broken English)."""
    name = LANG_NAMES.get(lang, lang)
    if not lang or lang == "en":
        return [], []
    return ([f"lyrics sung in {name}", f"native {name} vocal", f"clear {name} pronunciation"],
            ["English lyrics", "English vocals"])


MODES = ("beat", "fresh", "mix")


def build_plan(song_id, rows_, texts, strength="high", keep_instrumental=True, lang="", mode="beat", cond_song_id=None):
    """The localized composition plan: same sections, same lengths.
    mode «beat»  — sung sections conditioned on the INSTRUMENTAL of the original (cond_song_id): the
                   beat / arrangement / harmony follow, the vocal is new and in the target language;
    mode «fresh» — no conditioning at all: a new song with the same sections, lengths and styles
                   (fixed seed → every language sounds alike);
    mode «mix»   — conditioned on the full original mix (closest, but the old vocal leaks in).
    Instrumental sections (no lyrics) are copied from the original unless «fresh» or keep_instrumental=False."""
    mode = mode if mode in MODES else "beat"
    ls_pos, ls_neg = lang_styles(lang)
    cond_id = song_id if mode == "mix" else (cond_song_id if mode == "beat" else None)
    chunks = []
    for r, lines in zip(rows_, texts):
        a, b = int(r["start_ms"]), int(r["start_ms"]) + int(r["dur_ms"])
        if not r["lyrics"] and keep_instrumental and mode != "fresh":
            chunks.append({"song_id": song_id, "range": {"start_ms": a, "end_ms": b}})
            continue
        body = [x for x in (lines or r["lines"]) if str(x).strip()]
        text = ((r["header"] + "\n") if r["header"] else "") + "\n".join(body)
        styles = r["styles"] or ["same genre, instrumentation and vocal as the reference", "great production quality"]
        pos = [x for x in styles if "english" not in str(x).lower()] + (ls_pos if r["lyrics"] else [])
        ch = {"text": text.strip() or (r["header"] or "[Section]"), "duration_ms": max(MIN_CHUNK_MS, b - a),
              "positive_styles": pos[:50], "negative_styles": ((r["neg"] or []) + (ls_neg if r["lyrics"] else []))[:50],
              "context_adherence": "high"}
        if cond_id:
            ch["conditioning_ref"] = {"song_id": cond_id, "range": {"start_ms": a, "end_ms": min(b, a + COND_MAX_MS)}}
            ch["condition_strength"] = strength if strength in ("low", "medium", "high", "xhigh") else "high"
        chunks.append(ch)
    return {"chunks": chunks}


def compose(plan, requests, api_key=None, seed=None):
    """→ mp3 bytes of the localized song."""
    body = {"composition_plan": plan, "model_id": MODEL}
    if seed is not None:
        body["seed"] = int(seed)
    r = requests.post(f"{API}/v1/music", headers={"xi-api-key": _key(api_key), "Content-Type": "application/json"},
                      json=body, params={"output_format": "mp3_48000_192"}, timeout=900)
    if r.status_code != 200:
        raise MusicError(_auth(r, "Music Generation"))
    if not r.content or len(r.content) < 1000:
        raise MusicError("ElevenLabs returned no audio.")
    return r.content
