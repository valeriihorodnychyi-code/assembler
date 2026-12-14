"""🎙 Speech localization without lips (2.1.47) — two tools, ElevenLabs only, seconds per language.

  DUB        the speaker's OWN voice (an instant clone of the clip's vocals) says the translation;
             the original voice is removed, music / SFX stay. «Something went wrong and we need a
             localization NOW» — any clip, no lip-sync.
  VOICE-OVER a DIFFERENT, neutral narrator says the translation on top; the original voice stays,
             quiet, underneath (the classic «lektor» genre): each line starts ~0.45 s after the
             original line, the original ducks while the narrator speaks and comes back in the pauses.

Pipeline (both): the clip's words (Scribe) → sentences → a SPOKEN translation per sentence (same
count, fits its time) → TTS with timestamps → each line placed at its sentence (sped up ≤ 1.3× if
it doesn't fit) → mixed over the instrumental → new clip with captions taken from the TTS timing.
"""
import json
import os
import re
import subprocess

SENT_END = re.compile(r"[.!?…]+[\"'»”)]*$")
NARRATORS = {"female": "21m00Tcm4TlvDq8ikWAM",   # ElevenLabs premade «Rachel» — calm, neutral
             "male": "pNInz6obpgDQGcFmaJgB"}     # ElevenLabs premade «Adam»
VO_LAG = 0.35           # the narrator starts this long after the original line
DUCK = 0.16             # original voice under the narrator (≈ −16 dB) — sidechain target
ORIG_UNDER = 0.22       # 2.1.49: the original voice sits LOW all the time (≈ −13 dB) and only dips a little more under
                        # the narrator — a big duck «pumped» and was the thing that hurt the ear (Val)
INST_LEVEL = "dynaudnorm=f=300:g=15:m=4:p=0.9"   # dub: evens out the holes stem separation leaves in the music
                                                 # where the voice was (they dropped by 10–15 dB — «the sound falls under the voice»)
MAX_TEMPO = 1.3

LANG_NAMES = {"es": "Spanish", "de": "German", "fr": "French", "it": "Italian", "pt": "Portuguese (Brazil)",
              "pl": "Polish", "uk": "Ukrainian", "en": "English"}


def sentences(words, gap=0.7, max_len=14.0):
    """[{start, end, text}] — a sentence ends at . ! ? … or at a pause ≥ `gap`, or when it gets too long."""
    out, cur = [], []
    for i, w in enumerate(words or []):
        t = str(w.get("word") or w.get("text") or "").strip()
        if not t:
            continue
        if cur and (float(w["start"]) - float(cur[-1]["end"]) >= gap or float(w["end"]) - float(cur[0]["start"]) > max_len):
            out.append(cur)
            cur = []
        cur.append({"text": t, "start": float(w["start"]), "end": float(w["end"])})
        if SENT_END.search(t):
            out.append(cur)
            cur = []
    if cur:
        out.append(cur)
    return [{"start": round(s[0]["start"], 3), "end": round(s[-1]["end"], 3), "text": " ".join(x["text"] for x in s)} for s in out]


SPOKEN_SYSTEM = (
    "You translate ad voice lines for a spoken voice-over. Rules:\n"
    "1. Return EXACTLY one translated line per input line, same order.\n"
    "2. Spoken, natural, short — it must fit the same time as the original: never longer than the "
    "original in syllables; shorten wording before you drop meaning.\n"
    "3. Keep numbers, dates, weekdays and product / brand names exactly (only localise their spelling).\n"
    "4. Do not add new promises, claims or numbers.\n"
    "Answer ONLY with JSON: {\"lines\": [\"…\", …]}")


def translate(sents, lang, llm):
    name = LANG_NAMES.get(lang, lang)
    src = [s["text"] for s in sents]
    prompt = f"Target language: {name}.\nLines (JSON):\n" + json.dumps(src, ensure_ascii=False)
    for _ in range(3):
        txt = llm(prompt, system=SPOKEN_SYSTEM) or ""
        m = re.search(r"\{.*\}", txt, re.S)
        try:
            d = json.loads(m.group(0)) if m else None
        except ValueError:
            d = None
        got = (d or {}).get("lines")
        if isinstance(got, list) and len(got) == len(src):
            return [str(x).strip() for x in got]
    raise ValueError("The translation came back malformed three times — try again.")


def _dur(path):
    p = subprocess.run(["ffprobe", "-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", path],
                       capture_output=True, text=True)
    try:
        return float(p.stdout.strip())
    except ValueError:
        return 0.0


def _tempo(src, dst, factor):
    """Speed a line up by `factor` (≤ 1.3) without changing the pitch."""
    subprocess.run(["ffmpeg", "-v", "error", "-y", "-i", src, "-filter:a", f"atempo={factor:.4f}", dst], check=True)


def slots(sents, clip_dur, mode):
    """(t0, room) per sentence — where the line goes and how long it may be."""
    out = []
    for i, s in enumerate(sents):
        nxt = sents[i + 1]["start"] if i + 1 < len(sents) else clip_dur
        if mode == "vo":
            t0 = s["start"] + VO_LAG
            room = max(0.6, (nxt + VO_LAG - 0.08) - t0)
        else:
            t0 = s["start"]
            room = max(0.6, (nxt - 0.05) - t0)
        out.append((round(t0, 3), round(min(room, max(0.6, clip_dur - t0)), 3)))
    return out


MAX_EXTEND = 3.0        # 2.1.50: a last line that runs past the end FREEZES the last frame for up to this long


def place_lines(pieces, workdir, clip_dur=None, mode="dub", extend=True):
    """pieces: [{path, t0 (wanted start), room, words}] → placed lines, NEVER overlapping and never
    cut (2.1.48 — test: a long Spanish / German line ran into the next one and sounded chopped):
      * a line may start up to 0.25 s EARLIER than its sentence if the previous one is done (dub),
      * it is sped up (≤ 1.3×) to fit before the next one,
      * if it still doesn't fit, the next lines move later (a cascade),
      * if the cascade runs past the end of the clip, everything is sped up a bit more (≤ 1.45×).
    Caption words follow each line to clip time."""
    durs = [(_dur(p["path"]) or 0.01) for p in pieces]
    lead = 0.25 if mode == "dub" else 0.1
    gap = 0.06
    end_lim = (clip_dur - 0.05) if clip_dur else None

    def plan(extra):
        out, prev_end = [], 0.0
        for k, p in enumerate(pieces):
            start = max(p["t0"] - lead, prev_end + gap, 0.0)
            nxt = pieces[k + 1]["t0"] if k + 1 < len(pieces) else (
                (clip_dur + (MAX_EXTEND if extend else 0.0)) if clip_dur else (start + durs[k] + 1))   # the last line may run into the held frame
            room = max(0.4, nxt - start - gap)
            f = max(extra, 1.0)
            if durs[k] / f > room:
                f = min(max(MAX_TEMPO, extra), durs[k] / room)
            d = durs[k] / f
            out.append((start, f, d))
            prev_end = start + d
        return out, prev_end

    layout, last = plan(1.0)
    ext = 0.0
    if end_lim and last > end_lim:
        over = last - end_lim
        if extend and over <= MAX_EXTEND:
            ext = round(over + 0.35, 3)           # the picture holds its last frame until the line is said (+ a breath)
        else:
            speech = sum(x[2] for x in layout) or 1.0
            left = over - (MAX_EXTEND if extend else 0.0)
            extra = min(1.45, 1.0 + left / speech + 0.02)
            layout, last = plan(extra)
            if extend and last > end_lim:
                ext = round(min(MAX_EXTEND, last - end_lim) + 0.35, 3)
    out = []
    for k, (p, (start, f, d)) in enumerate(zip(pieces, layout)):
        path = p["path"]
        if f > 1.001:
            q = os.path.join(workdir, f"line_{k}_x.mp3")
            _tempo(path, q, f)
            path = q
        words = [{"word": w["word"], "start": round(start + w["start"] / f, 3), "end": round(start + w["end"] / f, 3)}
                 for w in (p.get("words") or [])]
        out.append(dict(p, path=path, t0=round(start, 3), dur=round(d, 3), tempo=round(f, 3), words=words, extend=ext))
    return out


def mix(video_path, inst_path, vocals_path, lines, out_path, mode, clip_dur, extend=0.0):
    """Instrumental (full) + the new lines (+ for VO the original voice, ducked under the narrator)."""
    inputs = ["-i", video_path, "-i", inst_path]
    if mode == "vo":
        inputs += ["-i", vocals_path]
    base = 3 if mode == "vo" else 2
    fc = []
    for k, ln in enumerate(lines):
        inputs += ["-i", ln["path"]]
        ms = int(round(ln["t0"] * 1000))
        fc.append(f"[{base + k}:a]aformat=sample_rates=44100:channel_layouts=stereo,adelay={ms}|{ms}[l{k}]")
    n = len(lines)
    if n:
        fc.append("".join(f"[l{k}]" for k in range(n)) + f"amix=inputs={n}:duration=longest:normalize=0,apad[tts]")
    else:
        fc.append("anullsrc=r=44100:cl=stereo[tts]")
    fc.append("[1:a]aformat=sample_rates=44100:channel_layouts=stereo" + ("," + INST_LEVEL if mode != "vo" else "") + "[inst]")
    if mode == "vo":
        fc.append("[tts]asplit=2[tts1][sc]")
        fc.append("[2:a]aformat=sample_rates=44100:channel_layouts=stereo[voc]")
        # the original voice ducks while the narrator speaks and returns in the pauses
        fc.append(f"[voc]volume={ORIG_UNDER:.2f}[vlow]")
        fc.append("[vlow][sc]sidechaincompress=threshold=0.03:ratio=2.5:attack=80:release=700:makeup=1:level_sc=1[vd2]")
        fc.append("[inst][vd2][tts1]amix=inputs=3:duration=first:normalize=0[aout]")
    else:
        fc.append("[inst][tts]amix=inputs=2:duration=first:normalize=0[aout]")
    total = clip_dur + max(0.0, float(extend or 0))
    if extend and extend > 0:
        # hold the last frame while the last line finishes; the music tail fades out under it
        from . import ffmpeg_utils as _ff
        fc[-1] = fc[-1].replace("duration=first", "duration=longest")
        fc.append(f"[aout]apad,atrim=0:{total:.3f},afade=t=out:st={max(0.0, clip_dur - 0.4):.3f}:d={extend + 0.4:.3f}[aout2]")
        fc.append(f"[0:v]tpad=stop_mode=clone:stop_duration={extend:.3f}[vout]")
        vmap, vcodec, amap = ["-map", "[vout]"], _ff.encoder_quality_args("10M"), "[aout2]"
    else:
        vmap, vcodec, amap = ["-map", "0:v:0"], ["-c:v", "copy"], "[aout]"
    cmd = (["ffmpeg", "-v", "error", "-y"] + inputs +
           ["-filter_complex", ";".join(fc)] + vmap + ["-map", amap] + vcodec +
           ["-c:a", "aac", "-b:a", "192k", "-ar", "44100", "-ac", "2", "-t", f"{total:.3f}", out_path])
    subprocess.run(cmd, check=True, capture_output=True)
    return out_path
