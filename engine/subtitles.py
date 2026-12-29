"""Karaoke event building + per-event subtitle PNG rendering.

Ported and de-duplicated from the original magic_en.py / magic_loc.py, keeping
the hardened fixes from magic_loc (empty-line guard, negative-duration guard,
timestamp normalization).
"""
import os
import math
import re
import json
from PIL import Image, ImageDraw, ImageFont, ImageFilter

from . import ffmpeg_utils as ff


def _word_text(w):
    return w.get("text", w.get("word", "")) if isinstance(w, dict) else getattr(w, "word", "")


SENTENCE_ENDERS = ".!?…"


def _is_sentence_end(raw):
    """True only for a genuine sentence-ending word.

    A trailing '?' '!' or '…' always ends a sentence. A trailing '.' does too —
    UNLESS the word is a dotted abbreviation/acronym ("U.S.", "e.g.", "U.S.A.")
    or a single initial, where the period is part of the token, not the sentence.
    This keeps phrases like "U.S. National" from being split before grouping.
    """
    if not raw:
        return False
    last = raw[-1]
    if last in "!?…":
        return True
    if last != ".":
        return False
    core = raw.rstrip(".")
    return "." not in core


def _clean_display(raw, keep_punct):
    """Decide how a word's punctuation is shown.

    keep_punct=True  -> keep everything exactly as transcribed (e.g. "U.S. National team.").
    keep_punct=False -> the clean caption look: drop a trailing comma and a genuine
                        sentence-ending mark, but PRESERVE dots that belong to an
                        abbreviation ("U.S.", "e.g.") so they never lose their period.
    """
    # Three modes (old presets stored a bool, so False stays the default):
    #   True  / "all" -> as transcribed
    #   "off"          -> the old clean look: no trailing comma, no sentence-end mark
    #   False / "qe"   -> clean, but "?" and "!" stay — they change the meaning of the line
    if keep_punct is True or keep_punct == "all":
        return raw
    t = raw.rstrip(",")
    if _is_sentence_end(t):
        if keep_punct == "off":
            t = t.rstrip(".!?…")
        else:
            body = t.rstrip(".!?…")
            t = body + "".join(c for c in t[len(body):] if c in "?!")
    return t

# English month / weekday names used by the automatic date glue. (Localized
# month names for es/fr/... can be added later; numbers + units glue already
# works language-agnostically.)
_MONTHS = {"january", "february", "march", "april", "may", "june", "july",
           "august", "september", "october", "november", "december",
           "jan", "feb", "mar", "apr", "jun", "jul", "aug", "sep", "sept", "oct", "nov", "dec"}
_WEEKDAYS = {"monday", "tuesday", "wednesday", "thursday", "friday", "saturday", "sunday",
             "mon", "tue", "tues", "wed", "thu", "thur", "thurs", "fri", "sat", "sun"}
_SYMBOLS = {"%", "$", "€", "£", "+", "&", "/", "x"}

_RULES_CACHE = {}


def _rules_path():
    return os.environ.get("CS_CAPTION_RULES",
                          os.path.join(os.path.dirname(os.path.dirname(__file__)), "caption_rules.json"))


def load_rules(path=None):
    """Load (and cache by mtime) the shared caption rules JSON.

    Returns a safe default dict if the file is missing or malformed so captioning
    never breaks just because rules are absent.
    """
    p = path or _rules_path()
    default = {"keep_together": [], "glue": {}, "units": [], "no_line_end": {}, "min_last_line_words": 0}
    try:
        mtime = os.path.getmtime(p)
    except OSError:
        return default
    cached = _RULES_CACHE.get(p)
    if cached and cached[0] == mtime:
        return cached[1]
    try:
        with open(p, "r", encoding="utf-8") as f:
            data = json.load(f)
    except (OSError, ValueError):
        return default
    _RULES_CACHE[p] = (mtime, data)
    return data


def _is_number(t):
    return bool(re.match(r"^[+\-]?[\d.,]*\d", t or ""))


_KW_EDGE = ".,!?…:;\"'`()[]{}«»„“”"


def _kw_norm(t):
    """Normalize a token for keep_together matching: lowercase + strip edge punctuation
    so 'U.S.' (phrase) matches 'U.S' (word already stripped of a trailing dot)."""
    return str(t or "").lower().strip(_KW_EDGE)


def _phrase_token_lists(rules):
    out = []
    for phrase in rules.get("keep_together", []) or []:
        toks = [_kw_norm(t) for t in re.split(r"\s+", str(phrase).strip()) if _kw_norm(t)]
        if len(toks) >= 2:
            out.append(toks)
    return out


def build_groups(words, rules, lang="en", pause_gap=0.5):
    """Split a phrase's word list into atomic groups that must stay together.

    A "group" is a run of consecutive words that the wrapper is never allowed to
    break across (line or caption). Rules applied: keep_together dictionary,
    number+unit, currency/symbols, dates & weekdays, and no_line_end stopwords
    (a stopword is glued to the FOLLOWING word so it can never end a line).
    """
    n = len(words)
    if n <= 1:
        return [list(words)] if words else []
    glue = rules.get("glue", {}) or {}
    units = set(u.lower() for u in (rules.get("units", []) or []))
    stop = set(s.lower() for s in (rules.get("no_line_end", {}) or {}).get(lang, []))
    lc = [(_word_text(w) if not isinstance(w, dict) else w.get("text", "")).lower() for w in words]
    kw = [_kw_norm(x) for x in lc]   # edge-punctuation-stripped form for keep_together matching

    bond = [False] * (n - 1)   # bond[i] => words[i] and words[i+1] cannot be split

    def gap_ok(i):
        try:
            return (float(words[i + 1]["start"]) - float(words[i]["end"])) <= pause_gap
        except (KeyError, TypeError, ValueError):
            return True

    for i in range(n - 1):
        if words[i].get("ends_sentence"):   # never glue across a sentence end
            continue
        if not gap_ok(i):                    # never glue across a long speech pause
            continue
        a, b = lc[i], lc[i + 1]
        # no_line_end stopword -> glue to the next word
        if stop and a in stop:
            bond[i] = True
        # number + unit ("5 kg", "30 days", "20 %") — only glue to a known unit/symbol,
        # not to any following word (otherwise "26 today" would glue).
        if glue.get("number_unit", True) and _is_number(a) and (b in units or b in _SYMBOLS):
            bond[i] = True
        if glue.get("currency", True) and (a in _SYMBOLS or b in _SYMBOLS):
            bond[i] = True
        # dates: "June 26", "26 June", weekday next to a neighbour
        if glue.get("dates", True):
            if (a in _MONTHS and _is_number(b)) or (_is_number(a) and b in _MONTHS):
                bond[i] = True
            if a in _WEEKDAYS or b in _WEEKDAYS:
                bond[i] = True

    # keep_together dictionary phrases (override: bond every internal pair)
    phrases = _phrase_token_lists(rules)
    if phrases:
        for start in range(n):
            for toks in phrases:
                k = len(toks)
                if start + k <= n and kw[start:start + k] == toks:
                    for j in range(start, start + k - 1):
                        if not words[j].get("ends_sentence"):
                            bond[j] = True

    groups, cur = [], [words[0]]
    for i in range(n - 1):
        if bond[i]:
            cur.append(words[i + 1])
        else:
            groups.append(cur)
            cur = [words[i + 1]]
    groups.append(cur)
    return groups


LEAD_CUT = 0.6


# ¶ 2.23.0: phrase-aware wrap — the way a designer cuts captions by hand: break at a comma or
# before «and / but / if / to / that…», never end a line on «the / my / to…» (build_groups glue),
# never leave one word of a sentence alone on the next line, let a line run a few chars past
# Max chars rather than split a phrase. A small cost search instead of the old greedy fill.
_PW_DEF = {
    "on": True, "overflow": 6,
    "strong": {"en": ["and", "but", "or", "if", "when", "because", "so", "that", "where", "why",
                      "while", "than", "without", "until", "unless", "which", "who", "what", "how",
                      "then", "just", "every", "not"]},
    "weak": {"en": ["to", "in", "on", "at", "for", "with", "from", "by", "into", "about", "through",
                    "of", "over", "under", "after", "before", "like", "is", "are", "was", "were",
                    "am", "be", "been", "has", "have", "had", "will", "would", "can", "could",
                    "do", "does", "did", "doesn't", "don't", "didn't", "can't", "won't", "isn't",
                    "aren't", "wasn't", "looks", "feel", "feels"]},
    "no_end": {"en": ["i", "you", "he", "she", "we", "they", "i'm", "you're", "he's", "she's", "it's",
                      "we're", "they're", "i've", "you've", "we've", "i'll", "you'll", "his", "her",
                      "their", "our", "its", "this", "these", "those", "very", "really", "so"]},
    "breath": 0.2, "caption_pause": 0.3,
    # 2.23.4: a verb and its particle stay on one line («give out», «holds on», «locks up»); every form of the verb counts
    "phrasal": {"en": ["give out", "give up", "give in", "hold on", "hold up", "lock up", "back up", "act up", "pick up",
                       "show up", "wake up", "get up", "get out", "get back", "get in", "get on", "get off", "get over",
                       "go on", "go out", "go back", "go down", "go up", "come back", "come on", "come out", "come up",
                       "slow down", "calm down", "sit down", "lie down", "stand down", "stand up", "break down", "burn out",
                       "work out", "figure out", "find out", "check out", "try out", "turn on", "turn off", "turn around",
                       "keep up", "keep on", "let go", "let down", "loosen up", "open up", "warm up", "cool down", "set up",
                       "sign up", "step up", "fall apart", "fall asleep", "run out", "put on", "put off", "take off", "take on",
                       "carry on", "move on", "hang on", "kick in", "build up", "stay up", "fit in"]},
}
_PW_IRREG = {"give": ["gave", "given"], "hold": ["held"], "get": ["got", "gotten"], "go": ["went", "gone", "goes"],
             "come": ["came"], "sit": ["sat"], "lie": ["lay", "lain", "lying"], "stand": ["stood"], "break": ["broke", "broken"],
             "burn": ["burnt"], "find": ["found"], "keep": ["kept"], "let": [], "set": [], "fall": ["fell", "fallen"],
             "run": ["ran"], "put": [], "take": ["took", "taken"], "hang": ["hung"], "build": ["built"], "fit": [],
             "wake": ["woke", "woken"], "show": ["shown"], "step": ["stepped"], "stop": ["stopped"]}


def _pw_phrasal(cfg, lang):
    """{(verb form, particle)} from the «verb particle» list: give/gives/gave/given/giving + out…"""
    out = set()
    for ph in ((cfg.get("phrasal") or {}).get(lang) or []):
        p = str(ph).lower().split()
        if len(p) != 2:
            continue
        v, part = p
        forms = {v, v + "s", v + "es", v + "ed", v + "d", v + "ing", v[:-1] + "ing" if v.endswith("e") else v,
                 (v + v[-1] + "ing") if len(v) <= 4 and v[-1] not in "aeiouwy" else v} | set(_PW_IRREG.get(v, []))
        for f in forms:
            out.add((f, part))
    return out


_PW_NUMWORDS = set("one two three four five six seven eight nine ten eleven twelve fifteen twenty thirty forty fifty sixty hundred".split())


def _pw_cfg(rules):
    c = dict(_PW_DEF)
    c.update((rules or {}).get("phrase_wrap") or {})
    return c


def _pw_low(w):
    return re.sub(r"[^\w'’]", "", str(w.get("otext") or w.get("text") or "").lower()).replace("’", "'")


def _phrase_wrap(groups, lim, max_lines, rules, lang="en"):
    """groups (atomic word runs) of ONE phrase -> chunks: [[line_of_groups, …], …].

    Lines: ≤ lim chars, up to lim+overflow when that keeps a phrase whole. Every break is priced:
    after a comma or a short breath 0, before a strong word (and, but, if…) 0.5, before a weak one
    (to, is…) 1, anywhere else 3; a line ending on «I / you're / it's…» costs more. A word torn off
    alone onto a line, or a sentence's last word alone on screen, costs a lot. Captions (≤ max_lines
    lines) and their lines are chosen together, at the lowest total cost."""
    cfg = _pw_cfg(rules)
    strong = set((cfg.get("strong") or {}).get(lang, []) or [])
    weak = set((cfg.get("weak") or {}).get(lang, []) or [])
    noend = set((cfg.get("no_end") or {}).get(lang, []) or [])
    breath = float(cfg.get("breath", 0.2) or 0.2)            # a short pause → a good place for a new LINE
    cap_pause = float(cfg.get("caption_pause", 0.3) or 0.3)   # a longer one → a new CAPTION
    K_SHORT, K_LONG = float(cfg.get("short_pause_cost", 1.5)), float(cfg.get("long_pause_cost", 3.0))
    K_IN = float(cfg.get("pause_in_line_cost", 1.0))
    units = set(str(u).lower() for u in ((rules or {}).get("units") or []))
    phrasal = _pw_phrasal(cfg, lang)
    hard = lim + max(0, int(cfg.get("overflow", 6) or 0))
    ml = max(1, int(max_lines))
    K_LINE, K_CAP = float(cfg.get("line_cost", 1.0)), float(cfg.get("caption_cost", 0.5))
    K_OVER, K_CAPBP = float(cfg.get("over_cost", 3.0)), float(cfg.get("caption_break", 2.0))
    n = len(groups)
    if n == 0:
        return []
    glen = [sum(len(w["text"]) for w in g) + len(g) - 1 for g in groups]
    gwords = [len(g) for g in groups]
    nwords = sum(gwords)

    def gap(k):   # the pause before group k, s
        try:
            return float(groups[k][0]["start"]) - float(groups[k - 1][-1]["end"])
        except (KeyError, TypeError, ValueError):
            return 0.0

    def capc(k):   # 2.23.2: the extra price of a CAPTION break (vs a line break) before group k
        g = gap(k)
        return 0.0 if g >= cap_pause else (K_SHORT * (0.5 if groups[k - 1][-1].get("comma") else 1.0))

    def bp(k):   # cost of a break before group k
        a, b = groups[k - 1][-1], groups[k][0]
        if a.get("comma") or gap(k) >= breath:
            c = 0.0
        else:
            nb = _pw_low(b)
            c = 0.5 if nb in strong else 1.0 if nb in weak else 3.0
        la = _pw_low(a)
        if la in noend or la in strong:
            c += 4.0                              # a line never ends on «I / you're / if / and…»
        if (la, _pw_low(b)) in phrasal:
            c += 15.0                             # 2.23.4: «give | out» — a verb and its particle stay together
        if la in _PW_NUMWORDS and _pw_low(b) in units:
            c += 8.0                              # «seven | min» stays together like «7 min»
        return c

    forced = [groups[k][-1].get("brk") == "nl" for k in range(n)]   # ↵ the designer's line break after group k
    INF = float("inf")
    _lc = {}

    def line_cost(i, j):   # one line of groups i..j-1 (no break cost)
        key = (i, j)
        if key in _lc:
            return _lc[key]
        L = sum(glen[i:j]) + (j - i - 1)
        if (j - i > 1 and L > hard) or any(forced[x] for x in range(i, j - 1)):
            c = INF
        else:
            c = K_LINE + max(0, L - lim) * K_OVER
            for x in range(i + 1, j):   # 2.23.2: words said across a pause don't share a line
                gx = gap(x)
                c += K_LONG if gx >= cap_pause else K_IN if gx >= breath else 0.0
            w = sum(gwords[i:j])
            alone = (i == 0 or gap(i) >= breath) and (j == n or gap(j) >= breath)   # said on its own, between pauses: «Never,» «gone.»
            if w == 1 and nwords > 1 and not alone:
                c += 12.0 if j == n else 5.0   # a word torn off alone onto its own line (the sentence's last: never)
            elif L < 7 and nwords > 1 and not alone:
                c += 2.0
        _lc[key] = c
        return c

    def cap_best(i, j):   # the best split of groups i..j-1 into ≤ ml lines
        # small: a caption has at most ml lines → try every split (ml is 1..4)
        res = (INF, None)

        def rec(start, k, acc, cuts):
            nonlocal res
            if acc >= res[0]:
                return
            for e in range(start + 1, j + 1):
                c = line_cost(start, e)
                if c == INF:
                    if e - start > 1:
                        break
                    continue
                c2 = acc + c + ((bp(start) + (K_LONG if gap(start) >= cap_pause else 0.0)) if start > i else 0.0)
                if e == j:
                    if c2 < res[0]:
                        res = (c2, cuts + [(start, e)])
                elif k + 1 < ml:
                    rec(e, k + 1, c2, cuts + [(start, e)])
        rec(i, 0, 0.0, [])
        return res

    best = [INF] * (n + 1); back = [None] * (n + 1); best[0] = 0.0
    for j in range(1, n + 1):
        for i in range(j - 1, -1, -1):
            if sum(glen[i:j]) + (j - i - 1) > hard * ml + ml:
                break
            if best[i] == INF or (i > 0 and forced[i - 1]):   # 2.23.1: a designer's ↵ is a line break INSIDE one caption
                continue
            c, cuts = cap_best(i, j)
            if cuts is None:
                continue
            c += best[i] + K_CAP + ((bp(i) * K_CAPBP + capc(i)) if i > 0 else 0.0)
            if j == n and i > 0 and sum(gwords[i:j]) == 1 and gap(i) < breath:
                c += 6.0                          # the sentence's last word alone on screen
            if c < best[j]:
                best[j] = c; back[j] = (i, cuts)
    if best[n] == INF:   # can't happen (single groups always fit), but never lose words
        return [[[g] for g in groups]]
    out, j = [], n
    while j > 0:
        i, cuts = back[j]
        out.append([groups[a:b] for a, b in cuts]); j = i
    return list(reversed(out))


def build_events(words, limit, text_case="uppercase", replacements=None,
                 pause_gap=0.5, max_lines=2, wrap_mode="chars", lang="en", rules=None,
                 cuts=None, punctuation=False, cut_finish=False):
    """Group a flat list of {text,start,end} words into karaoke events.

    Each event = a visible 1-2 line chunk + the index of the currently active word.

    Chunks respect natural boundaries so a caption never mixes the tail of one
    sentence with the head of the next: a new phrase starts after sentence-ending
    punctuation (. ! ?) OR after a speech pause longer than `pause_gap` seconds.
    Within a phrase, words wrap to <= max_chars lines, grouped into <= 2-line chunks.
    """
    replacements = replacements or {}
    if rules is None:
        rules = load_rules()
    clean = []
    for w in words:
        raw = _word_text(w).strip()
        ends_sentence = _is_sentence_end(raw)
        text = _clean_display(raw, punctuation)
        for old, new in replacements.items():
            text = re.sub(r"\b" + re.escape(old) + r"\b", new, text, flags=re.IGNORECASE)
        typed = text   # 2.21: the word as typed, for an accent whose case is «as typed» (Aa)
        if text_case == "uppercase":
            text = text.upper()
        elif text_case == "lowercase":
            text = text.lower()
        if text:
            clean.append({"text": text, **({"otext": typed} if typed != text else {}), "start": float(w["start"]), "end": float(w["end"]),
                          "ends_sentence": ends_sentence, "brk": w.get("brk"),
                          **({"comma": True} if raw[-1:] in ",;:" else {}),   # ¶ 2.23.0: a good place to break
                          **({"_i": w["_i"]} if "_i" in w else {}),   # ✨ 2.24.0: the source word's index (capfix)
                          **({"speaker": w["speaker"]} if w.get("speaker") else {}),   # 💬 2.34.0: whose bubble
                          "accent": (w.get("accent") or False),   # ✦ True / "a1" / "a2"…: which accent
                          "paint": w.get("paint") or None,  # 🎨 a paint of the video palette (colour [+ stroke])
                          **{k_: w[k_] for k_ in ("fx", "fx2", "fxa", "fxs", "fxf", "fxo", "fxc") if w.get(k_) is not None},   # ✦ a word effect (move, look, strength, speed, frame rate, once, marker colour)
                          **({"cend": float(w["cend"])} if w.get("cend") is not None else {}),   # ⇥ the designer set where this caption ends
                          **({"title": str(w["title"])} if w.get("title") else {})})   # ▤ 2.20: the words of a caption marked as a title

    if not clean:
        return []

    # 0) Merge dash-joined fragments into one word (e.g. PT "segunda-feira", or STT giving
    #    "12-" "3-" "30" → "12-3-30", "2-" "minut" → "2-minut") so a dash never gets a stray
    #    space around it and a hyphenated compound never splits across a line. Covers ASCII
    #    hyphen plus en/em dash and minus sign, which STT engines sometimes emit.
    _DASHES = "-‐‑‒–—−"  # - ‐ ‑ ‒ – — −
    def _dash_end(t):   return bool(t) and t[-1] in _DASHES
    def _dash_start(t): return bool(t) and t[0] in _DASHES
    merged = []
    for w in clean:
        if merged and (_dash_end(merged[-1]["text"]) or _dash_start(w["text"]) or all(c in _DASHES for c in w["text"])):
            merged[-1]["text"] += w["text"]
            merged[-1]["end"] = w["end"]
            merged[-1]["ends_sentence"] = w["ends_sentence"]
            merged[-1]["brk"] = w.get("brk")
            merged[-1].pop("comma", None)
            if "_i" in w:
                merged[-1]["_i2"] = w["_i"]   # ✨ the last source word of a dash-merged word
            if w.get("comma"):
                merged[-1]["comma"] = True
            merged[-1]["accent"] = merged[-1].get("accent") or w.get("accent") or False
            merged[-1]["paint"] = merged[-1].get("paint") or w.get("paint")
            if merged[-1].get("fx") is None and w.get("fx") is not None:
                merged[-1]["fx"] = w.get("fx")
        else:
            merged.append(w)
    clean = merged

    # 1) MANUAL layout (the user's own line/chunk breaks) takes priority when present;
    #    otherwise fall back to automatic phrase + max-chars wrapping.
    chunks = []
    manual_layout = any(w.get("brk") in ("line", "chunk") for w in clean)  # only legacy explicit layout; "soft" stays auto-wrapped
    if manual_layout:
        lines, line = [], []
        for w in clean:
            line.append(w)
            if w.get("brk") == "line":
                lines.append(line); line = []
            elif w.get("brk") == "chunk":
                lines.append(line); line = []; chunks.append(lines); lines = []
        if line:
            lines.append(line)
        if lines:
            chunks.append(lines)
    else:
        cut_list = sorted(float(c) for c in (cuts or []))

        def _cut_between(a_start, b_start):   # a scene cut falls between two words -> new caption
            return any(a_start < c <= b_start for c in cut_list)

        def _cut_in(a_start, b_start):
            for c in cut_list:
                if a_start < c <= b_start:
                    return c
            return None

        LEAD = 0.6   # a word that starts this close BEFORE a cut is the new shot's first word (J-cut / sloppy word timing)
        phrases, cur = [], []
        for w in clean:
            if cur and (cur[-1].get("title") or w.get("title")):   # ▤ a title is one caption: never split inside, always apart from the rest
                if cur[-1].get("title") != w.get("title"):
                    phrases.append(cur)
                    cur = []
                cur.append(w)
                continue
            if cur:
                prev = cur[-1]
                other = (prev["ends_sentence"] or prev.get("brk") == "soft" or (w["start"] - prev["end"]) > pause_gap)
                c = None if other else _cut_in(prev["start"], w["start"])
                if prev.get("brk") != "join" and (other or c is not None):   # "join" = the designer merged across it
                    if not other and c - prev["start"] < LEAD and len(cur) == 1:
                        pass                       # ✂ the lone first word stays with the words after the cut
                    elif not other and c - prev["start"] < 0.25 and prev["end"] > c:
                        phrases.append(cur[:-1])   # the word straddling the cut goes over to the new shot
                        cur = [prev]
                    else:
                        phrases.append(cur)
                        cur = []
            cur.append(w)
        if cur:
            phrases.append(cur)
        lim = max(1, int(limit))
        for phrase in phrases:
            # Build atomic groups first (keep_together / numbers / dates / stopwords),
            # then wrap by GROUPS so a glued unit never breaks across a line or caption.
            if wrap_mode == "one":   # ◆ 2.33.0: one word on screen, nothing is kept together (= JS buildEvents)
                chunks += [[phrase]] if phrase[0].get("title") else [[[w]] for w in phrase]
                continue
            groups = build_groups(phrase, rules, lang=lang, pause_gap=pause_gap)
            # ↵ a designer's line break wins over keep-together glue: split the group there
            _g2 = []
            for g in groups:
                cur_g = []
                for w in g:
                    cur_g.append(w)
                    if w.get("brk") == "nl":
                        _g2.append(cur_g)
                        cur_g = []
                if cur_g:
                    _g2.append(cur_g)
            groups = _g2
            # ⤒ «glue» (2.2.10): the designer joined two lines — a word with brk="glue" keeps the next
            # word on ITS line (one group, so the auto-wrap never splits them; a long glued line may
            # run past Max chars — shrink-to-fit still keeps it inside the frame)
            _g3 = []
            for g in groups:
                if _g3 and _g3[-1][-1].get("brk") == "glue":
                    _g3[-1] = _g3[-1] + g
                else:
                    _g3.append(g)
            groups = _g3
            glines = []   # lines as lists OF groups
            if wrap_mode == "words":          # wrap by WORD count per line
                line, count = [], 0
                for g in groups:
                    gw = len(g)
                    if line and count + gw > lim:
                        glines.append(line)
                        line, count = [], 0
                    line.append(g)
                    count += gw
                    if g[-1].get("brk") == "nl":      # ↵ the designer's own line break inside the caption
                        glines.append(line)
                        line, count = [], 0
                if line:
                    glines.append(line)
            elif _pw_cfg(rules).get("on", True) and not phrase[0].get("title"):   # ¶ 2.23.0: wrap by phrases
                for ch in _phrase_wrap(groups, lim, max_lines, rules, lang):
                    chunks.append([[w for g in ln for w in g] for ln in ch])
                continue
            else:                             # wrap by CHARS (default — guarantees width fit)
                line, line_chars = [], 0
                for g in groups:
                    glen = sum(len(w["text"]) for w in g) + (len(g) - 1)
                    space_len = 1 if line else 0
                    if line and line_chars + space_len + glen > lim:
                        glines.append(line)
                        line, line_chars = [], 0
                        space_len = 0
                    line.append(g)
                    line_chars += space_len + glen
                    if g[-1].get("brk") == "nl":      # ↵ the designer's own line break inside the caption
                        glines.append(line)
                        line, line_chars = [], 0
                if line:
                    glines.append(line)
            # widow control: avoid a final line with fewer than N words
            minw = int((rules or {}).get("min_last_line_words", 0) or 0)
            while (minw > 1 and len(glines) > 1
                   and sum(len(g) for g in glines[-1]) < minw and len(glines[-2]) > 1):
                glines[-1].insert(0, glines[-2].pop())
            lines = [[w for g in line for w in g] for line in glines]   # flatten groups -> words
            step = max(1, len(lines)) if phrase[0].get("title") else max(1, int(max_lines))   # ▤ a title: all its lines at once
            for j in range(0, len(lines), step):
                chunks.append(lines[j:j + step])

    events = []
    for chunk in chunks:
        all_words = [w for line in chunk for w in line]
        if not all_words:
            continue
        chunk_end = all_words[-1]["end"]
        if all_words[0].get("title"):   # ▤ one event, every word on screen from the first one (no karaoke, no word by word)
            events.append({"start": all_words[0]["start"], "end": max(chunk_end, all_words[0]["start"] + 0.1), "lines": chunk,
                           "active_word_index": len(all_words) - 1, "manual": manual_layout, "title": all_words[0]["title"]})
            continue
        for i, w in enumerate(all_words):
            start_time = w["start"]
            end_time = all_words[i + 1]["start"] if i + 1 < len(all_words) else chunk_end
            if end_time <= start_time:  # guard: Whisper hallucinated negative duration
                end_time = start_time + 0.1
            events.append({"start": start_time, "end": end_time,
                           "lines": chunk, "active_word_index": i, "manual": manual_layout})

    # Timestamp normalization. A caption bridges a SHORT pause (so it doesn't flicker
    # between words), but over a LONG silence it disappears instead of lingering — no
    # captions hanging on screen while nobody is speaking. HOLD_MAX = the longest gap we
    # bridge; longer gaps keep a short readable tail, then go blank until the next speech.
    HOLD_MAX = 1.5   # bridge normal in-scene speech pauses (breath/beat); blank only true dead air
    TAIL = 0.4
    for i in range(len(events) - 1):
        nxt = events[i + 1]["start"]
        natural_end = events[i]["end"]
        gap = nxt - natural_end
        if gap <= HOLD_MAX:
            events[i]["end"] = nxt                       # bridge the short pause
        else:
            events[i]["end"] = min(nxt, natural_end + TAIL)   # brief tail, then blank over the silence
        if events[i]["end"] <= events[i]["start"]:
            events[i]["end"] = events[i]["start"] + 0.1

    # The LAST event is skipped by the loop above (no "next"). Transcribers frequently stretch
    # the final word's end all the way to the end of the audio, so the last caption freezes over
    # trailing footage / the packshot. Cap it to a readable tail after its last word starts; a
    # real scene cut (below) can trim it further.
    if events:
        L = events[-1]
        L["_nat_end"] = L["end"]       # build_timeline re-bridges it to the NEXT region's first caption
        if not L.get("title"):         # ▤ a title is on screen all the time its words are said (and then its tail)
            L["end"] = min(L["end"], L["start"] + HOLD_MAX)
        if L["end"] <= L["start"]:
            L["end"] = L["start"] + 0.4

    # Clamp a caption's end to the next scene cut so a frozen caption never lingers
    # over the next shot (the post-cut words already start a fresh caption above).
    if cuts:
        cl = sorted(float(c) for c in cuts)
        _first = lambda ev: (ev["lines"][0][0]["start"] if ev.get("lines") and ev["lines"][0] else None)
        for k, e in enumerate(events):
            # a caption the designer merged ACROSS a cut (brk "join") stays on through it: the next
            # event is the same caption, so its words must not blink off at the cut
            if k + 1 < len(events) and _first(events[k + 1]) is not None and _first(events[k + 1]) == _first(e):
                continue
            if e.get("title"):                         # ▤ a title stays on through the scene cuts inside it
                continue
            for c in cl:
                if e["start"] < c < e["end"]:
                    x = None
                    if cut_finish:   # ✂ 2.36.0: the last word gets its time
                        w_ = e["lines"][-1][-1]
                        x = over_cut(e["start"], float(w_["end"]), c, float(events[k + 1]["start"]) if k + 1 < len(events) else 1e9)
                    e["end"] = c if x is None else x
                    if x is not None and x > c + 0.01:
                        e["soft_out"] = True
                    break
    # ✂ a caption whose first word starts just before a cut switches ON the cut (not a few frames
    # early over the old shot); the caption before it ends there too
    if cuts:
        cl2 = sorted(float(c) for c in cuts)
        _fw = lambda ev: (ev["lines"][0][0]["start"] if ev.get("lines") and ev["lines"][0] else None)
        for k, e in enumerate(events):
            if k > 0 and _fw(events[k - 1]) == _fw(e):
                continue                               # not the caption's first event
            for c in cl2:
                if e["start"] < c < min(e["end"], e["start"] + LEAD_CUT):
                    e["start"] = c
                    if k > 0 and events[k - 1]["end"] > c - 0.5:
                        events[k - 1]["end"] = min(events[k - 1]["end"], c) if events[k - 1]["end"] > c else c
                    break
    # ⇥ a caption end set by hand on the timeline (its last word carries "cend"): the caption's last
    # event ends exactly there — shorter than the auto bridge, or longer up to the next caption
    _f0 = lambda ev: (ev["lines"][0][0]["start"] if ev.get("lines") and ev["lines"][0] else None)
    for k, e in enumerate(events):
        nxt = events[k + 1] if k + 1 < len(events) else None
        if nxt is not None and _f0(nxt) == _f0(e):
            continue                                   # not the caption's last event
        lw = e["lines"][-1][-1] if e.get("lines") and e["lines"][-1] else None
        ce = lw.get("cend") if lw else None
        if ce is None:
            continue
        hi = float(nxt["start"]) if nxt is not None else float(ce)
        e["end"] = max(e["start"] + 0.04, min(float(ce), hi))
        e.pop("_nat_end", None)
    return events


# Bold-ish fallbacks tried (in order) when the requested font isn't found, so we
# never silently drop to the tiny non-scalable PIL bitmap default.
_FALLBACK_FONTS = [
    "/System/Library/Fonts/Supplemental/Arial Black.ttf",
    "/System/Library/Fonts/Supplemental/Arial Bold.ttf",
    "/System/Library/Fonts/HelveticaNeue.ttc",
    "/System/Library/Fonts/Helvetica.ttc",
    "/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf",
    "/usr/share/fonts/truetype/liberation/LiberationSans-Bold.ttf",
]


def load_font(font_path, size):
    """Always return a *scalable* font of the requested size.

    The old behaviour fell back to ImageFont.load_default(), a fixed ~10px bitmap
    that ignores `size` -> microscopic captions. We instead try the requested font,
    then known system fonts, then a size-aware default.
    """
    if font_path:
        try:
            return ImageFont.truetype(font_path, size)
        except (IOError, OSError):
            pass
    for fb in _FALLBACK_FONTS:
        if os.path.exists(fb):
            try:
                return ImageFont.truetype(fb, size)
            except (IOError, OSError):
                continue
    try:  # Pillow >= 10.1 supports a sized default
        return ImageFont.load_default(size=size)
    except TypeError:
        return ImageFont.load_default()


def _linear_gradient(w, h, c0, c1, direction="vertical"):
    """A w×h RGBA linear gradient from c0 to c1. direction: vertical | horizontal | diag."""
    w = max(1, int(w)); h = max(1, int(h))
    n = 256
    ramp = Image.new("RGBA", (1, n))
    c0 = tuple(c0); c1 = tuple(c1)
    for i in range(n):
        t = i / (n - 1)
        ramp.putpixel((0, i), tuple(int(round(c0[k] * (1 - t) + c1[k] * t)) for k in range(4)))
    if direction == "horizontal":
        return ramp.rotate(90, expand=True).resize((w, h))
    if direction == "diag":
        d = int(max(w, h) * 1.5)
        g = ramp.resize((d, d)).rotate(45, expand=True)
        gx = (g.width - w) // 2; gy = (g.height - h) // 2
        return g.crop((gx, gy, gx + w, gy + h))
    return ramp.resize((w, h))   # vertical (top -> bottom)


# ▤ 2.4.0 headlines: a title with a look — every line is its own element (pill / bar / condensed),
# with a role (hero = bigger + accent, mid, small) and *words* in the accent colour. = web/js/16_headlines.js
HL_ROLE = {"hero": 1.2, "mid": 1.0, "small": 0.74}


def hl_role(preset, roles, i, n):
    r = (roles or {}).get(str(i))
    if r in HL_ROLE:
        return r
    if preset == "pills" and n >= 2:
        return "hero" if i == 1 else ("small" if i >= 2 else "mid")
    return "mid"


def hl_words(line):
    """'a *b c* d' → [("a", False), ("b", True), ("c", True), ("d", False)]"""
    out = []
    for k, part in enumerate(line.split("*")):
        out += [(w, k % 2 == 1) for w in part.split()]
    return out


def hl_line(hl, i):
    """2.17 · one line's own look: {font_name, k (size × the title size), color, plate, case}; {} = as the title."""
    return ((hl or {}).get("lines") or {}).get(str(i)) or {}


def _hl_case(s, case):
    case = (case or "").lower()
    return s.upper() if case == "uppercase" else (s.lower() if case == "lowercase" else s)


def headline_layout(text, width, height, font_path, cfg):
    hl = cfg.get("hl") or {}
    preset = hl.get("preset") or "pills"
    base = float(cfg.get("size", 66))
    case = (cfg.get("case") or "").lower()
    src = str(text or "").replace("\r", "")
    paras = [p for p in src.split("\n") if hl_words(p)]
    max_w = float(cfg.get("max_width", 0.9)) * width
    boxed = preset in ("pills", "bars")
    rows = []
    for i, para in enumerate(paras):
        L = hl_line(hl, i)
        para = _hl_case(para, L.get("case") or case)
        role = hl_role(preset, hl.get("roles"), i, len(paras))
        size = int(round(base * (float(L["k"]) if L.get("k") else HL_ROLE[role])))
        from engine import styles as _st   # lazy: styles doesn't import us
        fp = (_st.resolve_font(L["font_name"]) or font_path) if L.get("font_name") else font_path
        fp = _st.resolve_font(_st.font_for_text(fp, para + " " + para.upper())) or fp   # 🔤 2.22.14: a font that has the letters
        f = load_font(fp, size)
        pad = size * 0.42 if boxed else 0.0
        cur = []
        for wd in hl_words(para) + [None]:
            if wd is not None and (not cur or f.getlength(" ".join(w for w, _ in cur + [wd])) + 2 * pad <= max_w):
                cur.append(wd)
                continue
            line = " ".join(w for w, _ in cur)
            rows.append({"src": i, "role": role, "size": size, "words": cur, "w": f.getlength(line) + 2 * pad, "pad": pad, "fp": fp, "L": L,
                         "h": size * (1.42 if boxed else (1.25 if preset == "disclaimer" else 1.08)), "cap": -f.getbbox("H", anchor="ls")[1]})
            cur = [wd]
    gap = base * {"pills": 0.08, "bars": 0.14}.get(preset, 0.02)
    total = sum(r["h"] for r in rows) + gap * max(0, len(rows) - 1)
    y = float(cfg.get("y", 0.22)) * height - total / 2
    cx = float(cfg["x"] if cfg.get("x") not in (None, "") else 0.5) * width
    la = (cfg.get("line_align") or "center").lower()     # 2.17: the lines to the left / right edge of the block
    bw = max([r["w"] for r in rows] or [0])
    for r in rows:
        r["x"] = cx - bw / 2 if la == "left" else (cx + bw / 2 - r["w"] if la == "right" else cx - r["w"] / 2)
        r["y"] = y
        y += r["h"] + gap
    for r in rows:   # 2.19: a line moved by hand (Shift + drag on the frame), in frame px
        r["x"] += float(r["L"].get("dx") or 0)
        r["y"] += float(r["L"].get("dy") or 0)
    return preset, rows


def _rgba(c, d):
    return tuple(int(v) for v in list(c)[:3]) + (255,) if c else d


def render_headline_look(text, width, height, font_path, cfg, only=None):
    """only = the index of one line (its rows): that line alone, where it stands in the whole title (title motion «Lines»)."""
    preset, rows = headline_layout(text, width, height, font_path, cfg)
    hl = cfg.get("hl") or {}
    acc = tuple((hl.get("accent") or [22, 200, 40])[:3]) + (255,)
    boxed = preset in ("pills", "bars")
    ink_c = _rgba(hl.get("ink"), (17, 17, 20, 255) if boxed else (255, 255, 255, 255))   # 2.17: the text colour of the look
    plate_c = _rgba(hl.get("plate"), (255, 255, 255, 255))
    shade = Image.new("RGBA", (width, height), (0, 0, 0, 0))
    boxes = Image.new("RGBA", (width, height), (0, 0, 0, 0))
    ink = Image.new("RGBA", (width, height), (0, 0, 0, 0))
    tshade = Image.new("RGBA", (width, height), (0, 0, 0, 0))   # 2.19: the text shadows lie OVER the plates (= the canvas preview)
    main = (shade, boxes, ink, tshade)
    for r in rows:
        if only is not None and r["src"] != only:
            continue
        rot = float((r.get("L") or {}).get("rot") or 0)   # 2.19: a line tilted by hand (R + drag): drawn apart, turned around its middle
        lay = tuple(Image.new("RGBA", (width, height), (0, 0, 0, 0)) for _ in range(4)) if abs(rot) > 0.01 else main
        ds, db, di, dt = (ImageDraw.Draw(x) for x in lay)
        f = load_font(r.get("fp", font_path), r["size"])
        base_y = r["y"] + r["h"] / 2 + r["cap"] / 2
        hero = r["role"] == "hero"
        L = r.get("L") or {}
        lc = _rgba(L.get("color"), None)
        lp = _rgba(L.get("plate"), None)
        kc = (lc or ink_c) if (lp and lp[:3] == acc[:3]) else acc   # *words* on a plate of the accent colour: the text colour, or they'd vanish
        if boxed or lp:
            if boxed:
                rad = r["h"] / 2 if preset == "pills" else r["size"] * 0.14
                rect = [r["x"], r["y"], r["x"] + r["w"], r["y"] + r["h"]]
            else:   # a line of its own on a plate (Condensed / Disclaimer)
                px, py = r["size"] * 0.3, r["size"] * 0.08
                rad = r["size"] * 0.14
                rect = [r["x"] - px, r["y"] - py, r["x"] + r["w"] + px, r["y"] + r["h"] + py]
            db.rounded_rectangle(rect, radius=int(rad), fill=lp or (acc if hero else plate_c))
            off = r["size"] * 0.06
            ds.rounded_rectangle([rect[0], rect[1] + off, rect[2], rect[3] + off], radius=int(rad), fill=(0, 0, 0, 75))
        x0 = r["x"] + r["pad"]
        prefix = ""
        for w, key in r["words"]:
            x = x0 + f.getlength(prefix)
            prefix += w + " "
            if boxed:
                col = (lc or (255, 255, 255, 255)) if hero else (kc if key else (lc or ink_c))
            else:
                col = kc if key else (lc or (acc if hero else ink_c))
                dt.text((x, base_y + r["size"] * 0.05), w, font=f, fill=(0, 0, 0, 190), anchor="ls")
            di.text((x, base_y), w, font=f, fill=col, anchor="ls")
        if lay is not main:
            pv = (r["x"] + r["w"] / 2, r["y"] + r["h"] / 2)
            for m, x in zip(main, lay):
                m.alpha_composite(x.rotate(-rot, resample=Image.BICUBIC, center=pv))
    blur = float(cfg.get("size", 66)) * (0.12 if boxed else 0.07)
    img = shade.filter(ImageFilter.GaussianBlur(blur))
    img.alpha_composite(boxes)
    if tshade.getbbox():
        img.alpha_composite(tshade.filter(ImageFilter.GaussianBlur(blur)))
    img.alpha_composite(ink)
    ang = float(cfg.get("angle", 0) or 0)
    if abs(ang) > 0.01 and rows:
        cy = (rows[0]["y"] + rows[-1]["y"] + rows[-1]["h"]) / 2
        img = img.rotate(-ang, resample=Image.BICUBIC, center=(rows[0]["x"] + rows[0]["w"] / 2, cy))
    return img


# 🎬 2.19 · title motion: how a part of a title comes in / goes out. = web/js/16_headlines.js titleMotion()
TITLE_STAGGER = 0.12   # «Lines»: each next line starts this much later


def _ease(p):
    return 1 - (1 - p) ** 3


def _back(p):
    c = 1.70158
    q = p - 1
    return 1 + (c + 1) * q ** 3 + c * q ** 2


def motion_state(kind, p, height):
    """(alpha, dy px, scale) of a part at progress p (0 = not there yet / gone, 1 = in place)."""
    p = max(0.0, min(1.0, p))
    if kind == "fade":
        return p, 0.0, 1.0
    if kind in ("up", "lines"):           # comes up from below / leaves downwards
        return p, (1 - _ease(p)) * 0.045 * height, 1.0
    if kind == "down":                    # comes down from above / leaves upwards
        return p, -(1 - _ease(p)) * 0.045 * height, 1.0
    if kind == "pop":
        return min(1.0, p * 2.2), 0.0, 0.55 + 0.45 * _back(p)
    return 1.0, 0.0, 1.0


def title_motion(cfg, t, dur, n, height):
    """[(alpha, dy, scale)] for each of n parts at clip time t, or None when the title is not on screen."""
    lo = float(cfg["in"]) if cfg.get("in") is not None else 0.0
    hi = float(cfg["out"]) if cfg.get("out") is not None else float(dur)
    if t < lo or t > hi:
        return None
    m = cfg.get("motion") or {}
    kin, kout = m.get("in") or "", m.get("out") or ""
    d = min(float(m.get("d") or 0.35), max(0.05, (hi - lo) / 2.0))
    out = []
    for i in range(max(1, n)):
        st_ = TITLE_STAGGER * i if kin == "lines" else 0.0
        a, dy, s = 1.0, 0.0, 1.0
        if kin and t < lo + st_ + d:
            a, dy, s = motion_state(kin, (t - lo - st_) / d, height)
        if kout and t > hi - d:
            a2, dy2, s2 = motion_state({"up": "down", "down": "up"}.get(kout, kout), (hi - t) / d, height)
            a, dy, s = a * a2, dy + dy2, s * s2
        out.append((a, dy, s))
    return out


def title_parts(text, width, height, font_path, cfg):
    """[(image, (cx, cy))]: the whole title as one part, or each line apart for «Lines». The middle = the middle of its rows."""
    if not cfg.get("hl"):
        tmp = Image.new("RGBA", (width, height), (0, 0, 0, 0))
        render_headline_png(text, None, width, height, font_path, cfg, img_out=tmp)
        return [(tmp, (float(cfg.get("x", 0.5) if cfg.get("x") not in (None, "") else 0.5) * width, float(cfg.get("y", 0.18)) * height))]
    _, rows = headline_layout(text, width, height, font_path, cfg)
    if not rows:
        return []
    mid = lambda rs: ((min(r["x"] for r in rs) + max(r["x"] + r["w"] for r in rs)) / 2, (min(r["y"] for r in rs) + max(r["y"] + r["h"] for r in rs)) / 2)
    if ((cfg.get("motion") or {}).get("in")) != "lines":
        return [(render_headline_look(text, width, height, font_path, cfg), mid(rows))]
    srcs = sorted({r["src"] for r in rows})
    return [(render_headline_look(text, width, height, font_path, cfg, only=s), mid([r for r in rows if r["src"] == s])) for s in srcs]


def title_frame(parts, states, width, height):
    """One frame of a moving title: every part with its alpha, offset and scale (around its own middle)."""
    out = Image.new("RGBA", (width, height), (0, 0, 0, 0))
    for (img, (cx, cy)), (a, dy, s) in zip(parts, states):
        if a <= 0.002:
            continue
        box = img.getbbox()
        if not box:
            continue
        crop = img.crop(box)
        x, y = box[0], box[1]
        if abs(s - 1) > 0.002:
            nw, nh = max(1, int(round(crop.width * s))), max(1, int(round(crop.height * s)))
            crop = crop.resize((nw, nh), Image.LANCZOS)
            x, y = cx + (box[0] - cx) * s, cy + (box[1] - cy) * s
        if a < 0.999:
            crop.putalpha(crop.getchannel("A").point(lambda v, _a=a: int(v * _a)))
        out.alpha_composite(crop, (int(round(x)), int(round(y + dy))))   # alpha_composite takes ints only
    return out


def render_headline_png(text, filename, width, height, font_path, cfg, img_out=None):
    """Render a static TEXT overlay (a headline) to a full-frame transparent PNG.

    Unlike captions this is not word-timed: it's a fixed block of text the designer places
    once. Because it stays TEXT (not baked pixels), each language version can carry its own
    string — that's what makes headlines localizable.

    cfg: {size, color:[r,g,b,a], y (0..1 of height = centre of the block), align,
          stroke:{width,color}, plate:{enabled,color,pad_x,pad_y,border_radius},
          max_width (0..1 of width, for auto-wrap), line_spacing, case}
    """
    if cfg.get("hl"):
        im = render_headline_look(text, width, height, font_path, cfg)
        if img_out is not None:
            img_out.alpha_composite(im)
        else:
            im.save(filename)
        return
    img = Image.new("RGBA", (width, height), (0, 0, 0, 0))
    d = ImageDraw.Draw(img)
    size = int(cfg.get("size", 90))
    from engine import styles as _st
    font_path = _st.resolve_font(_st.font_for_text(font_path, str(text or "") + " " + str(text or "").upper())) or font_path   # 🔤 2.22.14
    font = load_font(font_path, size)
    col = tuple(cfg.get("color", [255, 255, 255, 255]))
    case = (cfg.get("case") or "").lower()
    txt = str(text or "")
    if case == "uppercase":
        txt = txt.upper()
    elif case == "lowercase":
        txt = txt.lower()
    if not txt.strip():
        (img_out.alpha_composite(img) if img_out is not None else img.save(filename))
        return
    # wrap: honour explicit newlines, then greedily fit each paragraph into max_width
    max_w = float(cfg.get("max_width", 0.86)) * width
    lines = []
    for para in txt.replace("\r", "").split("\n"):
        words, cur = para.split(), ""
        if not words:
            lines.append("")
            continue
        for w in words:
            cand = (cur + " " + w).strip()
            if cur and d.textlength(cand, font=font) > max_w:
                lines.append(cur)
                cur = w
            else:
                cur = cand
        if cur:
            lines.append(cur)
    asc, desc = font.getmetrics()
    lh = asc + desc
    sp = int(cfg.get("line_spacing", 8))
    total = len(lines) * lh + (len(lines) - 1) * sp
    top = int(float(cfg.get("y", 0.18)) * height - total / 2)
    widths = [d.textlength(ln, font=font) for ln in lines]
    align = (cfg.get("align") or "center").lower()
    # free horizontal placement: x = fraction of width for the block's CENTRE (set by dragging the
    # title on the preview). When absent, fall back to the align rule (backwards compatible).
    xc = cfg.get("x")
    xc = float(xc) if xc not in (None, "") else None

    la = (cfg.get("line_align") or "center").lower()   # 2.17: the lines to the left / right edge of the block (the old `align` still does nothing here)
    bw_ = max(widths) if widths else 0

    def line_x(w):
        if xc is not None:
            if la == "left":
                return int(xc * width - bw_ / 2)
            if la == "right":
                return int(xc * width + bw_ / 2 - w)
            return int(xc * width - w / 2)
        if align == "left":
            return int((width - max_w) / 2)
        if align == "right":
            return int(width - (width - max_w) / 2 - w)
        return int((width - w) / 2)

    plate = cfg.get("plate") or {}
    if plate.get("enabled"):
        px = int(plate.get("pad_x", 26)); py = int(plate.get("pad_y", 14))
        rad = int(plate.get("border_radius", 14))
        pc = tuple(plate.get("color", [0, 0, 0, 150]))
        bw = max(widths) if widths else 0
        x0 = line_x(bw) - px
        d.rounded_rectangle([x0, top - py, x0 + bw + px * 2, top + total + py], radius=rad, fill=pc)
    stroke = cfg.get("stroke") or {}
    sw = int(stroke.get("width", 0))
    sc = tuple(stroke.get("color", [0, 0, 0, 255]))
    # optional drop shadow / glow, same controls as captions
    sh = cfg.get("shadow") or {}
    if sh.get("enabled"):
        sx, sy = int(sh.get("offset_x", 0)), int(sh.get("offset_y", 8))
        blur = int(sh.get("glow_blur", 0))
        shc = tuple(sh.get("color", [0, 0, 0, 255]))
        sl = Image.new("RGBA", (width, height), (0, 0, 0, 0))
        sd = ImageDraw.Draw(sl)
        yy = top
        for ln, w in zip(lines, widths):
            xx = line_x(w)
            if sw > 0:
                sd.text((xx + sx, yy + sy), ln, font=font, fill=shc, stroke_width=sw, stroke_fill=shc)
            else:
                sd.text((xx + sx, yy + sy), ln, font=font, fill=shc)
            yy += lh + sp
        if blur > 0:
            sl = sl.filter(ImageFilter.GaussianBlur(blur))
        img.alpha_composite(sl)
    y = top
    for ln, w in zip(lines, widths):
        x = line_x(w)
        if sw > 0:
            d.text((x, y), ln, font=font, fill=col, stroke_width=sw, stroke_fill=sc)
        else:
            d.text((x, y), ln, font=font, fill=col)
        y += lh + sp
    # optional tilt, rotated around the title block's own centre (positive = clockwise, like the
    # canvas preview and the sticker overlays), so the title stays where it was placed
    ang = float(cfg.get("angle", 0) or 0)
    if abs(ang) > 0.01:
        bw = max(widths) if widths else 0
        cx = line_x(bw) + bw / 2.0
        cy = top + total / 2.0
        img = img.rotate(-ang, resample=Image.BICUBIC, center=(cx, cy))
    if img_out is not None:
        img_out.alpha_composite(img)
    else:
        img.save(filename)


CAP_COL_X = {"left": 1 / 6.0, "center": 0.5, "right": 5 / 6.0}


def caption_column(width, height, style_cfg, event=None):
    """▯ Where the 9:16 caption column sits in a non-vertical frame → (x0, column width), or None
    (a vertical frame, or cap_col = "full" = the old full-width behaviour). The column is a 9:16
    slice as tall as the frame; cap_x (0..1, its centre) fine-tunes it, clamped inside the frame.
    ▭ With a card (style["_card"] = {"x0", "w"}) the columns are the real side panels next to it,
    narrower when the panel is; cap_col "alt" = the captions take turns left / right (event["side"])."""
    if height >= width * 1.5:            # 9:16 / 2:3 — the frame IS the column
        return None
    style_cfg = style_cfg or {}
    mode = str(style_cfg.get("cap_col") or "center").lower()
    if mode == "full":
        return None
    side = mode
    if mode == "alt":
        side = str((event or {}).get("side") or "left")
    full = int(round(height * 9 / 16.0))
    card = style_cfg.get("_card")
    if isinstance(card, dict) and card.get("w"):
        x0c, wc = int(card.get("x0", 0)), int(card["w"])
        if side == "left":
            a, b = 0, x0c
        elif side == "right":
            a, b = x0c + wc, width
        else:
            a, b = x0c, x0c + wc
        pw = b - a
        if pw < 80:                        # no room on that side → over the card
            a, b, pw = x0c, x0c + wc, wc
        cw = int(min(full, pw))
        return int(math.floor(a + (pw - cw) / 2.0 + 0.5)), cw
    cw = full
    if cw >= width:
        return None
    cx = style_cfg.get("cap_x") if mode != "alt" else None
    try:
        cx = float(cx) if cx is not None and cx != "" else CAP_COL_X.get(side, 0.5)
    except (TypeError, ValueError):
        cx = CAP_COL_X.get(side, 0.5)
    if side == "center" and mode != "alt":   # 2.27.2 (Val: a size over 110 did nothing in 1:1 / 16:9): in the centre the text may use the whole frame
        cw = max(cw, min(width, int(math.floor(2 * min(cx, 1 - cx) * width + 0.5))))
    x0 = int(math.floor(cx * width - cw / 2.0 + 0.5))
    return max(0, min(width - cw, x0)), cw


def render_subtitle_png(event, filename, width, height, font_path, style_cfg, scale_factor=1.0,
                        draw_scrim=True, scrim_only=False, word_filter=None, text_only=False, anim=None, fx_t=None, pick=None, backdrop=True,
                        active_plate=False, plate_only=False, measure=False):
    """Render a single karaoke event to a transparent PNG (pixel-faithful to preview).

    `word_filter(idx, is_active) -> bool` picks WHICH words are drawn (positions are always
    computed from the full caption, so the layout never shifts). `text_only=True` skips the
    scrim / plate / word-plate and draws just the glyphs. Together they let the animated
    render split one caption into "everything except the new word" + "the new word alone",
    which is what makes Pop / Rise possible without re-implementing the whole layout.
    """
    ff.check_cancelled()   # 2.6.0: a moving caption is hundreds of these — ✕ Cancel stops between two frames
    if event.get("lyric"):   # 🎵 Lyrics mode: the words are already placed (engine/lyrics.py)
        if scrim_only:
            Image.new("RGBA", (width, height), (0, 0, 0, 0)).save(filename)
            return filename
        from . import lyrics as _ly
        return _ly.render_png(event, filename, width, height, style_cfg, scale_factor, word_filter=word_filter, anim=anim, fx_t=fx_t, pick=pick, backdrop=backdrop)
    if event.get("chat") and scrim_only is False and caption_column(width, height, style_cfg, event) is None:   # 💬 2.34.0
        from . import chat as _ch
        return width if measure else _ch.render_png(event, filename, width, height, font_path, style_cfg, scale_factor, t=(anim or {}).get("chat_t"))
    col = caption_column(width, height, style_cfg, event)
    if col is not None:
        # ▯ 2.2.7 · 16:9 / 1:1: the caption is laid out in a real 9:16 frame (same wrap, size, plates,
        # accents, karaoke as a vertical video) and that frame is scaled into a column — left / centre /
        # right of the picture (or anywhere by cap_x). Preview does the same on its canvas.
        x0, cw = col
        tmp = filename + ".col.png"
        inner = dict(style_cfg, cap_col="full")
        carded = isinstance((style_cfg or {}).get("_card"), dict)
        slim = int(round(height * 9 / 16.0))
        if cw > slim and not (style_cfg.get("plate") or {}).get("full_width"):   # draw no wider than the text needs (the result is the same, the PNG is 2-3 times smaller)
            need = render_subtitle_png(event, None, 1080, 1920, font_path, dict(style_cfg, cap_col="full"), scale_factor, measure=True) / 0.92 + 160
            w2 = min(cw, max(slim, int(math.ceil(need * height / 1920.0 / 2)) * 2))
            x0, cw = x0 + int(math.floor((cw - w2) / 2.0 + 0.5)), w2
        vw_in = max(200, int(round(cw * 1920.0 / height)))   # a narrower panel = a narrower 9:16-scale frame (it wraps more)
        band = None
        if not carded and cw < width and not text_only and (scrim_only or (draw_scrim and (style_cfg.get("scrim") or {}).get("enabled"))):
            # 2.27.2 (Val): the scrim goes across the whole frame, not only behind the caption's column
            render_subtitle_png(event, tmp, vw_in, 1920, font_path, inner, scale_factor, scrim_only=True)
            with Image.open(tmp) as _im:
                band = _im.convert("RGBA").crop((vw_in // 2, 0, vw_in // 2 + 1, 1920)).resize((width, height), Image.LANCZOS)
            if scrim_only:
                band.save(filename)
                os.remove(tmp)
                return filename
            draw_scrim = False
        render_subtitle_png(event, tmp, vw_in, 1920, font_path, inner, scale_factor, draw_scrim=draw_scrim,
                            scrim_only=scrim_only, word_filter=word_filter, text_only=text_only, anim=anim, fx_t=fx_t,
                            active_plate=active_plate, plate_only=plate_only)
        with Image.open(tmp) as _im:
            colimg = _im.convert("RGBA").resize((cw, height), Image.LANCZOS)
        out = band or Image.new("RGBA", (width, height), (0, 0, 0, 0))
        out.alpha_composite(colimg, (x0, 0))
        out.save(filename)
        try:
            os.remove(tmp)
        except OSError:
            pass
        return filename
    img = Image.new("RGBA", (width, height), (0, 0, 0, 0))
    final_img = Image.new("RGBA", (width, height), (0, 0, 0, 0))
    draw = ImageDraw.Draw(img)
    font_size = int(int(style_cfg["font_size"]) * scale_factor)
    font = load_font(font_path, font_size)

    if style_cfg.get("force_single_line", False):
        flat = [w for line in event["lines"] for w in line]
        lines = [flat]
    else:
        lines = event["lines"]

    active_idx = event["active_word_index"]
    # ✦ ACCENT words: their own look INSIDE the caption (font, italic, size, case, colour / gradient,
    # stroke, shadow, word plate) — the caption's layout, position and line breaks stay its own.
    # Several accents: word["accent"] = True / "a1" → style["accent"]; any other id → style["accents"][…]
    _acc_list = {"a1": style_cfg.get("accent") or {}}
    for _a in (style_cfg.get("accents") or []):
        if isinstance(_a, dict) and _a.get("id") and _a.get("id") != "a1":
            from .styles import DEFAULT_STYLE as _DS, _deep_merge as _dm
            _acc_list[str(_a["id"])] = _dm(_DS["accent"], _a)
    _afonts = {}
    # ▬ 2.22 · karaoke by LINE: the line being spoken gets its own font (Regular → Bold) and the karaoke colour. It is drawn
    # by the accent pass (key "_kl"): own font, own widths, the line stays centred. A real accent word keeps its own look.
    _ka = style_cfg.get("karaoke") or {}
    _kl_ids = set()
    if _ka.get("enabled") and _ka.get("scope") == "line" and not event.get("title"):
        from .styles import DEFAULT_STYLE as _DS2, _deep_merge as _dm2
        _acc_list["_kl"] = _dm2(_DS2["accent"], {"color": list(_ka.get("active_color") or [255, 255, 255, 255]),
                                                  "font_name": _ka.get("font_name") or "", "case": "", "scale": 1.0})
        _n = 0
        for _ln in lines:
            if _n <= int(active_idx) < _n + len(_ln):
                _kl_ids = {id(_w) for _w in _ln}
            _n += len(_ln)

    def _akey(w):
        a = w.get("accent")
        if not a and id(w) in _kl_ids:
            return "_kl"
        return None if not a else ("a1" if (a is True or str(a) not in _acc_list) else str(a))

    def _afont_k(key, fs):
        acc_ = _acc_list[key]
        k = (key, int(max(8, fs * max(0.3, min(3.0, float(acc_.get("scale", 1.0) or 1.0))))))
        if k not in _afonts:
            pth = None
            if acc_.get("font_name"):
                from engine import styles as _st   # lazy: styles doesn't import us
                pth = _st.resolve_font(acc_.get("font_name"))
            _afonts[k] = load_font(pth or font_path, k[1])
        return _afonts[k]

    def _disp(w):
        t = w["text"]
        key = _akey(w)
        if key:
            cs = _acc_list[key].get("case") or ""
            if cs == "uppercase":
                t = t.upper()
            elif cs == "lowercase":
                t = t.lower()
            elif cs == "typed":   # 2.21: Aa — as typed, even in an UPPERCASE caption («IF YOU START» + «on December 21st»)
                t = w.get("otext") or t
        return t

    def _wfs(w, f, fs):
        key = _akey(w)
        return _afont_k(key, fs) if key else f

    _shr = [1.0]   # the shrink-to-fit ratio, so letter spacing shrinks with the caption

    def _trk(w):   # ✦ accent letter spacing (px after every letter, like CSS letter-spacing)
        key = _akey(w)
        return float(_acc_list[key].get("tracking", 0) or 0) * scale_factor * _shr[0] if key else 0.0

    def _wlen(w, f, fs):
        t = _disp(w)
        return _wfs(w, f, fs).getlength(t) + _trk(w) * len(t)

    # shrink-to-fit: never let a caption line exceed the safe frame width (keeps long
    # keep-together phrases or a single long word from spilling past the frame edge).
    safe_w = width * 0.92
    _sp = font.getlength(" ")
    _fs0 = font_size
    _maxw = max((sum(_wlen(w, font, _fs0) for w in line) + (len(line) - 1) * _sp
                 for line in lines), default=0)
    if measure:   # the widest line at the size asked for
        return _maxw
    # 2.22.3: ALWAYS fit (Val: size 243 → «on the mountain» went off the frame). Before, it never went below 55 % and
    # skipped MANUAL layouts, so a big size or your own line breaks could push a line past the edge.
    if _maxw > safe_w > 0:
        font_size = max(8, int(font_size * (safe_w / _maxw)))
        font = load_font(font_path, font_size)
        _shr[0] = font_size / float(_fs0)
    ascent, descent = font.getmetrics()
    line_height = ascent + descent
    line_spacing = int(int(style_cfg.get("line_spacing", 10)) * scale_factor)
    space_width = font.getlength(" ")

    # ✦ an accent can ask for more (or less) room around its line: line_gap px above & below it
    def _lg(line):
        g = [float(_acc_list[_akey(w)].get("line_gap", 0) or 0) for w in line if _akey(w)]
        return (max(g, key=abs) if g else 0.0) * scale_factor
    _lgs = [_lg(l) for l in lines]
    line_tops, _y = [], 0.0
    for i in range(len(lines)):
        if i:
            _y += line_height + line_spacing + max(_lgs[i - 1], _lgs[i], key=abs)
        line_tops.append(_y)
    total_height = (line_tops[-1] + line_height) if lines else 0
    margin_bottom = int(int(style_cfg.get("margin_bottom", 300)) * (height / 1920.0) * scale_factor)
    start_y = (height - margin_bottom) - (total_height / 2)
    if event.get("title"):   # ▤ 2.20.1: a tall title stays inside the frame (6 % from the top / bottom) = drawCaptions
        start_y = max(height * 0.06, min(start_y, height * 0.94 - total_height)) if total_height < height * 0.88 else (height - total_height) / 2
    # box nudge: moves plate/highlight boxes up(+)/down(-) without moving the text
    box_off = int(int(style_cfg.get("box_offset_y", 0)) * scale_factor)

    line_widths = [sum(_wlen(w, font, font_size) for w in line) + (len(line) - 1) * space_width
                   for line in lines]

    # Scrim: a soft, full-width dark band behind the text so captions stay readable
    # on bright footage. Drawn FIRST (under plate/shadow/text).
    # In the continuous-fade path (see render_format) the scrim is rendered as its OWN
    # faded overlay layer, so text PNGs pass draw_scrim=False; scrim_only=True renders just
    # the band (for that shared overlay). Legacy/exact single-frame calls keep draw_scrim=True.
    scrim = style_cfg.get("scrim", {})
    if ((scrim.get("enabled", False) and draw_scrim) or scrim_only) and not text_only:
        sc_pad = int(int(scrim.get("pad", 40)) * scale_factor)
        sc_feather = max(1, int(int(scrim.get("feather", 70)) * scale_factor))
        sc_color = tuple(scrim.get("color", [0, 0, 0, 150]))
        band = Image.new("RGBA", (width, height), (0, 0, 0, 0))
        ImageDraw.Draw(band).rectangle(
            [0, int(start_y - sc_pad - box_off), width, int(start_y + total_height + sc_pad - box_off)],
            fill=sc_color)
        final_img.alpha_composite(band.filter(ImageFilter.GaussianBlur(sc_feather)))
    if scrim_only:                     # band-only layer for the continuous faded scrim — no text/plate
        final_img.save(filename)
        return

    word_positions, current_y, word_counter, cx = [], start_y, 0, width / 2
    # ⇤ 2.32.0 · captions from the left edge (= the preview), and an own colour for the lines after the first
    _left = str(style_cfg.get("text_align") or "center") == "left"
    line_x = [(width * TEXT_LEFT if _left else cx - lw_ / 2) for lw_ in line_widths]
    _l2 = tuple(style_cfg["line2_color"]) if style_cfg.get("line2_color") else None
    word_line = []     # parallel to word_positions: the line of each word
    circle_runs = []   # ◯ [key, line, x0, x1, top y, font, start of its last word, that word is drawn, amount, pen]
    if str((style_cfg.get("plate") or {}).get("shape") or "") == "tape" and (style_cfg.get("plate") or {}).get("enabled") and event.get("_tape") is None:
        # ▰ 2.32.0 · torn labels: every line is its own strip at its own angle — the caption is drawn line by line, each
        # turned round its middle (= drawCaptions, _tapePass)
        base_ = str(filename)
        for i in range(len(lines)):
            tmp = base_ + f".l{i}.png"
            render_subtitle_png(dict(event, _tape=i), tmp, width, height, font_path, style_cfg, scale_factor, draw_scrim=False, fx_t=fx_t,
                                word_filter=word_filter, text_only=text_only, active_plate=active_plate, plate_only=plate_only)
            with Image.open(tmp) as im_:
                one = im_.convert("RGBA")
            os.remove(tmp)
            yc = start_y + line_tops[i] + ascent - 0.35 * font_size - box_off
            xc = line_x[i] + line_widths[i] / 2
            final_img.alpha_composite(one.rotate(-TAPE_ROT[i % len(TAPE_ROT)], resample=Image.BICUBIC, center=(xc, yc)))
        final_img.save(filename)
        return
    _tl = event.get("_tape")
    word_accent = []   # parallel to word_positions (accent words live in acc_items instead)
    acc_items = []     # ✦ (x, y, text, is_active) — drawn in their own pass, karaoke never repaints them
    word_paint = []    # 🎨 parallel to word_positions: the palette paint id of each word (or None)
    word_fx = []       # ✦ parallel to word_positions: (kind, amount, tau) of a moving word, or None
    marker_items = []  # 🖍 words with the Marker effect: drawn last, on their own growing stripe
    from .lyrics import MOVE_KINDS as _MVK, LOOK_KINDS as _LKK, fx_marker as _fxm, fx_tau as _fxt

    def _wfx(w):   # ✦ the word's effect at fx_t: its own (right-click), else its accent's «Motion»
        if fx_t is None:
            return None
        k_ = _akey(w)
        A = (_acc_list.get(k_) or {}) if k_ else {}
        kind = w.get("fx") if w.get("fx") is not None else (A.get("motion") or "")
        look = w.get("fx2") if w.get("fx2") is not None else (A.get("motion2") or "")
        if kind in _LKK and not look:   # an older «marker» as the motion → the look layer
            kind, look = "", kind
        kind = kind if kind in _MVK else ""
        look = look if look in _LKK else ""
        if not kind and not look:
            return None
        amt = w.get("fxa") if w.get("fxa") is not None else A.get("motion_amt", 1.0)
        spd = w.get("fxs") if w.get("fxs") is not None else A.get("motion_speed", 1.0)
        fps = w.get("fxf") if w.get("fxf") is not None else A.get("motion_fps", 0)
        once = w.get("fxo") if w.get("fxo") is not None else A.get("motion_once", False)
        t0 = float(w.get("_fx_t0", w.get("start")) or 0)
        if float(fx_t) < t0 - 1e-4:
            return None   # 2.25.2: not said yet → the word stands still (no frozen first frame of Shake / Wave)
        return (kind, float(amt if amt is not None else 1.0), _fxt(float(fx_t) - t0, spd, fps), bool(once), look)
    # 2.25.2 (Val): an accent phrase moves as ONE — like the karaoke line, its effect starts when the speaker reaches it:
    # consecutive words of one accent on a line share the first one's start (a word with its own effect keeps its own)
    for _ln in lines:
        _run_k, _run_t = None, None
        for _w in _ln:
            _k = _akey(_w) if _w.get("fx") is None and _w.get("fx2") is None else None
            if _k and _k == _run_k:
                _w["_fx_t0"] = _run_t
            else:
                _run_k, _run_t = _k, float(_w.get("start") or 0)
                _w.pop("_fx_t0", None)
    _pal = {str(p.get("id")): p for p in (style_cfg.get("palette") or []) if isinstance(p, dict) and p.get("id")}
    if style_cfg.get("palette_on") is False:   # 🎭 Characters switched off for this video → style colours only
        _pal = {}
    # Typewriter animation: words appear one by one as they're spoken. Positions are computed from
    # the FULL caption (so the layout never shifts) but words after the active one aren't drawn —
    # this matches the preview, and costs nothing: the engine already renders one PNG per word.
    typewriter = ((style_cfg.get("animation") or {}).get("type") == "type")
    _typed, _tcur = (anim or {}).get("typed"), None   # ⌨ 2.36.0
    _vis, _hidden = {}, [False]   # 2.25.6: line → [x0, x1] of the words drawn now; whether any word waits
    kp_extra = []   # 2.22.16: the karaoke word plate of the active word when the word itself is left out (it animates on its own layer)
    for i, line in enumerate(lines):
        current_x = line_x[i]
        _line_on = typewriter and _tl is not None and word_counter <= active_idx   # ▰ a strip comes whole, when its first word is said
        for w in line:
            _is_act = (word_counter == active_idx)
            if word_filter is not None:
                _keep = bool(word_filter(word_counter, _is_act))
            else:
                _keep = not (typewriter and word_counter > active_idx) or _line_on
            if _typed is not None:   # ⌨ 2.36.0: only the letters typed so far; the places are those of the whole caption
                _n_ = _typed[word_counter] if word_counter < len(_typed) else 0
                _keep = _n_ > 0
            if _tl is not None and i != _tl:
                _keep = False
            _wd = w
            if _typed is not None and _keep and _n_ < len(w["text"]):
                _wd = dict(w, text=w["text"][:_n_], **({"otext": w["otext"][:_n_]} if w.get("otext") else {}))
            if not _keep and active_plate and _is_act and not _akey(w):
                kp_extra.append((current_x, current_y, w["text"], True))
            if _keep or (active_plate and _is_act):   # 2.25.6: the plate covers only the words on screen
                _x1 = current_x + _wlen(_wd, font, font_size)
                if _typed is not None:
                    _tcur = (_x1, current_y + ascent, w)
                _v = _vis.setdefault(i, [current_x, _x1]); _v[0] = min(_v[0], current_x); _v[1] = max(_v[1], _x1)
            else:
                _hidden[0] = True
            _fx = _wfx(w) if _keep else None
            if fx_t is not None:   # ◯ Circle: one pen loop round the whole phrase, once its last word is said
                _ck = _akey(w)
                _cA = (_acc_list.get(_ck) or {}) if _ck else {}
                if (w.get("fx2") if w.get("fx2") is not None else (_cA.get("motion2") or "")) == "circle" and (_tl is None or i == _tl):
                    _cx1, _ct = current_x + _wlen(w, font, font_size), (float(event["start"]) + 0.3 if event.get("title") else float(w.get("start") or 0))   # a title is all there at once: the pen starts with it
                    if circle_runs and circle_runs[-1][0] == _ck and circle_runs[-1][1] == i and circle_runs[-1][10] == word_counter - 1:
                        circle_runs[-1][3], circle_runs[-1][6], circle_runs[-1][7], circle_runs[-1][10] = _cx1, max(_ct, circle_runs[-1][6]), _keep, word_counter
                    else:
                        circle_runs.append([_ck, i, current_x, _cx1, current_y, _afont_k(_ck, font_size) if _ck else font, _ct, _keep,
                                            float(w.get("fxs") if w.get("fxs") is not None else _cA.get("motion_speed", 1.0) or 1.0),
                                            _pen(w.get("fxc"), _cA.get("pen")), word_counter])
            if _keep and _fx and _fx[4] == "marker":   # 🖍 its own pass at the end (stripe + dark ink)
                _k = _akey(w)
                _mf = _afont_k(_k, font_size) if _k else font
                _pp = _pal.get(str(w.get("paint"))) if w.get("paint") else None
                _col = ((tuple(style_cfg["text_color"]) if _acc_list[_k].get("keep_color") else tuple((_acc_list[_k].get("color")) or (255, 90, 44, 255))) if _k
                        else (tuple(style_cfg.get("karaoke", {}).get("active_color", [255, 0, 0, 255])) if (style_cfg.get("karaoke", {}).get("enabled") and _is_act)
                              else (tuple(_pp["color"]) if (_pp and _pp.get("color")) else tuple(style_cfg["text_color"]))))
                _aa = _mf.getmetrics()[0]
                marker_items.append((current_x, current_y + (ascent - _aa), _disp(w), _mf, _trk(w), _col, _fxm(_fx[2]), (_fx[:4] + ("",)) if _fx[0] else None, w.get("fxc"), word_counter, i))
                _fx = (_fx[:4] + ("",)) if _fx[0] else None   # the word itself is drawn as usual (its move stays); the stripe passes over it at the end
            if _keep:
                if _akey(w):   # same baseline as the caption, its own font (2.22: or the karaoke line «_kl»)
                    _k = _akey(w)
                    _aa = _afont_k(_k, font_size).getmetrics()[0]
                    acc_items.append((current_x, current_y + (ascent - _aa), _disp(_wd), _is_act, _k, _trk(w), _fx))
                else:
                    word_positions.append((current_x, current_y, _wd["text"], _is_act))
                    word_accent.append(False)
                    word_paint.append(w.get("paint"))
                    word_line.append(i)
                    word_fx.append(_fx)
            current_x += _wlen(w, font, font_size) + space_width
            word_counter += 1
        current_y = start_y + (line_tops[i + 1] if i + 1 < len(lines) else total_height + line_spacing)

    plate_on = style_cfg.get("plate", {}).get("enabled", False)
    sh = style_cfg.get("shadow", {})                       # TEXT shadow (words) — independent of the plate
    shadow_on = sh.get("enabled", False)
    sh_x = int(int(sh.get("offset_x", 0)) * scale_factor)
    sh_y = int(int(sh.get("offset_y", 10)) * scale_factor)
    sh_c = tuple(sh.get("color", [0, 0, 0, 255]))
    sh_blur = int(int(sh.get("glow_blur", 0)) * scale_factor)
    sh2 = style_cfg.get("shadow2", {})                     # optional SECOND word shadow (layered under the first)
    shadow2_on = sh2.get("enabled", False) and shadow_on   # master Shadow toggle gates the second shadow too
    sh2_x = int(int(sh2.get("offset_x", 0)) * scale_factor)
    sh2_y = int(int(sh2.get("offset_y", 4)) * scale_factor)
    sh2_c = tuple(sh2.get("color", [0, 0, 0, 255]))
    sh2_blur = int(int(sh2.get("glow_blur", 0)) * scale_factor)
    psh = style_cfg.get("plate_shadow", {})                # PLATE / word-plate drop shadow — its own controls
    plate_shadow_on = psh.get("enabled", False)
    psh_x = int(int(psh.get("offset_x", 0)) * scale_factor)
    psh_y = int(int(psh.get("offset_y", 10)) * scale_factor)
    psh_c = tuple(psh.get("color", [0, 0, 0, 255]))
    psh_blur = int(int(psh.get("glow_blur", 0)) * scale_factor)
    stroke_master = bool(style_cfg.get("stroke_on", True))  # master on/off for the whole outline (inner + outer)
    grad_cfg = style_cfg.get("gradient", {})
    g_colors = grad_cfg.get("colors", [[255, 90, 44, 255], [255, 212, 0, 255]])
    g_dir = grad_cfg.get("direction", "vertical")
    g_on_text = bool(grad_cfg.get("on_text", False))
    g_on_active = bool(grad_cfg.get("on_active", False))
    g_on_plate = bool(grad_cfg.get("on_plate", False))

    def _grad_layer(mask):   # paste the caption gradient through a white mask -> RGBA layer
        lay = Image.new("RGBA", (width, height), (0, 0, 0, 0))
        lay.paste(_linear_gradient(width, height, g_colors[0], g_colors[1], g_dir), (0, 0), mask)
        return lay

    if plate_only:   # 2.27.0 · Apple style: the plate of these words alone, the words come on their own layers
        word_positions, acc_items, marker_items, kp_extra = [], [], [], []
    # ▬ 2.31.0 · a title's band: behind all the lines, the first font's or the second font's (✦ accent) ones; a band that
    # melts at its ends («soft») or a slanted ribbon («slant»). = web/js/01_caption_rules.js bandRects
    _pl = style_cfg.get("plate") or {}
    _shape, _part = str(_pl.get("shape") or "rect"), str(_pl.get("part") or "all")
    _band = plate_on and (_shape in ("soft", "slant", "tape") or _part in ("first", "second"))
    if _band and not text_only:
        px, py = int(_pl.get("pad_x", 30)) * scale_factor, int(_pl.get("pad_y", 15)) * scale_factor
        second = [bool(l) and all(_akey(w) not in (None, "_kl") for w in l) for l in lines]
        want = [True] * len(lines) if (_part not in ("first", "second") or not any(second)) else \
            [s_ == (_part == "second") for s_ in second]
        bands = []
        for i, l in enumerate(lines):
            if not l or not want[i] or (_shape == "tape" and (i != _tl or i not in _vis)):
                continue
            f_ = _afont_k(_akey(l[0]), font_size) if second[i] else font
            base = start_y + line_tops[i] + ascent - box_off
            cap_h = -f_.getbbox("H", anchor="ls")[1]
            low = f_.getbbox("gp", anchor="ls")[3] if any(c in "gjpqy" for w in l for c in _disp(w)) else 0
            if _shape == "tape":   # a label is as thick as its own letters
                k_ = getattr(f_, "size", font_size) / float(font_size)
                r = [line_x[i] - px * k_, base - cap_h - py * k_, line_x[i] + line_widths[i] + px * k_, base + py * k_, i]
            else:
                r = [line_x[i] - px, base - cap_h - py, line_x[i] + line_widths[i] + px, base + low * 0.75 + py, i]
            if bands and _shape not in ("slant", "tape") and bands[-1][4] == i - 1:   # neighbouring lines = one band
                b_ = bands[-1]
                bands[-1] = [min(b_[0], r[0]), b_[1], max(b_[2], r[2]), r[3], i]
            else:
                bands.append(r)
        _bcol = tuple(_pl["color"])
        if _shape == "tape" and _pl.get("color2") and len(lines) > 1 and (second[_tl] if any(second) else _tl == len(lines) - 1):
            _bcol = tuple(_pl["color2"])   # the label that matters: the second font's, else the last one
        if plate_shadow_on and _shape == "tape" and bands:
            _bs = _draw_bands(width, height, [[b_[0] + psh_x, b_[1] + psh_y, b_[2] + psh_x, b_[3] + psh_y, b_[4]] for b_ in bands], _shape, psh_c, 0)
            final_img.alpha_composite(_bs.filter(ImageFilter.GaussianBlur(psh_blur)) if psh_blur > 0 else _bs)
        final_img.alpha_composite(_draw_bands(width, height, bands, _shape, _bcol, int(_pl.get("border_radius", 0)) * scale_factor))
    if plate_on and not _band and not text_only:
        plate = style_cfg["plate"]
        pad_x = int(int(plate.get("pad_x", 30)) * scale_factor)
        pad_y = int(int(plate.get("pad_y", 15)) * scale_factor)
        radius = int(int(plate.get("border_radius", 15)) * scale_factor)
        plate_color = tuple(plate["color"])
        per_line = plate.get("per_line", False)
        full_w = plate.get("full_width", False)

        # full-width edge-to-edge bar, one rect around the whole block, or per-line
        rects = []
        if full_w:
            radius = 0  # an edge-to-edge bar reads better with square corners
            rects.append([0, start_y - pad_y - box_off,
                          width, start_y + total_height + pad_y - box_off])
        elif per_line and _hidden[0]:   # 2.25.6 (Val): typewriter / pop / rise — each line's plate grows with its words
            for i in sorted(_vis):
                ly = start_y + line_tops[i] - box_off
                x0, x1 = _vis[i]
                rects.append([x0 - pad_x, ly - pad_y, x1 + pad_x, ly + line_height + pad_y])
        elif per_line:
            for i, lw in enumerate(line_widths):
                ly = start_y + line_tops[i] - box_off
                rx0 = line_x[i] - pad_x
                rects.append([rx0, ly - pad_y, rx0 + lw + pad_x * 2, ly + line_height + pad_y])
        elif _hidden[0] and _vis:   # one plate round the words on screen so far
            ks = sorted(_vis)
            x0 = min(_vis[k][0] for k in ks); x1 = max(_vis[k][1] for k in ks)
            y0 = start_y + line_tops[ks[0]] - box_off; y1 = start_y + line_tops[ks[-1]] - box_off + line_height
            rects.append([x0 - pad_x, y0 - pad_y, x1 + pad_x, y1 + pad_y])
        elif _hidden[0]:
            pass   # nothing on screen yet → no plate
        else:
            max_lw = max(line_widths) if line_widths else 0
            rx0 = min(line_x or [cx]) - pad_x
            rects.append([rx0, start_y - pad_y - box_off,
                          rx0 + max_lw + pad_x * 2, start_y + total_height + pad_y - box_off])

        if plate_shadow_on:
            shadow_img = Image.new("RGBA", (width, height), (0, 0, 0, 0))
            sd = ImageDraw.Draw(shadow_img)
            for r in rects:
                sc = [r[0] + psh_x, r[1] + psh_y, r[2] + psh_x, r[3] + psh_y]
                (sd.rounded_rectangle(sc, radius=radius, fill=psh_c) if radius > 0
                 else sd.rectangle(sc, fill=psh_c))
            if psh_blur > 0:
                shadow_img = shadow_img.filter(ImageFilter.GaussianBlur(psh_blur))
            final_img.alpha_composite(shadow_img)

        if g_on_plate:
            pmask = Image.new("L", (width, height), 0)
            pmd = ImageDraw.Draw(pmask)
            for r in rects:
                (pmd.rounded_rectangle(r, radius=radius, fill=255) if radius > 0 else pmd.rectangle(r, fill=255))
            final_img.alpha_composite(_grad_layer(pmask))
        else:
            plate_img = Image.new("RGBA", (width, height), (0, 0, 0, 0))
            pd = ImageDraw.Draw(plate_img)
            for r in rects:
                (pd.rounded_rectangle(r, radius=radius, fill=plate_color) if radius > 0
                 else pd.rectangle(r, fill=plate_color))
            final_img.alpha_composite(plate_img)

    kp = style_cfg.get("karaoke_plate", {})
    if kp.get("enabled", False) and not text_only:
        kp_c = tuple(kp.get("color", [255, 128, 0, 255]))
        kp_px = int(int(kp.get("pad_x", 15)) * scale_factor)
        kp_py = int(int(kp.get("pad_y", 5)) * scale_factor)
        kp_rad = int(int(kp.get("border_radius", 10)) * scale_factor)
        kp_rects = []
        for x, y, text, is_active in word_positions + kp_extra:   # 2.22.16: + the plate of an animating word (= the preview: the plate stays, the word kicks)
            if is_active:
                bbox = draw.textbbox((x, y), text, font=font)
                kp_rects.append([bbox[0] - kp_px, bbox[1] - kp_py - box_off, bbox[2] + kp_px, bbox[3] + kp_py - box_off])
        if plate_shadow_on and kp_rects:   # drop shadow cast by the word plate
            ksh = Image.new("RGBA", (width, height), (0, 0, 0, 0))
            ksd = ImageDraw.Draw(ksh)
            for r in kp_rects:
                sc = [r[0] + psh_x, r[1] + psh_y, r[2] + psh_x, r[3] + psh_y]
                (ksd.rounded_rectangle(sc, radius=kp_rad, fill=psh_c) if kp_rad > 0 else ksd.rectangle(sc, fill=psh_c))
            if psh_blur > 0:
                ksh = ksh.filter(ImageFilter.GaussianBlur(psh_blur))
            final_img.alpha_composite(ksh)
        if g_on_plate and kp_rects:
            kmask = Image.new("L", (width, height), 0)
            kmd = ImageDraw.Draw(kmask)
            for r in kp_rects:
                (kmd.rounded_rectangle(r, radius=kp_rad, fill=255) if kp_rad > 0 else kmd.rectangle(r, fill=255))
            final_img.alpha_composite(_grad_layer(kmask))
        else:
            kp_img = Image.new("RGBA", (width, height), (0, 0, 0, 0))
            kd = ImageDraw.Draw(kp_img)
            for r in kp_rects:
                (kd.rounded_rectangle(r, radius=kp_rad, fill=kp_c) if kp_rad > 0 else kd.rectangle(r, fill=kp_c))
            final_img.alpha_composite(kp_img)

    for _k in sorted({it[4] for it in acc_items}):   # ＿ underline under each accent word (a flat bar under the baseline), per accent
        acc = _acc_list[_k]; ul = acc.get("underline") or {}
        if not ul.get("enabled") or text_only:
            continue
        afont = _afont_k(_k, font_size); a_ascent = afont.getmetrics()[0]
        ucol = tuple(ul.get("color") or [255, 255, 255, 255]) if ul.get("same") is False else \
            (tuple(style_cfg.get("text_color", [255, 255, 255, 255])) if acc.get("keep_color") else tuple(acc.get("color", [255, 90, 44, 255])))
        th, off = float(ul.get("thickness", 8)) * scale_factor, float(ul.get("offset", 10)) * scale_factor
        u_img = Image.new("RGBA", (width, height), (0, 0, 0, 0)); ud = ImageDraw.Draw(u_img)
        for x, y, text, _a, kk, trk, *_r in acc_items:
            if kk != _k:
                continue
            yb = y + a_ascent - box_off + off
            r = [x, yb, x + afont.getlength(text) + trk * len(text), yb + th]
            ud.rounded_rectangle(r, radius=int(th / 2), fill=ucol) if th >= 2 else ud.rectangle(r, fill=ucol)
        final_img.alpha_composite(u_img)
    for _k in sorted({it[4] for it in acc_items}):   # ✦ word plate under each accent word, per accent
        acc = _acc_list[_k]; afont = _afont_k(_k, font_size); a_ascent = afont.getmetrics()[0]
        acc_pl = acc.get("plate") or {}
        if not (acc_pl.get("enabled") and not text_only):
            continue
        ap_c = tuple(acc_pl.get("color", [255, 255, 255, 255]))
        ap_px = int(int(acc_pl.get("pad_x", 14)) * scale_factor)
        ap_py = int(int(acc_pl.get("pad_y", 6)) * scale_factor)
        ap_rad = int(int(acc_pl.get("border_radius", 10)) * scale_factor)
        ap_img = Image.new("RGBA", (width, height), (0, 0, 0, 0))
        apd = ImageDraw.Draw(ap_img)
        for x, y, text, _a, kk, trk, *_r in acc_items:
            if kk != _k:
                continue
            bb = list(draw.textbbox((x, y), text, font=afont))
            bb[2] += trk * max(0, len(text) - 1)
            xr = (y + a_ascent - bb[1]) * ACCENT_ITALIC * 0.5 if acc.get("italic") else 0
            r = [bb[0] - ap_px, bb[1] - ap_py - box_off, bb[2] + xr + ap_px, bb[3] + ap_py - box_off]
            (apd.rounded_rectangle(r, radius=ap_rad, fill=ap_c) if ap_rad > 0 else apd.rectangle(r, fill=ap_c))
        final_img.alpha_composite(ap_img)

    text_img = Image.new("RGBA", (width, height), (0, 0, 0, 0))
    td = ImageDraw.Draw(text_img)
    text_c = tuple(style_cfg["text_color"])
    karaoke_on = style_cfg.get("karaoke", {}).get("enabled", False)
    karaoke_c = tuple(style_cfg.get("karaoke", {}).get("active_color", [255, 0, 0, 255]))
    s_w = int(int(style_cfg.get("stroke", {}).get("width", 0)) * scale_factor) if stroke_master else 0
    s_c = tuple(style_cfg.get("stroke", {}).get("color", [0, 0, 0, 255]))
    so_w = int(int(style_cfg.get("stroke_outer", {}).get("width", 0)) * scale_factor) if stroke_master else 0
    so_c = tuple(style_cfg.get("stroke_outer", {}).get("color", [0, 0, 0, 255]))

    # ✨ Glow: a soft halo in the word's colour under the glyphs (normal and accent words)
    from .lyrics import fx_glow as _fxg
    _gl_items = [(x, y, text, font, word_fx[_wi]) for _wi, (x, y, text, _a) in enumerate(word_positions) if word_fx[_wi] and word_fx[_wi][4] == "glow"]
    _gl_items += [(it[0], it[1], it[2], _afont_k(it[4], font_size), it[6]) for it in acc_items if len(it) > 6 and it[6] and it[6][4] == "glow"]
    for x, y, text, gfont, gfx in _gl_items:
        g_ = _fxg(gfx[1], gfx[2], gfx[3])
        if g_ <= 0.01:
            continue
        gl = Image.new("RGBA", (width, height), (0, 0, 0, 0))
        _wtext(ImageDraw.Draw(gl), (x, y), text, gfont, (gfx[0], gfx[1], gfx[2], gfx[3], ""), fill=tuple(style_cfg.get("text_color", [255, 255, 255, 255]))[:3] + (255,))
        gl = gl.filter(ImageFilter.GaussianBlur(float(getattr(gfont, "size", 60)) * 0.15 * max(0.3, g_)))
        gl.putalpha(gl.getchannel("A").point(lambda v, _k=min(1.0, 0.9 * g_): int(min(255, v * _k * 2.6))))
        final_img.alpha_composite(gl)

    # TEXT shadow (words) — drawn ABOVE the plate so words under a plate can still cast a shadow.
    # Second shadow first (layered underneath), then the primary shadow on top of it.
    def _draw_word_shadow(off_x, off_y, col, blur):
        st = Image.new("RGBA", (width, height), (0, 0, 0, 0))
        sd = ImageDraw.Draw(st)
        for _wi, (x, y, text, _) in enumerate(word_positions):
            sw = so_w if so_w > 0 else s_w
            if sw > 0:
                _wtext(sd, (x + off_x, y + off_y), text, font, word_fx[_wi], fill=col, stroke_width=sw, stroke_fill=col)
            else:
                _wtext(sd, (x + off_x, y + off_y), text, font, word_fx[_wi], fill=col)
        if blur > 0:
            st = st.filter(ImageFilter.GaussianBlur(blur))
        final_img.alpha_composite(st)
    if shadow2_on:
        _draw_word_shadow(sh2_x, sh2_y, sh2_c, sh2_blur)
    if shadow_on:
        _draw_word_shadow(sh_x, sh_y, sh_c, sh_blur)

    if so_w > 0:
        for _wi, (x, y, text, _) in enumerate(word_positions):
            _wtext(td, (x, y), text, font, word_fx[_wi], fill=so_c, stroke_width=so_w, stroke_fill=so_c)
    grad_glyphs = []
    for _wi, (x, y, text, is_active) in enumerate(word_positions):
        _pp = _pal.get(str(word_paint[_wi])) if word_paint[_wi] else None
        _sc = tuple(_pp["stroke"]) if (_pp and _pp.get("stroke")) else s_c
        use_grad = (g_on_text and not _pp) or (g_on_active and is_active)
        if use_grad:
            if s_w > 0:   # keep the inner stroke ring; the glyph body is filled by the gradient below
                _wtext(td, (x, y), text, font, word_fx[_wi], fill=s_c, stroke_width=s_w, stroke_fill=s_c)
            grad_glyphs.append((x, y, text, word_fx[_wi]))
        else:
            fill = karaoke_c if (karaoke_on and is_active) else (tuple(_pp["color"]) if (_pp and _pp.get("color")) else (_l2 if _l2 and word_line[_wi] > 0 else text_c))
            if s_w > 0:
                _wtext(td, (x, y), text, font, word_fx[_wi], fill=fill, stroke_width=s_w, stroke_fill=_sc)
            else:
                _wtext(td, (x, y), text, font, word_fx[_wi], fill=fill)
    if grad_glyphs:
        gmask = Image.new("L", (width, height), 0)
        gmd = ImageDraw.Draw(gmask)
        for x, y, text, _gfx in grad_glyphs:
            _wtext(gmd, (x, y), text, font, _gfx, fill=255)
        text_img.alpha_composite(_grad_layer(gmask))
    final_img.alpha_composite(text_img)
    for _k in sorted({it[4] for it in acc_items}):
        afont = _afont_k(_k, font_size)
        _draw_accents(final_img, [it[:4] + (it[5], it[6]) for it in acc_items if it[4] == _k], afont, afont.getmetrics()[0], _acc_list[_k],
                      style_cfg, scale_factor, width, height,
                      (s_w, s_c, so_w, so_c), (shadow_on, sh_x, sh_y, sh_c, sh_blur),
                      (shadow2_on, sh2_x, sh2_y, sh2_c, sh2_blur), _grad_layer)
    if circle_runs and not plate_only:   # ◯ over the letters, like a pen on the picture
        from .lyrics import fx_circle as _fxc
        for _ck, _i, _x0, _x1, _y, _cf, _ct, _on, _cs, _cp, _wc in circle_runs:
            if not _on or float(fx_t) < _ct:
                continue
            _sz = float(getattr(_cf, "size", font_size))
            _cs = max(0.05, _cs)
            if event.get("cap_end") is not None:   # said right before the caption leaves: a faster hand, so the loop closes in time
                _cs = max(_cs, CIRCLE_ALL / max(0.12, (float(event["cap_end"]) - _ct) * 0.7))
            _draw_circle(final_img, circle_points(_x0, _x1, _y + ascent - box_off, _sz, _x1 - _x0 > line_widths[_i] - 2), _fxc((float(fx_t) - _ct) * _cs), max(2.0, _sz * 0.05), _cp)
    from .lyrics import marker_colors as _mcs
    for _k, (x, y, text, mfont, trk, col, mf, mv, mcol, _wc, _ln) in enumerate(marker_items):   # 🖍 Marker: a stripe in the word's colour, dark ink only where it already is
        _nx = marker_items[_k + 1] if _k + 1 < len(marker_items) else None
        _br = None   # 2.22.12: the next word of the same line has a Marker of the same colour and size → one band over the space
        if (_nx is not None and _nx[9] == _wc + 1 and _nx[10] == _ln and getattr(_nx[3], "size", 0) == getattr(mfont, "size", 0)
                and _mcs(_nx[5], _nx[8])[0] == _mcs(col, mcol)[0]):
            _br = _nx[0]
        _draw_marker(final_img, x, y - box_off, text, mfont, trk, col, mf, scale_factor, width, height, mv, own=mcol, bridge=_br)
    if _tcur is not None and (anim or {}).get("cursor"):   # ⌨ the cursor stands after the last letter
        _k = _akey(_tcur[2])
        _cz = float(getattr(_afont_k(_k, font_size) if _k else font, "size", font_size))
        _cc = (text_c if (not _k or _acc_list[_k].get("keep_color")) else tuple(_acc_list[_k].get("color") or text_c))
        if not _k and karaoke_on:
            _cc = karaoke_c
        ImageDraw.Draw(final_img).rectangle(typed_cursor(_tcur[0], _tcur[1], _cz), fill=tuple(int(v) for v in _cc[:3]) + (255,))
    final_img.save(filename)


def typed_cursor(x, base, size):
    """⌨ the cursor's box, after the letters that end at x (= the preview)."""
    return [x + 0.05 * size, base - 0.76 * size, x + 0.05 * size + max(2.0, 0.065 * size), base + 0.16 * size]


SOFT_BAND = ((0.0, 0.0), (0.17, 0.92), (0.5, 1.0), (0.83, 0.92), (1.0, 0.0))   # where a soft band is solid = SOFT_BAND in the preview
CIRCLE_ALL = 0.7   # ◯ wait + loop = lyrics.CIRCLE_WAIT + CIRCLE_IN
TEXT_LEFT = 84 / 1080.0   # where captions from the left start = the preview
TAPE_ROT = (-4.0, 3.0, -3.0, 2.5)   # ▰ the angle of every strip, line by line = TAPE_ROT in the preview


def tape_edge(i, n=9):
    """▰ the torn left and right ends of strip i: the same every time (= tapeEdge in the preview)."""
    s, a, b = 71 + int(i) * 13, [], []
    for _ in range(n + 1):
        s = (s * 16807) % 2147483647
        b.append(s / 2147483647.0)
        s = (s * 16807) % 2147483647
        a.append(s / 2147483647.0)
    return a, b


def _pen(own, pen):
    if own and re.fullmatch(r"#?[0-9a-fA-F]{6}", str(own)):
        h = str(own).lstrip("#")
        return tuple(int(h[k:k + 2], 16) for k in (0, 2, 4)) + (255,)
    return tuple(pen or (255, 225, 77, 255))


CIRCLE_PATH = ((352, 36), ((300, 2), (118, -4), (46, 34)), ((-16, 68), (8, 134), (122, 150)), ((236, 166), (392, 150), (396, 86)),
               ((399, 32), (286, 8), (164, 13)), ((104, 16), (66, 28), (34, 50)))   # ◯ a hand-drawn loop in a 400 x 160 box = circlePts


def circle_points(x0, x1, base, size, solo=True, steps=24):
    """◯ the loop round a phrase x0..x1 whose letters stand on `base`: a list of points along the pen's way."""
    w = x1 - x0
    ex = (min(0.21 * w, 0.55 * size) if solo else 0.13 * size) + 0.06 * size   # with neighbours on its line the loop stays close
    bx, by, bw, bh = x0 - ex, base - 0.88 * size, w + 2 * ex, 1.24 * size
    pts, p0 = [CIRCLE_PATH[0]], CIRCLE_PATH[0]
    for c1, c2, p1 in CIRCLE_PATH[1:]:
        for k in range(1, steps + 1):
            t = k / steps
            u = 1 - t
            pts.append(tuple(u ** 3 * p0[q] + 3 * u * u * t * c1[q] + 3 * u * t * t * c2[q] + t ** 3 * p1[q] for q in (0, 1)))
        p0 = p1
    return [(bx + px / 400.0 * bw, by + py / 160.0 * bh) for px, py in pts]


def _draw_circle(final_img, pts, p, lw, color):
    import math as _m
    if p <= 0.001:
        return
    L = [_m.dist(a, b) for a, b in zip(pts, pts[1:])]
    left, way = sum(L) * p, [pts[0]]
    for (a, b), l_ in zip(zip(pts, pts[1:]), L):
        if left <= l_:
            t = left / l_ if l_ else 0
            way.append((a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t))
            break
        way.append(b)
        left -= l_
    k, pad = 3, int(lw * 2 + 4)
    x0, y0 = int(min(q[0] for q in pts)) - pad, int(min(q[1] for q in pts)) - pad
    x1, y1 = int(max(q[0] for q in pts)) + pad, int(max(q[1] for q in pts)) + pad
    m = Image.new("L", ((x1 - x0) * k, (y1 - y0) * k), 0)
    d = ImageDraw.Draw(m)
    W = [((x - x0) * k, (y - y0) * k) for x, y in way]
    d.line(W, fill=255, width=max(1, int(round(lw * k))), joint="curve")
    r = lw * k / 2.0
    for x, y in W:
        d.ellipse([x - r, y - r, x + r, y + r], fill=255)
    m = m.resize((x1 - x0, y1 - y0), Image.LANCZOS)
    a = Image.new("L", final_img.size, 0)
    a.paste(m, (x0, y0))
    lay = Image.new("RGBA", final_img.size, tuple(color[:3]) + (0,))
    lay.putalpha(a)
    final_img.alpha_composite(lay)


SLANT = 0.24   # a ribbon's slant: its side goes this far for its height


def _draw_bands(width, height, bands, shape, color, radius):
    """▬ 2.31.0 · the band(s) of a title: soft ends, a slanted ribbon or a plain box."""
    out = Image.new("RGBA", (width, height), (0, 0, 0, 0))
    k = 4
    for x0, y0, x1, y1, _i in bands:
        w, h = max(1, int(round(x1 - x0))), max(1, int(round(y1 - y0)))
        if shape == "soft":
            row = Image.new("L", (w, 1))
            vals = []
            for x in range(w):
                t = (x + 0.5) / w
                for (a, va), (b, vb) in zip(SOFT_BAND, SOFT_BAND[1:]):
                    if t <= b:
                        vals.append(int(round(color[3] * (va + (vb - va) * (t - a) / (b - a)))))
                        break
            row.putdata(vals)
            m = row.resize((w, h))
        else:
            m = Image.new("L", (w * k, h * k), 0)
            d = ImageDraw.Draw(m)
            if shape == "tape":
                a_, b_ = tape_edge(_i)
                n_ = len(a_) - 1
                e_ = min(15.0, h * 0.12) * k
                d.polygon([(w * k - v * e_, h * k * j / n_) for j, v in enumerate(b_)]
                          + [(v * e_, h * k * j / n_) for j, v in reversed(list(enumerate(a_)))], fill=color[3])
            elif shape == "slant":
                s = min(w / 3.0, h * SLANT) * k
                d.polygon([(s, 0), (w * k, 0), (w * k - s, h * k), (0, h * k)], fill=color[3])
            else:
                d.rounded_rectangle([0, 0, w * k - 1, h * k - 1], radius=int(max(0, radius) * k), fill=color[3])
            m = m.resize((w, h), Image.LANCZOS)
        a = Image.new("L", (width, height), 0)
        a.paste(m, (int(round(x0)), int(round(y0))))
        layer = Image.new("RGBA", (width, height), tuple(color[:3]) + (0,))
        layer.putalpha(a)
        out.alpha_composite(layer)
    return out


ACCENT_ITALIC = 0.21   # faux-italic slant (x shift per px above the baseline) — preview uses the same


MARKER_INK = (17, 18, 22, 255)


def event_has_fx(event, style_cfg):
    """✦ does a plain caption carry a moving word (its own effect, or an accent with Motion)?"""
    from .lyrics import FX_KINDS, LOOK_KINDS
    accs = {"a1": (style_cfg or {}).get("accent") or {}}
    for a in ((style_cfg or {}).get("accents") or []):
        if isinstance(a, dict) and a.get("id"):
            accs[str(a["id"])] = a
    for line in event.get("lines") or []:
        for w in line:
            k, k2 = w.get("fx"), w.get("fx2")
            if w.get("accent"):
                a = w.get("accent"); A = accs.get("a1" if (a is True or str(a) not in accs) else str(a)) or {}
                k = A.get("motion") if k is None else k
                k2 = A.get("motion2") if k2 is None else k2
            if k in FX_KINDS or k2 in LOOK_KINDS:
                return True
    return False


def circle_state(event, style_cfg, t):
    """◯ where every pen loop of a plain caption is at t — None when another effect moves on it too. The render draws a new
    frame only while this changes (the loop takes 0.7 s, the rest of the caption stands still)."""
    from .lyrics import FX_KINDS, fx_circle
    accs = {"a1": (style_cfg or {}).get("accent") or {}}
    for a in ((style_cfg or {}).get("accents") or []):
        if isinstance(a, dict) and a.get("id"):
            accs[str(a["id"])] = a
    out, act = [], int(event.get("active_word_index", 0) or 0)
    n = 0
    for line in event.get("lines") or []:
        for w in line:
            a = w.get("accent")
            A = (accs.get("a1" if (a is True or str(a) not in accs) else str(a)) or {}) if a else {}
            k = w.get("fx") if w.get("fx") is not None else A.get("motion")
            k2 = w.get("fx2") if w.get("fx2") is not None else A.get("motion2")
            if k in FX_KINDS or (k2 in FX_KINDS and k2 != "circle"):
                return None
            if k2 == "circle" and n <= act:
                t0 = float(event["start"]) + 0.3 if event.get("title") else float(w.get("start") or 0)
                sp = float(w.get("fxs") if w.get("fxs") is not None else A.get("motion_speed", 1.0) or 1.0)
                if event.get("cap_end") is not None:
                    sp = max(sp, CIRCLE_ALL / max(0.12, (float(event["cap_end"]) - t0) * 0.7))
                out.append(round(fx_circle(max(0.0, t - t0) * max(0.05, sp)), 4))
            n += 1
    return tuple(out)


def _fx_scaled(font, size):
    try:
        return font.font_variant(size=size)
    except Exception:  # noqa: BLE001
        return font


def _wtext(draw, xy, text, font, fx=None, trk=0.0, **kw):
    """draw.text for a caption word (top-left anchor, like the rest of the caption). With a word
    effect (Wave / Shake / Ladder) it goes letter by letter on the baseline, each letter moved /
    scaled by lyrics.fx_char — the same formulas as the preview."""
    from .lyrics import fx_char, fx_pulse, fx_flicker
    kind, amt, tau = (fx[:3] if fx else ("", 1.0, 0.0))
    once = bool(fx[3]) if fx and len(fx) > 3 else False
    look = fx[4] if fx and len(fx) > 4 else ""
    if kind == "marker":
        kind, look = "", "marker"
    kp = fx_pulse(amt, tau, once) if look == "pulse" else 1.0
    fa = fx_flicker(amt, tau, once) if look == "flicker" else 1.0
    if fa < 0.999:   # 💡 every pass of this word (fill, stroke, shadow, gradient mask) fades the same
        for key_ in ("fill", "stroke_fill"):
            v_ = kw.get(key_)
            if isinstance(v_, tuple):
                kw[key_] = (v_[:3] + (int((v_[3] if len(v_) > 3 else 255) * fa),)) if len(v_) >= 3 else v_
            elif isinstance(v_, int):
                kw[key_] = int(v_ * fa)
    if not kind and abs(kp - 1) < 0.002:
        _ttext(draw, xy, text, font, trk, **kw)
        return
    size = float(getattr(font, "size", 40))
    x, y = xy
    yb = y + font.getmetrics()[0]
    ks = [((lambda d: (d[0], d[1], d[2] * kp))(fx_char(kind, amt, tau, i, len(text), once)) if kind else (0.0, 0.0, kp)) for i in range(len(text))]
    fs = [font if abs(k - 1) < 0.01 else _fx_scaled(font, round(size * k * 50) / 50) for (_dx, _dy, k) in ks]
    base_w = sum(font.getlength(ch) for ch in text)
    x -= (sum(f.getlength(ch) for f, ch in zip(fs, text)) - base_w) / 2
    for ch, f, (dx, dy, _k) in zip(text, fs, ks):
        draw.text((x + dx * size, yb + dy * size), ch, font=f, anchor="ls", **kw)
        x += f.getlength(ch) + trk


def _draw_marker(final_img, x, y, text, font, trk, col, mf, sf, width, height, mv=None, own=None, bridge=None):
    """🖍 a highlighter stripe in the word's colour, growing left → right (mf 0..1) OVER the word (drawn as
    usual before), the glyphs in dark ink where the stripe already is — like a real highlighter."""
    if mf <= 0.002:
        return
    d0 = ImageDraw.Draw(final_img)
    l_, t_, r_, b_ = d0.textbbox((x, y), text, font=font)
    _ht, _hb = d0.textbbox((x, y), "Hx", font=font)[1], d0.textbbox((x, y), "Hx", font=font)[3]   # 2.22.11: one band per font / size
    t_, b_ = _ht, _hb + 0.06 * getattr(font, "size", 60)
    wlen = font.getlength(text) + trk * max(0, len(text) - 1)
    px, py, rad = 12 * sf, 4 * sf, int(6 * sf)
    x0 = min(x, l_) - px
    rect = [x0, t_ - py, x0 + (wlen + 2 * px) * mf, b_ + py]
    if bridge is not None and mf >= 1.0:   # 2.22.12: one band with the next Marker word
        rect[2] = max(rect[2], bridge - px + 2 * rad)
    lay = Image.new("RGBA", (width, height), (0, 0, 0, 0))
    dd = ImageDraw.Draw(lay)
    from .lyrics import marker_colors as _mc   # 2.22.6: a dark word → a yellow stripe, the word's own colour on it
    _mst, _mink = _mc(col, own)   # 2.22.7: own = the word's own marker colour
    if rect[2] > rect[0] + 1:
        (dd.rounded_rectangle(rect, radius=min(rad, int((rect[2] - rect[0]) / 2)), fill=_mst) if rad > 0 else dd.rectangle(rect, fill=_mst))
    ink = Image.new("RGBA", (width, height), (0, 0, 0, 0))
    _wtext(ImageDraw.Draw(ink), (x, y), text, font, mv, trk, fill=_mink)   # the ink moves with the letters (a move + Marker)
    if mf < 1.0:
        cut = Image.new("L", (width, height), 0)
        ImageDraw.Draw(cut).rectangle([0, 0, int(x + (wlen + 24 * sf) * mf), height], fill=255)
        a = ink.getchannel("A"); ink.putalpha(Image.composite(a, Image.new("L", a.size, 0), cut))
    lay.alpha_composite(ink)
    final_img.alpha_composite(lay)


def _ttext(draw, xy, text, font, trk=0.0, **kw):
    """draw.text with letter spacing: one glyph at a time when tracking ≠ 0 (kerning inside a
    pair is lost then, which is what tracking means anyway)."""
    if not trk:
        draw.text(xy, text, font=font, **kw)
        return
    x, y = xy
    for ch in text:
        draw.text((x, y), ch, font=font, **kw)
        x += font.getlength(ch) + trk


def _draw_accents(final_img, items, afont, a_ascent, acc, style_cfg, sf, width, height,
                  base_stroke, base_sh, base_sh2, grad_layer):
    """✦ accent words: own colour / gradient, stroke, shadow, faux italic — one layer per word."""
    s_w, s_c, so_w, so_c = base_stroke
    st = acc.get("stroke") or {}
    smode = st.get("mode", "inherit")
    if smode == "own":
        s_w, s_c, so_w = int(int(st.get("width", 6)) * sf), tuple(st.get("color", [0, 0, 0, 255])), 0
    elif smode == "none":
        s_w = so_w = 0
    sh = acc.get("shadow") or {}
    hmode = sh.get("mode", "inherit")
    shadows = []
    if hmode == "inherit":
        if base_sh2[0]:
            shadows.append(base_sh2[1:])
        if base_sh[0]:
            shadows.append(base_sh[1:])
    elif hmode == "own":
        shadows.append((int(int(sh.get("offset_x", 0)) * sf), int(int(sh.get("offset_y", 6)) * sf),
                        tuple(sh.get("color", [0, 0, 0, 255])), int(int(sh.get("glow_blur", 0)) * sf)))
    color = tuple(acc.get("color", [255, 90, 44, 255]))
    use_grad = bool(acc.get("gradient"))
    if acc.get("keep_color"):   # ✦ an accent for its font / motion / underline only — the caption's own colour stays
        color = tuple(style_cfg.get("text_color", [255, 255, 255, 255]))
        use_grad = bool((style_cfg.get("gradient") or {}).get("on_text"))
    italic = bool(acc.get("italic"))
    for x, y, text, _act, trk, *_r in items:
        fx = _r[0] if _r else None
        _T = lambda d_, xy_, f_, **kw_: _wtext(d_, xy_, text, f_, fx, trk, **kw_)
        lay = Image.new("RGBA", (width, height), (0, 0, 0, 0))
        for ox, oy, col, blur in shadows:
            sl = Image.new("RGBA", (width, height), (0, 0, 0, 0))
            sw = so_w if so_w > 0 else s_w
            _T(ImageDraw.Draw(sl), (x + ox, y + oy), afont, fill=col, stroke_width=sw, stroke_fill=col)
            if blur > 0:
                sl = sl.filter(ImageFilter.GaussianBlur(blur))
            lay.alpha_composite(sl)
        d = ImageDraw.Draw(lay)
        if so_w > 0:
            _T(d, (x, y), afont, fill=so_c, stroke_width=so_w, stroke_fill=so_c)
        if use_grad:
            if s_w > 0:
                _T(d, (x, y), afont, fill=s_c, stroke_width=s_w, stroke_fill=s_c)
            m = Image.new("L", (width, height), 0)
            _T(ImageDraw.Draw(m), (x, y), afont, fill=255)
            lay.alpha_composite(grad_layer(m))
        elif s_w > 0:
            _T(d, (x, y), afont, fill=color, stroke_width=s_w, stroke_fill=s_c)
        else:
            _T(d, (x, y), afont, fill=color)
        if italic:   # lean the glyphs right around their own baseline
            yb = y + a_ascent
            k = ACCENT_ITALIC
            lay = lay.transform(lay.size, Image.AFFINE, (1, k, -k * yb, 0, 1, 0), resample=Image.BICUBIC)
        final_img.alpha_composite(lay)


def _srt_time(t):
    t = max(0.0, float(t or 0))
    h = int(t // 3600)
    m = int((t % 3600) // 60)
    s = int(t % 60)
    ms = int(round((t - int(t)) * 1000))
    if ms == 1000:            # rounding can spill into the next second
        s += 1
        ms = 0
    return f"{h:02d}:{m:02d}:{s:02d},{ms:03d}"


def to_srt(tagged_events, case=None, min_dur=0.4, orig_words=None):
    """Build an .srt from the SAME events the render burns in.

    The engine emits one event PER WORD (that's how karaoke highlighting works), all sharing
    the caption they belong to — so consecutive events with identical text are merged back
    into one cue. The result therefore matches the burned-in captions exactly: same chunking,
    same line breaks, same timings. No second implementation to drift apart.

    `case` mirrors the style's text case ("uppercase"/"lowercase") when you want the file to
    read like the picture; leave it None to keep the transcript's natural case (better for
    platform captions and for translators).
    """
    # build_events already applied the style's case to the event text, so "natural case" has
    # to come back from the original transcript — matched by the word's start time (unique).
    orig = []
    for w in (orig_words or []):
        try:
            orig.append((float(w.get("start", 0) or 0),
                         str(w.get("text") or w.get("word") or "")))
        except Exception:
            pass
    orig.sort()

    def _wtext(w):
        cur = str(w.get("text") or w.get("word") or "")
        if not orig:
            return cur
        try:
            t = float(w.get("start", 0) or 0)
        except Exception:
            return cur
        # nearest original word by start time (a trim/shift can move it by a millisecond),
        # accepted only when it's the SAME word — so we restore case, never swap words
        best, bd = None, 0.08
        for s, txt in orig:
            d = abs(s - t)
            if d <= bd:
                bd, best = d, txt
        return best if (best and best.lower() == cur.lower()) else cur

    cues = []
    for item in (tagged_events or []):
        e = item[0] if isinstance(item, (list, tuple)) else item
        lines = []
        for line in e.get("lines", []) or []:
            txt = " ".join(_wtext(w) for w in line).strip()
            if txt:
                lines.append(txt)
        if not lines:
            continue
        text = "\n".join(lines)
        if case == "uppercase":
            text = text.upper()
        elif case == "lowercase":
            text = text.lower()
        st_, en_ = float(e.get("start", 0)), float(e.get("end", 0))
        if cues and cues[-1]["text"] == text:      # same caption, next word → extend the cue
            cues[-1]["end"] = max(cues[-1]["end"], en_)
            continue
        cues.append({"start": st_, "end": en_, "text": text})
    out = []
    for i, c in enumerate(cues, 1):
        end = max(c["end"], c["start"] + min_dur)   # a cue shorter than ~0.4s is unreadable
        if i < len(cues):
            end = min(end, cues[i]["start"])        # never overlap the next cue
        out.append(f"{i}\n{_srt_time(c['start'])} --> {_srt_time(end)}\n{c['text']}\n")
    return "\n".join(out)


def _ease_out_cubic(x):
    return 1 - (1 - x) ** 3


def _ease_out_back(x):
    c1 = 1.70158
    c3 = c1 + 1
    return 1 + c3 * (x - 1) ** 3 + c1 * (x - 1) ** 2


def anim_word_state(kind, prog, scale_factor=1.0, strength=1.0):
    """(alpha, scale, dy) for an animating word — the SAME curves the live preview uses,
    so what you watch is what gets rendered. Mirrors animAt() in web/index.html.
    2.22.13 · `strength` (Style → Animation → Word strength, 1 = as before): how far the word moves / grows."""
    p = max(0.0, min(1.0, float(prog)))
    k = max(0.0, min(2.0, float(1.0 if strength is None else strength)))
    if kind == "rise":
        return p, 1.0, (1 - _ease_out_cubic(p)) * 22.0 * scale_factor * k
    if kind == "apple":   # 2.29.0 · a Kinetic word; scale_factor = its size in px
        u = 1 - (1 - p) ** 5
        return min(1.0, u * 1.08), 1.0, (1 - u) * APPLE_DY * scale_factor * k
    if kind == "pop":
        return p, 1.0 - 0.45 * k * (1 - _ease_out_back(p)), 0.0
    if kind == "pulse":   # the spoken word kicks: grows and settles back, always visible
        return 1.0, 1.0 + 0.22 * k * math.sin(math.pi * p), 0.0
    return 1.0, 1.0, 0.0


# ---- 2.27.0 · Apple style: every word floats up from below with a soft fade. 2.27.2 (Val): at the moment it is SAID, like the
# karaoke; a title (all of it at once) sends its words one after another. Mirrors appleSpan / appleAt() in web/js/01_caption_rules.js.
APPLE_STAGGER, APPLE_LEN, APPLE_DY, APPLE_SHARE, APPLE_DONE = 0.075, 2.9, 0.62, 0.6, 0.65


def apple_plan(starts, dur, speed, title=False):
    """([when each word starts], one word's length) in seconds from the caption's start. starts: when the words are said.
    A last word said right before the caption leaves moves faster, so it can be read."""
    n, d = len(starts), max(0.05, float(speed or 0.25)) * APPLE_LEN
    if title:
        f = min(1.0, max(0.1, dur * APPLE_SHARE) / (max(0, n - 1) * APPLE_STAGGER + d))
        return [i * APPLE_STAGGER * f for i in range(n)], d * f
    t0 = [max(0.0, float(x)) for x in starts]
    return t0, min(d, max(0.1, (dur - max(t0, default=0.0)) * 0.8))


def apple_state(t, t0, d, strength, font_px):
    """(alpha, dy) of a word, t seconds after the caption appeared."""
    p = max(0.0, min(1.0, (t - t0) / d))
    u = 1 - (1 - p) ** 5
    k = max(0.0, min(2.0, float(1.0 if strength is None else strength)))
    return min(1.0, u * 1.08), (1 - u) * APPLE_DY * k * font_px


def compose_apple_frame(base, layers, states, out_png, base_alpha=1.0):
    """base / layers: RGBA images (the plate; one per word). states: (alpha, dy) per word."""
    def _fade(im, a):
        if a < 0.999:
            im = im.copy()
            im.putalpha(im.getchannel("A").point(lambda v, _a=a: int(v * _a)))
        return im
    out = Image.new("RGBA", base.size, (0, 0, 0, 0))
    bb = base.getbbox()
    if bb:
        out.alpha_composite(_fade(base.crop(bb), base_alpha), (bb[0], bb[1]))
    for im, (a, dy) in zip(layers, states):
        bb = im.getbbox()
        if a <= 0.002 or bb is None:
            continue
        y = bb[1] + int(round(dy))
        cut = min(bb[3] - bb[1], im.size[1] - y)
        if cut > 0:
            out.alpha_composite(_fade(im.crop((bb[0], bb[1], bb[2], bb[1] + cut)), a), (bb[0], y))
    out.save(out_png)
    return out_png


# ---- caption In / Out: the WHOLE caption (plate included) eases in when it appears and out
# before a gap. Mirrors capIO() in web/index.html — same curves, so preview = render.
def typed_state(starts, lens, cs, ce, t, speed=0.25, title=False, cursor=True):
    """⌨ 2.36.0 · Typewriter, letter by letter: how many letters of every word are there at t, and whether the cursor shows.
    A word is typed from the moment it is said and is done before the next one; a title is typed from its start.
    = typedState in web/js/30_typing.js (compared by tests/test_typing.py)."""
    ci = max(0.012, 0.18 * float(speed or 0.25))
    n, out, last, done = len(starts), [], None, True
    if title:
        total = max(1, sum(lens))
        ci = min(ci, max(0.05, (ce - cs) * 0.55) / total)
        k = int(math.floor((t - cs) / ci + 1e-6)) + 1 if t >= cs else 0
        for ln in lens:
            out.append(max(0, min(ln, k)))
            k -= ln
        done, last = sum(out) >= total, cs + ci * total
    else:
        for i in range(n):
            room = max(0.04, (starts[i + 1] if i + 1 < n else ce) - starts[i])
            c = min(ci, room * 0.8 / max(1, lens[i]))
            k = int(math.floor((t - starts[i]) / c + 1e-6)) + 1 if t >= starts[i] - 1e-6 else 0
            out.append(max(0, min(lens[i], k)))
            if k > 0:
                done, last = k >= lens[i], starts[i] + c * lens[i]
    on = bool(cursor) and last is not None and (not done or max(0.0, t - last) % 0.9 < 0.5)
    return out, on


CUT_READ, CUT_STAY = 0.5, 0.7   # ✂ 2.36.0


def over_cut(start, word_end, cut, natural):
    """✂ 2.36.0 (Val: «50» was there for three frames): the last word is said right before a scene cut → the caption stays over the
    cut until the word can be read. None = it had time, the caption ends on the cut as before. natural = the latest it may stay."""
    if cut - start >= CUT_READ:
        return None
    return max(cut, min(natural, max(start + CUT_STAY, word_end + 0.2)))


def caption_io_state(kin, kout, pin, pout, scale_factor=1.0):
    """(alpha, scale, dy) of the whole caption. pin / pout: 0→1 progress of In / Out (1 = settled)."""
    a, sc, dy = 1.0, 1.0, 0.0
    if kin and kin != "none" and pin < 1.0:
        p = max(0.0, min(1.0, float(pin)))
        a *= 1.0 if kin == "snap" else _ease_out_cubic(p) if kin != "pop" else p
        if kin == "snap":   # ◆ 2.33.0: a hard cut with a small push, never see-through
            sc *= 0.86 + 0.14 * _ease_out_cubic(p)
        elif kin == "pop":
            sc *= 0.7 + 0.3 * _ease_out_back(p)
        elif kin == "rise":
            dy += (1 - _ease_out_cubic(p)) * 40.0 * scale_factor
        elif kin == "drop":
            dy -= (1 - _ease_out_cubic(p)) * 40.0 * scale_factor
    if kout and kout != "none" and pout < 1.0:
        p = max(0.0, min(1.0, float(pout)))
        a *= p
        if kout == "shrink":
            sc *= 0.8 + 0.2 * p
        elif kout == "sink":
            dy += (1 - p) * 30.0 * scale_factor
    return a, sc, dy


def transform_caption_png(src_png, out_png, a, sc, dy):
    """The whole caption frame faded / scaled around its own centre / moved vertically."""
    im = Image.open(src_png).convert("RGBA")
    box = im.getbbox()
    if box is None or a <= 0.002:
        Image.new("RGBA", im.size, (0, 0, 0, 0)).save(out_png)
        return out_png
    out = Image.new("RGBA", im.size, (0, 0, 0, 0))
    crop = im.crop(box)
    cw, ch = crop.size
    if abs(sc - 1.0) > 0.002:
        nw, nh = max(1, int(round(cw * sc))), max(1, int(round(ch * sc)))
        crop = crop.resize((nw, nh), Image.LANCZOS)
    else:
        nw, nh = cw, ch
    cx, cy = (box[0] + box[2]) / 2.0, (box[1] + box[3]) / 2.0
    if a < 1.0:
        crop.putalpha(crop.getchannel("A").point(lambda v, _a=a: int(v * _a)))
    x, y = int(round(cx - nw / 2)), int(round(cy - nh / 2 + dy))
    l, t = max(0, -x), max(0, -y)                       # alpha_composite needs dest ≥ 0: trim what's off-frame
    r, bt = min(nw, im.size[0] - x), min(nh, im.size[1] - y)
    if r > l and bt > t:
        out.alpha_composite(crop.crop((l, t, r, bt)), (x + l, y + t))
    out.save(out_png)
    return out_png


def compose_anim_frame(base_png, word_png, out_png, kind="pop", prog=1.0, scale_factor=1.0, strength=1.0):
    """One animation frame: the settled part of the caption + the new word transformed.

    `base_png` is the caption WITHOUT the new word (plate, scrim and already-spoken words),
    `word_png` is that one word alone on a transparent frame. The word is scaled around its
    own centre / offset vertically and faded, then composited back — so the plate never moves.
    """
    base = Image.open(base_png).convert("RGBA")
    layer = Image.open(word_png).convert("RGBA")
    a, sc, dy = anim_word_state(kind, prog, scale_factor, strength)
    box = layer.getbbox()
    if box is None or a <= 0:
        base.save(out_png)
        return out_png
    if abs(sc - 1.0) > 0.002:
        crop = layer.crop(box)
        cw, ch = crop.size
        nw, nh = max(1, int(round(cw * sc))), max(1, int(round(ch * sc)))
        crop = crop.resize((nw, nh), Image.LANCZOS)
        cx = (box[0] + box[2]) / 2.0
        cy = (box[1] + box[3]) / 2.0
        moved = Image.new("RGBA", layer.size, (0, 0, 0, 0))
        moved.paste(crop, (int(round(cx - nw / 2)), int(round(cy - nh / 2 + dy))), crop)
        layer = moved
    elif abs(dy) > 0.5:
        moved = Image.new("RGBA", layer.size, (0, 0, 0, 0))
        moved.paste(layer, (0, int(round(dy))), layer)
        layer = moved
    if a < 1.0:
        layer.putalpha(layer.getchannel("A").point(lambda v, _a=a: int(v * _a)))
    base.alpha_composite(layer)
    base.save(out_png)
    return out_png


def generate_shadow_asset(video_w, video_h, target_w, target_h, filename):
    img = Image.new("RGBA", (target_w, target_h), (0, 0, 0, 0))
    draw = ImageDraw.Draw(img)
    spread, offset_y = 40, 15
    x0 = (target_w - video_w) / 2 - spread
    y0 = (target_h - video_h) / 2 - spread + offset_y
    x1, y1 = x0 + video_w + spread * 2, y0 + video_h + spread * 2
    draw.rectangle([x0, y0, x1, y1], fill=(0, 0, 0, 200))
    img.filter(ImageFilter.GaussianBlur(35)).save(filename)
