"""✨ Improve captions (2.24.0): an LLM re-checks where captions and their lines break.

The rules engine (subtitles._phrase_wrap) cuts first; the LLM gets that layout with the speaker's
pauses and returns the SAME words with «|» (new line) and «||» (new caption). Its answer is used only
when every word comes back unchanged and in order — otherwise that block keeps the rules' layout.
The result is written back as the designer's own breaks (brk "soft" = new caption, "nl" = new line),
so it can be edited, undone, and renders exactly like a hand-made layout: the words of one line are
glued («glue», as Shift+Backspace does), so the auto wrap can't re-cut a line the LLM kept whole. Any language.
"""
import re

SYSTEM = """You lay out burned-in captions for short vertical video ads (TikTok / Reels), the way a skilled \
human editor cuts them by hand. You get the spoken words with the pauses the speaker makes, already cut \
into captions by rules. Improve only the cuts. Rules:
1. A caption shows a complete thought; never mix the end of one sentence with the start of the next.
2. Cut where the speaker pauses: a short pause → a new line, a longer pause → a new caption. Ordinary \
gaps between words are not pauses.
3. Keep phrases whole: never separate article/possessive/preposition from what follows, a verb from its \
particle (give out, hold on), a number from its unit, names, dates, or a word from its tightly linked \
neighbour. Never end a line on a function word.
4. Never leave a sentence's last word alone on a line. A word said on its own between pauses may be its own caption.
5. At most {lines} lines per caption, about {chars} characters per line (a few more is fine to keep a phrase whole).
6. Do NOT change, add, remove, translate or reorder any word, its spelling or punctuation.
Output: only the words, in order, separated by spaces, with " | " for a new line and " || " for a new caption. \
No pause marks, no comments."""

PROMPT = """Language: {lang}
Words with pauses (seconds, in brackets) and the current layout:
{current}

Return the improved layout."""

_MARK = re.compile(r"\s*(\|\|?)\s*")


def _norm(t):
    return re.sub(r"[^\w'’-]", "", str(t or "").lower())


def layout(words, events):
    """events (subtitles.build_events with _i on words) → [[ [src_idx_last, …] line, … ] caption, …]"""
    caps, seen = [], None
    for e in events:
        if e["lines"] is seen:
            continue
        seen = e["lines"]
        caps.append([[(w.get("_i"), w.get("_i2", w.get("_i"))) for w in ln] for ln in e["lines"]])
    return caps


def blocks(caps, words, max_words=220):
    """Captions → blocks for one request each, cut only after a sentence end or a long pause."""
    out, cur, n = [], [], 0
    for c in caps:
        cur.append(c)
        n += sum(len(ln) for ln in c)
        last = c[-1][-1][1]
        raw = str(words[last].get("word", words[last].get("text", ""))).strip()
        nxt = words[last + 1] if last + 1 < len(words) else None
        gap = (float(nxt["start"]) - float(words[last]["end"])) if nxt else 9
        if n >= max_words and (raw[-1:] in ".!?…" or gap > 0.5):
            out.append(cur); cur, n = [], 0
    if cur:
        out.append(cur)
    return out


def _tok(words, a, b):
    return "".join(str(words[k].get("word", words[k].get("text", ""))).strip() for k in range(a, b + 1))


def render_block(block, words):
    parts = []
    for ci, c in enumerate(block):
        if ci:
            parts.append("||")
        for li, ln in enumerate(c):
            if li:
                parts.append("|")
            for a, b in ln:
                parts.append(_tok(words, a, b))
                nxt = b + 1
                if nxt < len(words):
                    g = float(words[nxt]["start"]) - float(words[b]["end"])
                    if g >= 0.15:
                        parts.append(f"[{g:.2f}]")
    return " ".join(parts)


def parse(answer, block, words, chars=16):
    """LLM text → [(src_last_idx, "glue" | "nl" | "soft")] for every word but the block's last, or None when
    the words don't come back exactly or a line runs far past Max chars."""
    toks = [(a, b) for c in block for ln in c for a, b in ln]
    want = [_norm(_tok(words, a, b)) for a, b in toks]
    text = re.sub(r"\[[\d.]+\]", " ", str(answer or "")).strip().strip("`").strip()
    got, marks, line = [], {}, 0
    for p in _MARK.split(text):
        p = (p or "").strip()
        if p in ("|", "||"):
            if got:
                marks[len(got) - 1] = "soft" if p == "||" else (marks.get(len(got) - 1) or "nl")
            line = 0
            continue
        for w in p.split():
            line += len(w) + (1 if line else 0)
            if line > chars + 8:
                return None
            got.append(_norm(w))
    if got != want:
        return None
    return [(toks[k][1], marks.get(k, "glue")) for k in range(len(toks) - 1)]


def improve(words, events, lang, llm, chars=16, lines=2):
    """→ (new words with brk, stats). llm(prompt, system) → text."""
    caps = layout(words, events)
    out = [dict(w) for w in words]
    stats = {"blocks": 0, "kept": 0, "changed": 0, "requests": 0}
    for bl in blocks(caps, words):
        idx = [k for c in bl for ln in c for a, b in ln for k in range(a, b + 1)]
        if any(words[k].get("title") for k in idx):
            continue   # ▤ titles stay as the designer made them
        stats["blocks"] += 1
        stats["requests"] += 1
        try:
            ans = llm(PROMPT.format(lang=lang or "en", current=render_block(bl, words)),
                      SYSTEM.format(lines=lines, chars=chars))
        except Exception:   # noqa: BLE001 — one failed block keeps the rules' layout
            ans = None
        marks = parse(ans, bl, words, chars) if ans else None
        if marks is None:
            stats["kept"] += 1
            continue
        before = {k: out[k].get("brk") for k in idx}
        for k in idx[:-1]:
            if out[k].get("brk") in ("soft", "nl", "glue", "join"):
                out[k].pop("brk", None)
        for k, kind in marks:
            out[k]["brk"] = kind
        last = idx[-1]   # the block's own end stays a caption end
        if before.get(last):
            out[last]["brk"] = before[last]
        if any(out[k].get("brk") != before[k] for k in idx):
            stats["changed"] += 1
    return out, stats
