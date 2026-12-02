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
          "In every translated line wrap the 1-2 most important words in *asterisks* (like *this*). "
          "Answer with a JSON array of strings ONLY — exactly one string per input line, same order.")


def prompt(lines, lang):
    name = LANGS.get(lang, lang)
    return (f"Translate these {len(lines)} caption lines into {name}.\n"
            + json.dumps(lines, ensure_ascii=False) + "\nJSON array:")


def parse(text, n):
    """The model's answer → n strings (tolerant of code fences / extra prose)."""
    t = str(text or "").strip()
    t = re.sub(r"^```(?:json)?|```$", "", t, flags=re.M).strip()
    m = re.search(r"\[.*\]", t, flags=re.S)
    arr = None
    if m:
        try:
            arr = json.loads(m.group(0))
        except ValueError:
            arr = None
    if not isinstance(arr, list):
        arr = [x.strip(" -•\t") for x in t.splitlines() if x.strip()]
    arr = [str(x).strip() for x in arr]
    if len(arr) < n:
        arr += [""] * (n - len(arr))
    return arr[:n]


def translate(lines, lang, llm):
    """lines → translated lines; `llm(prompt, system) -> text`. Chunks of 20 keep the answers tidy."""
    out = []
    for k in range(0, len(lines), 20):
        part = lines[k:k + 20]
        out += parse(llm(prompt(part, lang), SYSTEM), len(part))
    return out
