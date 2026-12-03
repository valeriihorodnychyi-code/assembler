"""🌐 Translate captions, keep the audio: the EN song / voice stays, each caption (Kinetic block) gets
its translation on the EN block's own timing. One LLM call per language (WaveSpeed LLM).
The model returns one line per block; *stars* mark the 1–2 key words (→ A⁺ in Kinetic)."""
import json
import re

LANGS = {"es": "Spanish", "fr": "French", "de": "German", "it": "Italian", "pt": "Portuguese (Brazil)",
         "pl": "Polish", "nl": "Dutch", "tr": "Turkish", "uk": "Ukrainian", "ja": "Japanese"}

SYSTEM = ("You translate on-screen captions of a short vertical video ad for a fitness / wellness app. "
          "The English audio (often a song) stays, so each caption must read naturally and stay SHORT — "
          "about as long as the English one, never longer than needed. Keep numbers as digits, keep app "
          "and brand names as they are, no promises the English line does not make. "
          "Words marked with *asterisks* in the English line are its key words: mark their translation the same way. "
          "If a line has no marks, wrap its 1-2 most important words in *asterisks* (like *this*). "
          "Answer with a JSON array of strings ONLY — exactly one string per input line, same order.")


def prompt(lines, lang):
    name = LANGS.get(lang, lang)
    return (f"Translate these {len(lines)} caption lines into {name}.\n"
            + json.dumps(lines, ensure_ascii=False) + "\nJSON array:")


def parse(text, n):
    """The model's answer → exactly n strings, or None when it can't be trusted (then: ask again).
    Tolerant of code fences, a trailing comma, prose around the array; never lets a raw JSON
    fragment («["Faccio…", "nel…"») through as a caption."""
    t = str(text or "").strip()
    t = re.sub(r"^```(?:json)?|```$", "", t, flags=re.M).strip()
    arr = None
    m = re.search(r"\[.*\]", t, flags=re.S)
    if m:
        frag = re.sub(r",\s*\]", "]", m.group(0))          # ["a", "b",] → ["a", "b"]
        try:
            arr = json.loads(frag)
        except ValueError:
            arr = None
    if not isinstance(arr, list):
        q = re.findall(r'"((?:[^"\\]|\\.)*)"', t)          # every quoted string, in order
        arr = [bytes(x, "utf-8").decode("unicode_escape") if "\\" in x else x for x in q] if q else None
    if not isinstance(arr, list):
        arr = [x.strip(" -•\t") for x in t.splitlines() if x.strip()]
    arr = [str(x).strip() for x in arr]
    bad = [x for x in arr if re.search(r'^\s*\[|"\s*,\s*"|\]\s*$', x)]
    if len(arr) != n or bad:
        return None
    return arr


def translate(lines, lang, llm):
    """lines → translated lines; `llm(prompt, system) -> text`. Chunks of 12, each answer checked;
    a broken one is asked again (twice), then line by line — never a JSON fragment in a caption."""
    out = []
    for k in range(0, len(lines), 12):
        part = lines[k:k + 12]
        got = None
        for _ in range(3):
            got = parse(llm(prompt(part, lang), SYSTEM), len(part))
            if got is not None:
                break
        if got is None:
            got = []
            for line in part:
                one = parse(llm(prompt([line], lang), SYSTEM), 1)
                got.append(one[0] if one else line)
        out += got
    return out
