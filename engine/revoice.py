"""Re-voice a changed word or phrase INSIDE a clip, in the clip's own voice (ElevenLabs).

The designer fixes a word in the transcript ("Tai Chai" → "Tai Chi", a new date) and this puts
the corrected words back into the AUDIO — no new generation of the video.

How, and why this way:
  1. Clone the voice from the clip's own audio (Instant Voice Clone). No voice_id has to be
     known in advance — the clip IS the reference. The clone is deleted when the job ends, so
     re-voicing never eats the account's voice slots.
  2. Synthesise only the changed words, passing the words before and after as previous_text /
     next_text: ElevenLabs then shapes the intonation to fit INTO the sentence, so the seam
     doesn't sound pasted. `say` may differ from the caption text ("Tie Chee" for "Tai Chi") —
     what is heard and what is shown are separate on purpose.
  3. Splice the result into exactly the time span the old words occupied (word timings come
     from the transcript). The clip's LENGTH never changes: a shorter phrase leaves a pause, a
     slightly longer one is sped up (up to 1.25x), anything longer is refused with the number,
     so nothing downstream — captions, trim, the board — shifts.
  4. Return the new words' timings from the TTS character alignment, so captions match the new
     audio without another transcribe.

Endpoints (checked against the docs, Oct 2026): POST /v1/voices/add · POST
/v1/text-to-speech/{voice_id}/with-timestamps · DELETE /v1/voices/{voice_id}.
Key: ELEVENLABS_API_KEY (per machine, never in the repo).
"""
import base64
import struct
import math
import json
import os
import re
import subprocess
import tempfile
import uuid

API = "https://api.elevenlabs.io"
MODEL = os.environ.get("CS_REVOICE_MODEL", "eleven_multilingual_v2")   # supports previous/next_text
MAX_TEMPO = 1.25          # a replacement longer than its slot is sped up at most this much
LEAD = 0.02               # keep this much before the first phoneme (a clean attack)
TAIL = 0.04               # and this much after the last (natural release)
FADE = 0.015              # crossfade at every seam — no clicks
MUTE_PAD = 0.015          # mute the old words slightly beyond their edges


class RevoiceError(Exception):
    pass


def _key(api_key=None):
    k = api_key or os.environ.get("ELEVENLABS_API_KEY")
    if not k:
        raise RevoiceError("No ElevenLabs key — add it in ⚙ Settings.")
    return k


def _run(cmd):
    p = subprocess.run(cmd, capture_output=True, text=True)
    if p.returncode != 0:
        raise RevoiceError("ffmpeg: " + (p.stderr or "")[-400:])
    return p


def duration(path):
    p = _run(["ffprobe", "-v", "error", "-show_entries", "format=duration",
              "-of", "default=nw=1:nk=1", path])
    try:
        return float(p.stdout.strip())
    except ValueError:
        return 0.0


def mean_volume(path, start=None, length=None):
    """Mean loudness in dB (ffmpeg volumedetect) of a window, or None for digital silence."""
    cmd = ["ffmpeg", "-hide_banner", "-nostats"]
    if start is not None:
        cmd += ["-ss", f"{max(0.0, start):.3f}"]
    if length is not None:
        cmd += ["-t", f"{max(0.05, length):.3f}"]
    cmd += ["-i", path, "-vn", "-af", "volumedetect", "-f", "null", "-"]
    p = subprocess.run(cmd, capture_output=True, text=True)
    m = re.search(r"mean_volume:\s*(-?[\d.]+|-inf)\s*dB", p.stderr or "")
    if not m or m.group(1) == "-inf":
        return None
    return float(m.group(1))


# ---------------------------------------------------------------- ElevenLabs calls

def _auth_error(r, what):
    """401/403 → a message a designer can act on. ElevenLabs keys are RESTRICTED by default: a key
    that transcribes and dubs fine can still lack the Voices / Text-to-Speech permissions that
    re-voice needs — the answer then is {"detail": {"status": "missing_permissions", ...}}."""
    try:
        d = (r.json() or {}).get("detail") or {}
    except Exception:
        d = {}
    status = d.get("status") if isinstance(d, dict) else ""
    msg = (d.get("message") if isinstance(d, dict) else str(d)) or ""
    if status == "missing_permissions" or "permission" in msg.lower():
        return (f"ElevenLabs key works, but lacks permission for {what}. Open elevenlabs.io → "
                "Developers → API Keys → this key → enable Voices: Write and Text to Speech "
                "(or create an unrestricted key). ElevenLabs response: " + msg[:160])
    if status in ("invalid_api_key", "") and r.status_code == 401:
        return ("ElevenLabs rejected the key (401" + (f", {status}" if status else "") + "). Check the key in ⚙ Settings — "
                "no spaces, the same one as in elevenlabs.io → Developers → API Keys." + (f" ({msg[:120]})" if msg else ""))
    return f"ElevenLabs refused ({r.status_code}{', ' + status if status else ''}): {msg[:200]}"

def clone_voice(sample_path, requests, api_key=None, name=None):
    """Instant voice clone from the clip's own audio → voice_id. Background-noise removal stays
    OFF by default: it degrades clean samples, and the endpoint failed with it on (status
    incident, 13 Oct 2026)."""
    with open(sample_path, "rb") as f:
        r = requests.post(f"{API}/v1/voices/add", headers={"xi-api-key": _key(api_key)},
                          data={"name": name or f"assembler-revoice-{uuid.uuid4().hex[:8]}",
                                "description": "Temporary clone for an Assembler re-voice. Deleted after use.",
                                "remove_background_noise": "false"},
                          files=[("files", (os.path.basename(sample_path), f, "audio/mpeg"))],
                          timeout=120)
    if r.status_code in (401, 403):
        raise RevoiceError(_auth_error(r, "voice cloning (Voices → Write)"))
    if r.status_code != 200:
        raise RevoiceError(f"Voice clone failed ({r.status_code}): {(r.text or '')[:200]}")
    vid = (r.json() or {}).get("voice_id")
    if not vid:
        raise RevoiceError("ElevenLabs returned no voice_id for the clone.")
    return vid


def delete_voice(voice_id, requests, api_key=None):
    try:
        r = requests.delete(f"{API}/v1/voices/{voice_id}", headers={"xi-api-key": _key(api_key)}, timeout=30)
        return r.status_code == 200
    except Exception:
        return False


def synth(voice_id, text, requests, previous_text="", next_text="", api_key=None, model=None):
    """→ (mp3_bytes, alignment) — alignment has per-CHARACTER start/end times."""
    body = {"text": text, "model_id": model or MODEL,
            "voice_settings": {"stability": 0.5, "similarity_boost": 0.9, "style": 0.0,
                               "use_speaker_boost": True}}
    if previous_text:
        body["previous_text"] = previous_text[-600:]
    if next_text:
        body["next_text"] = next_text[:600]
    r = requests.post(f"{API}/v1/text-to-speech/{voice_id}/with-timestamps",
                      params={"output_format": "mp3_44100_128"},
                      headers={"xi-api-key": _key(api_key), "Content-Type": "application/json"},
                      data=json.dumps(body), timeout=120)
    if r.status_code in (401, 403):
        raise RevoiceError(_auth_error(r, "voiceover (Text to Speech)"))
    if r.status_code != 200:
        raise RevoiceError(f"Generation failed ({r.status_code}): {(r.text or '')[:200]}")
    d = r.json() or {}
    if not d.get("audio_base64"):
        raise RevoiceError("ElevenLabs returned no audio.")
    return base64.b64decode(d["audio_base64"]), (d.get("alignment") or d.get("normalized_alignment") or {})


# ---------------------------------------------------------------- alignment → words

def alignment_words(al):
    """Per-character alignment → [{word, start, end}] (split on whitespace)."""
    chars = al.get("characters") or []
    st = al.get("character_start_times_seconds") or []
    en = al.get("character_end_times_seconds") or []
    out, cur = [], None
    for i, ch in enumerate(chars):
        if i >= len(st) or i >= len(en):
            break
        if ch.isspace():
            if cur:
                out.append(cur)
                cur = None
            continue
        if cur is None:
            cur = {"word": ch, "start": float(st[i]), "end": float(en[i])}
        else:
            cur["word"] += ch
            cur["end"] = float(en[i])
    if cur:
        out.append(cur)
    return out


def caption_words(text, said, t0, t1):
    """Caption words for the new audio. Same word count as what was said → each caption word
    takes its spoken word's time; otherwise (a phonetic `say` like "Tie Chee" for "Tai Chi")
    the caption words share the spoken span, weighted by length."""
    toks = text.split()
    if not toks:
        return []
    if len(said) == len(toks):
        return [{"word": t, "start": round(w["start"], 3), "end": round(w["end"], 3)} for t, w in zip(toks, said)]
    tot = sum(max(1, len(t)) for t in toks)
    out, t = [], t0
    for tok in toks:
        d = (t1 - t0) * max(1, len(tok)) / tot
        out.append({"word": tok, "start": round(t, 3), "end": round(t + d, 3)})
        t += d
    return out


# ---------------------------------------------------------------- the job

def _frames_db(path, t0, t1, hop=0.01):
    """Loudness (dB) of 10 ms frames in [t0, t1] — [(time, db)]."""
    t0 = max(0.0, t0)
    if t1 - t0 < 0.02:
        return []
    raw = subprocess.run(["ffmpeg", "-v", "quiet", "-ss", f"{t0:.3f}", "-t", f"{t1 - t0:.3f}", "-i", path,
                          "-vn", "-ac", "1", "-ar", "16000", "-f", "s16le", "-"], capture_output=True).stdout
    n = int(16000 * hop)
    vals = struct.unpack("<%dh" % (len(raw) // 2), raw[:len(raw) // 2 * 2])
    out = []
    for i in range(0, len(vals) - n + 1, n):
        s = vals[i:i + n]
        rms = math.sqrt(sum(x * x for x in s) / n)
        out.append((t0 + (i + n / 2) / 16000.0, 20 * math.log10(rms + 1e-9)))
    return out


def snap_to_audio(clip_path, span, clip_dur):
    """Move the span's edges onto the REAL silence around the old words.

    Recogniser word times are approximate — the first word after a pause typically starts
    50–200 ms EARLIER than reported. Muting from the reported start leaves that onset audible
    and the clip says "A… Another". So: look for the quietest stretch just before the old words
    (and just after them) and cut there. With no real dip (words run together, or loud music
    under the voice) fall back to a small safety margin instead of guessing."""
    a, b = float(span["a"]), float(span["b"])
    if b <= a:                                   # pure insertion — nothing old to mute
        return dict(span)
    lo, hi = float(span.get("lo", 0.0)), float(span.get("hi", clip_dur))
    out = dict(span)

    def quiet(frames, pick_last):
        if len(frames) < 3:
            return None
        dbs = [d for _, d in frames]
        floor, peak = min(dbs), max(dbs)
        if peak - floor < 8:                     # no audible dip anywhere in the window
            return None
        cand = [t for t, d in frames if d <= floor + 6]
        return cand[-1] if pick_last else cand[0]

    w0 = max(0.0, lo - 0.08, a - 0.40)
    s = quiet(_frames_db(clip_path, w0, a + 0.05), pick_last=True)
    new_a = s if s is not None else max(lo, a - 0.06)
    new_a = max(w0, min(a, new_a))
    w1 = min(clip_dur, hi + 0.08, b + 0.40)
    e = quiet(_frames_db(clip_path, b - 0.05, w1), pick_last=False)
    new_b = e if e is not None else min(hi, b + 0.06)
    new_b = min(w1, max(b, new_b))
    out.update(a=round(new_a, 3), b=round(new_b, 3), lo=round(min(lo, new_a), 3), hi=round(max(hi, new_b), 3))
    return out


def plan_patch(span, speech_len, clip_dur):
    """Where the new audio goes and how fast. Pure arithmetic, so it is testable alone.

    span: {a, b, lo, hi} — a/b = the OLD words' audio, lo/hi = the neighbouring words (the
    patch may use the pauses up to them, never cross them).
    """
    a, b = float(span["a"]), float(span["b"])
    lo, hi = float(span.get("lo", 0.0)), float(span.get("hi", clip_dur))
    if not (0 <= lo <= a + 1e-6 and a <= b + 1e-6 and b <= hi + 1e-6 and hi <= clip_dur + 0.05):
        raise RevoiceError(f"Invalid segment {a:.2f}–{b:.2f} s.")
    if b > a:                       # replacing words: start where the old ones started
        place = max(lo, a - LEAD)
    else:                           # pure insertion into a pause: just after the previous word
        place = max(lo, a) + 0.03
    slot = max(0.05, (hi - 0.03) - place)
    tempo = 1.0
    if speech_len > slot:
        tempo = speech_len / slot
        if tempo > MAX_TEMPO:
            raise RevoiceError(f"New line is {speech_len / MAX_TEMPO - slot:.2f} s longer than its slot in the audio — "
                               f"shorten the text (slot {slot:.2f} s, line {speech_len:.2f} s).")
    mute = (max(lo, a - MUTE_PAD), min(hi, b + MUTE_PAD)) if b > a else None
    return {"place": round(place, 3), "slot": round(slot, 3), "tempo": round(tempo, 4), "mute": mute}


# ---------------------------------------------------------------- whose voice is it?
# The clone used to be made from the WHOLE clip. A drama hook has several characters, so the
# clone was a blend — and the new line came out in the wrong (or a mixed) voice, worst of all
# for a character's first line. Now the clip is diarized once (ElevenLabs Scribe, cached next
# to the clip) and the clone is made ONLY from the speech of the speaker who says the span.

STT_MODEL = os.environ.get("CS_DIARIZE_MODEL", "scribe_v2")
MIN_SAMPLE = 2.5        # seconds of one speaker's speech below which a clone is not worth making
MAX_SAMPLE = 120.0
LOCAL_R = 20.0          # clone from the speaker's speech within ±20 s of the line (its own source video)
LOCAL_MIN = 4.0         # …if there are at least 4 s of it there; else a wider window, else the whole clip


def diarize(clip_path, requests, api_key=None, cache_path=None):
    """→ [{start, end, speaker}] per spoken word. Cached as JSON (diarizing is paid once per clip)."""
    if cache_path and os.path.exists(cache_path):
        try:
            with open(cache_path) as f:
                return json.load(f)
        except Exception:
            pass
    tmp = tempfile.mktemp(suffix=".mp3")
    _run(["ffmpeg", "-y", "-i", clip_path, "-vn", "-ac", "1", "-ar", "44100", "-b:a", "128k", tmp])
    try:
        with open(tmp, "rb") as f:
            r = requests.post(f"{API}/v1/speech-to-text", headers={"xi-api-key": _key(api_key)},
                              data={"model_id": STT_MODEL, "diarize": "true", "timestamps_granularity": "word",
                                    "tag_audio_events": "false"},
                              files=[("file", (os.path.basename(tmp), f, "audio/mpeg"))], timeout=300)
    finally:
        try:
            os.remove(tmp)
        except OSError:
            pass
    if r.status_code in (401, 403):
        raise RevoiceError(_auth_error(r, "speaker recognition (Speech to Text)"))
    if r.status_code != 200:
        raise RevoiceError(f"Speaker recognition failed ({r.status_code}): {(r.text or '')[:200]}")
    words = [{"start": float(w["start"]), "end": float(w["end"]), "speaker": w.get("speaker_id") or "speaker_0"}
             for w in ((r.json() or {}).get("words") or []) if w.get("type", "word") == "word" and "start" in w]
    if cache_path:
        with open(cache_path, "w") as f:
            json.dump(words, f)
    return words


def speaker_of(span, dwords):
    """The speaker who says the span's OLD words (most overlap); an insertion takes the nearest word."""
    a, b = float(span["a"]), float(span["b"])
    if not dwords:
        return None
    tally = {}
    for w in dwords:
        ov = min(b, w["end"]) - max(a, w["start"])
        if ov > 0:
            tally[w["speaker"]] = tally.get(w["speaker"], 0.0) + ov
    if tally:
        return max(tally, key=tally.get)
    mid = (a + b) / 2.0
    return min(dwords, key=lambda w: min(abs(w["start"] - mid), abs(w["end"] - mid)))["speaker"]


def speaker_ranges(dwords, speaker, gap=0.35, pad=0.06, limit=MAX_SAMPLE):
    """Merged time ranges where ONLY `speaker` talks (words of others cut the range)."""
    out = []
    for w in sorted(dwords, key=lambda x: x["start"]):
        if w["speaker"] != speaker:
            if out:
                out[-1][2] = True          # someone else spoke after this range → close it
            continue
        s, e = max(0.0, w["start"] - pad), w["end"] + pad
        if out and not out[-1][2] and s - out[-1][1] <= gap:
            out[-1][1] = e
        else:
            out.append([s, e, False])
    rngs, tot = [], 0.0
    for s, e, _ in out:
        if tot >= limit:
            break
        e = min(e, s + (limit - tot))
        rngs.append((s, e))
        tot += e - s
    return rngs


def cut_sample(clip_path, ranges, out_path):
    """Concatenate `ranges` of the clip's audio into one mp3 (the clone's reference)."""
    fc = [f"[0:a]atrim=start={s:.3f}:end={e:.3f},asetpts=PTS-STARTPTS[s{i}]" for i, (s, e) in enumerate(ranges)]
    fc.append("".join(f"[s{i}]" for i in range(len(ranges))) + f"concat=n={len(ranges)}:v=0:a=1[out]")
    _run(["ffmpeg", "-y", "-i", clip_path, "-filter_complex", "; ".join(fc), "-map", "[out]",
          "-ac", "1", "-ar", "44100", "-b:a", "128k", out_path])
    return out_path


def voice_plan(clip_path, spans, requests, api_key=None, wd=None, cache_path=None):
    """→ (groups, note): groups = [{speaker, sample, seconds, idx:[span indices]}]. Falls back to
    the whole clip (old behaviour) if diarization is unavailable — and says so."""
    whole = os.path.join(wd, "voice_sample.mp3")
    try:
        dw = diarize(clip_path, requests, api_key, cache_path)
    except RevoiceError as e:
        _run(["ffmpeg", "-y", "-i", clip_path, "-vn", "-ac", "1", "-ar", "44100", "-t", "180", "-b:a", "128k", whole])
        return [{"speaker": None, "sample": whole, "seconds": None, "idx": list(range(len(spans)))}], \
            f"speakers not recognized ({e}) — cloning from the whole clip"
    speakers = sorted({w["speaker"] for w in dw})
    # A long creative is often a "Frankenstein" of several source videos: different people, and
    # the diarizer may still give two similar voices ONE label. So the clone is made from the
    # speaker's speech NEAR the line (±LOCAL_R s — the same source video), not from all over the
    # clip; spans of one speaker that are far apart get a clone each.
    clusters = []                     # [{speaker, lo, hi, idx}]
    for i, sp in enumerate(spans):
        spk = speaker_of(sp, dw)
        a, b = float(sp["a"]), float(sp["b"])
        c = next((c for c in clusters if c["speaker"] == spk and a - c["hi"] < 2 * LOCAL_R and c["lo"] - b < 2 * LOCAL_R), None)
        if c:
            c["lo"], c["hi"] = min(c["lo"], a), max(c["hi"], b)
            c["idx"].append(i)
        else:
            clusters.append({"speaker": spk, "lo": a, "hi": b, "idx": [i]})
    out, notes = [], []
    for k, cl in enumerate(clusters):
        spk, idx = cl["speaker"], cl["idx"]
        rngs = speaker_ranges(dw, spk) if spk else []
        for r_ in (LOCAL_R, 3 * LOCAL_R):          # near the line first, then a wider window
            near = [(max(s, cl["lo"] - r_), min(e, cl["hi"] + r_)) for s, e in rngs
                    if e > cl["lo"] - r_ and s < cl["hi"] + r_]   # clipped to the window
            if sum(e - s for s, e in near) >= LOCAL_MIN:
                rngs = near
                break
        secs = sum(e - s for s, e in rngs)
        if spk and secs >= MIN_SAMPLE:
            path = os.path.join(wd, f"voice_{spk}_{k}.mp3")
            cut_sample(clip_path, rngs, path)
            out.append({"speaker": spk, "sample": path, "seconds": round(secs, 1), "idx": idx})
        else:
            if not os.path.exists(whole):
                _run(["ffmpeg", "-y", "-i", clip_path, "-vn", "-ac", "1", "-ar", "44100", "-t", "180", "-b:a", "128k", whole])
            out.append({"speaker": spk, "sample": whole, "seconds": None, "idx": idx})
            notes.append(f"{spk or 'the speaker'} has only {secs:.1f} s of speech — cloning from the whole clip")
    note = (f"speakers in clip: {len(speakers)}" + (f", clones: {len(out)} (voice taken from each line’s position)" if len(out) > 1 else "")
            + ("; " + "; ".join(notes) if notes else "")) if len(speakers) > 1 or notes or len(out) > 1 else ""
    return out, note


def revoice(clip_path, spans, out_path, requests=None, api_key=None, workdir=None, diarize_cache=None):
    """Re-voice every span in ONE clip with ONE voice clone, then splice them all in one pass.

    spans: [{a, b, lo, hi, text, say?, prev_text?, next_text?}] in clip seconds.
    Returns {"spans": [{"words": [...], "tempo", "gain_db", "place"}], "voice_deleted": bool}.
    """
    if requests is None:
        import requests  # noqa: F811 — lazy, injectable for tests
    if not spans:
        raise RevoiceError("Nothing to re-voice.")
    clip_dur = duration(clip_path)
    wd = workdir or tempfile.mkdtemp(prefix="cs_rv_")
    # one clone PER SPEAKER, each from that speaker's own speech only
    groups, note = voice_plan(clip_path, spans, requests, api_key, wd, diarize_cache)
    voice_of, made = {}, []
    results, patches = [None] * len(spans), []
    try:
        for g in groups:
            vid = clone_voice(g["sample"], requests, api_key)
            made.append(vid)
            for i in g["idx"]:
                voice_of[i] = (vid, g["speaker"], g["seconds"])
        for k, sp in enumerate(spans):
            voice_id = voice_of[k][0]
            say = (sp.get("say") or sp.get("text") or "").strip()
            text = (sp.get("text") or say).strip()
            if not say:
                raise RevoiceError("Empty text for re-voicing.")
            mp3, al = synth(voice_id, say, requests, sp.get("prev_text", ""), sp.get("next_text", ""), api_key)
            raw = os.path.join(wd, f"tts_{k}.mp3")
            with open(raw, "wb") as f:
                f.write(mp3)
            said = alignment_words(al)
            if said:
                s0, s1 = said[0]["start"], said[-1]["end"]
            else:                                   # no alignment: trust the file
                s0, s1 = 0.0, duration(raw)
            cut0, cut1 = max(0.0, s0 - LEAD), s1 + TAIL
            speech_len = cut1 - cut0
            sp = snap_to_audio(clip_path, sp, clip_dur)   # cut on the real silence, not the recogniser's guess
            pl = plan_patch(sp, speech_len, clip_dur)
            # loudness: match the voice around the old words (a window, so an insertion into a
            # pause still has a reference)
            ref_db = mean_volume(clip_path, float(sp["a"]) - 1.0, (float(sp["b"]) - float(sp["a"])) + 2.0)
            patch = os.path.join(wd, f"patch_{k}.wav")
            filt = [f"atempo={pl['tempo']:.4f}"] if pl["tempo"] > 1.0001 else []
            _run(["ffmpeg", "-y", "-ss", f"{cut0:.3f}", "-to", f"{cut1:.3f}", "-i", raw,
                  "-ac", "2", "-ar", "44100"] + (["-af", ",".join(filt)] if filt else []) + [patch])
            pat_db = mean_volume(patch)
            gain = 0.0 if (ref_db is None or pat_db is None) else max(-12.0, min(12.0, ref_db - pat_db))
            plen = duration(patch)
            patches.append({"path": patch, "place": pl["place"], "len": plen, "gain": gain, "mute": pl["mute"]})
            # caption timings in CLIP time
            to_clip = lambda t: pl["place"] + (t - cut0) / pl["tempo"]
            said_clip = [{"word": w["word"], "start": to_clip(w["start"]), "end": to_clip(w["end"])} for w in said]
            t0 = said_clip[0]["start"] if said_clip else pl["place"]
            t1 = said_clip[-1]["end"] if said_clip else pl["place"] + plen
            results[k] = {"words": caption_words(text, said_clip, t0, t1), "text": text, "say": say,
                          "tempo": pl["tempo"], "gain_db": round(gain, 1), "place": pl["place"],
                          "speaker": voice_of[k][1], "sample_s": voice_of[k][2]}
    finally:
        left = [v for v in made if not delete_voice(v, requests, api_key)]
    splice(clip_path, patches, out_path)
    return {"spans": results, "voice_deleted": not left, "voice_id": (", ".join(left) or None), "note": note}


def splice(clip_path, patches, out_path):
    """One ffmpeg pass: the old words muted with short ramps, every patch laid in at its place
    with crossfades and matched gain, the video stream copied untouched, the length kept."""
    fc, mix = [], []
    # mute envelope on the original (one volume filter per span, ramps on both sides)
    chain = []
    for p in patches:
        if not p["mute"]:
            continue
        a, b = p["mute"]
        lo = max(0.0, a - FADE)
        chain.append(
            f"volume=volume='if(between(t,{a:.4f},{b:.4f}),0,"
            f"if(between(t,{lo:.4f},{a:.4f}),({a:.4f}-t)/{FADE},"
            f"if(between(t,{b:.4f},{b + FADE:.4f}),(t-{b:.4f})/{FADE},1)))':eval=frame")
    fc.append("[0:a]aformat=sample_rates=44100:channel_layouts=stereo"
              + ("," + ",".join(chain) if chain else "") + "[base]")
    mix.append("[base]")
    for i, p in enumerate(patches, start=1):
        d_ms = int(round(p["place"] * 1000))
        fo = max(0.0, p["len"] - FADE)
        fc.append(f"[{i}:a]aformat=sample_rates=44100:channel_layouts=stereo,volume={p['gain']:.2f}dB,"
                  f"afade=t=in:d={FADE},afade=t=out:st={fo:.4f}:d={FADE},adelay={d_ms}|{d_ms}[p{i}]")
        mix.append(f"[p{i}]")
    fc.append("".join(mix) + f"amix=inputs={len(mix)}:normalize=0:duration=first:dropout_transition=0[aout]")
    cmd = ["ffmpeg", "-y", "-i", clip_path]
    for p in patches:
        cmd += ["-i", p["path"]]
    cmd += ["-filter_complex", "; ".join(fc), "-map", "0:v?", "-map", "[aout]", "-c:v", "copy",
            "-c:a", "aac", "-b:a", "192k", "-ar", "44100", "-ac", "2", "-shortest", out_path]
    _run(cmd)
    return out_path


# ---------------------------------------------------------------- 🗣 voices for caption styles
def speaker_spans(dwords, gap=0.6):
    """Diarized words → contiguous [start, end, speaker] runs (a pause > gap inside one speaker
    is kept in the same run — the caption style shouldn't flicker on a breath)."""
    out = []
    for w in sorted(dwords or [], key=lambda x: float(x["start"])):
        s, e, sp = float(w["start"]), float(w["end"]), w.get("speaker") or "speaker_0"
        if out and out[-1][2] == sp and s - out[-1][1] <= max(gap, 10.0):
            out[-1][1] = max(out[-1][1], e)
        else:
            out.append([s, e, sp])
    return [[round(a, 3), round(b, 3), sp] for a, b, sp in out]


def voice_pitch(clip_path, ranges, limit=8.0):
    """Median pitch (Hz) of one speaker over its ranges — the ♀ / ♂ GUESS (Scribe doesn't say).
    None when numpy is missing or there's too little voiced audio."""
    try:
        import numpy as np
    except Exception:
        return None
    sr, got, chunks = 16000, 0.0, []
    for a, b in ranges:
        if got >= limit:
            break
        d = min(b - a, limit - got)
        if d < 0.15:
            continue
        p = subprocess.run(["ffmpeg", "-v", "quiet", "-ss", f"{a:.3f}", "-t", f"{d:.3f}", "-i", clip_path,
                            "-vn", "-ac", "1", "-ar", str(sr), "-f", "s16le", "-"], capture_output=True)
        if p.stdout:
            chunks.append(np.frombuffer(p.stdout[: len(p.stdout) // 2 * 2], dtype=np.int16).astype(np.float32) / 32768.0)
            got += d
    if not chunks:
        return None
    x = np.concatenate(chunks)
    win, hop = int(0.04 * sr), int(0.02 * sr)
    lo, hi = sr // 400, sr // 70
    rms_all = float(np.sqrt(np.mean(x ** 2)) or 1e-9)
    f0 = []
    for i in range(0, len(x) - win, hop):
        fr = x[i:i + win] - np.mean(x[i:i + win])
        if float(np.sqrt(np.mean(fr ** 2))) < 0.6 * rms_all:
            continue
        ac = np.correlate(fr, fr, mode="full")[win - 1:]
        if ac[0] <= 0:
            continue
        seg = ac[lo:hi]
        k = int(np.argmax(seg))
        if seg[k] / ac[0] > 0.35:
            f0.append(sr / (lo + k))
    if len(f0) < 5:
        return None
    return round(float(np.median(f0)), 1)
