"""💬 2.34.0 · Chat bubbles: every caption is a message. It pops in with typing dots, grows word by word and pushes the last one up.

The look lives in the plate: style["plate"] = {"enabled", "shape": "bubble", "color" (the other person), "color2" (the speaker),
"side": "" (a dialogue, it starts on the left) | "start-right" (… on the right) | "left" | "right" (all on one side)}; the letters: text_color (the other person), line2_color (the speaker).
Proportions and timings: AI Video Library, captions/chat-bubble (docs/CREDITS.md), measured on a 66 px font (U).
= web/js/29_chat.js (chatState is compared with chat_state by tests/test_chat.py).
"""
import math

from PIL import Image, ImageDraw, ImageFilter

U = 66.0            # everything below is in px of a 66 px font
PAD, HEIGHT, RADIUS, GAP, DOTS_W = 50, 128, 58, 28, 180
LINE = 78           # a second line, when the designer breaks one
LEFT, RIGHT = 96, 130   # the margins of a 1080 px frame
WORD_GAP = .24
DOTS_LEAD, DOTS_MIN = .4, .2    # the dots show up to .4 s before the first word, and only if there is a pause for them
TRACK = -.012
ME, THEM = (90, 84, 244, 255), (255, 255, 255, 255)


def is_chat(style):
    p = (style or {}).get("plate") or {}
    return bool(p.get("enabled")) and p.get("shape") == "bubble"


def tag(tagged, cuts=None):
    """Turn the captions of a bubble style into a conversation: whose message, how long its dots play, which one is above it."""
    caps = []   # [first index, last index]
    for i, (e, s) in enumerate(tagged):
        if e.get("lyric") or e.get("title") or not is_chat(s) or not e.get("lines"):
            continue
        k = [(w["text"], w["start"]) for ln in e["lines"] for w in ln]
        if caps and caps[-1][2] == k and caps[-1][1] == i - 1:
            caps[-1][1] = i
        else:
            caps.append([i, i, k])
    if not caps:
        return tagged
    words = lambda c: [w for ln in tagged[c[0]][0]["lines"] for w in ln]
    said = {}   # words of each voice
    for c in caps:
        for w in words(c):
            if w.get("speaker"):
                said[w["speaker"]] = said.get(w["speaker"], 0) + 1
    first = next((w["speaker"] for c in caps for w in words(c) if w.get("speaker")), None) if len(said) > 1 else None   # 2.35.0: two voices: the one who speaks first is on the side where the dialogue starts, everybody else across
    starts = next(((tagged[c[0]][1].get("plate") or {}).get("side") or "" for c in caps if ((tagged[c[0]][1].get("plate") or {}).get("side") or "") not in ("left", "right")), "") == "start-right"
    me, last, hist = starts, None, []
    for c in caps:
        e, s = tagged[c[0]]
        ws = words(c)
        if last is not None and last[-1].get("ends_sentence"):
            me = not me
        sp = next((w["speaker"] for w in ws if w.get("speaker")), None)
        side = (s.get("plate") or {}).get("side") or ""
        mine = side == "right" if side in ("left", "right") else ((sp == first) == starts if first and sp else me)
        w0 = float(ws[0]["start"])
        prev = tagged[c[0] - 1][0] if c[0] else None
        near = prev is not None and prev.get("chat") and float(prev["end"]) >= w0 - .02
        if not near:
            hist = []
        free = max([w0 - DOTS_LEAD, 0.0] + ([float(last[-1]["end"]) + .08] if last is not None and near else [float(prev["end"])] if prev is not None else [])
                   + [float(x) for x in (cuts or []) if x <= w0])
        dots = round(w0 - free, 3) if w0 - free >= DOTS_MIN else 0.0
        if dots:
            e["start"] = round(w0 - dots, 4)
            if near:
                prev["end"] = min(float(prev["end"]), e["start"])
        for i in range(c[0], c[1] + 1):
            ev = tagged[i][0]
            ev["chat"] = {"me": mine, "dots": dots, "prev": [dict(h) for h in hist[-2:]]}
        nxt = tagged[c[1] + 1][0] if c[1] + 1 < len(tagged) else None
        ev = tagged[c[1]][0]
        if nxt is None or float(nxt["start"]) > float(ev["end"]) + .02 or not is_chat(tagged[c[1] + 1][1]) or nxt.get("title") or nxt.get("lyric"):
            ev["chat"]["leave"] = True   # nothing follows: the conversation fades out, once the last word has been read
            top = [float(nxt["start"])] if nxt is not None else []
            ev["end"] = max(float(ev["end"]), min([float(ev["end"]) + .4] + top + [float(x) for x in (cuts or []) if float(x) >= float(ev["end"]) - .001]))
        hist.append({"me": mine, "lines": [[w["text"] for w in ln] for ln in e["lines"]]})
        last = ws
    return tagged


def _c(x):
    return max(0.0, min(1.0, x))


def chat_state(at, starts, widths, dots, end, leave, t):
    """The current bubble at the moment t. at: when it appears; starts: when each word is said; widths: how wide the bubble is with the
    words up to each one (px of a 66 px font). t = None: settled. → {a, sc, w, push, words: [(alpha, dy)], dots: None | (alpha, [dy ×3]), out}"""
    if t is None:
        return {"a": 1.0, "sc": 1.0, "w": widths[-1], "push": 1.0, "words": [(1.0, 0.0)] * len(starts), "dots": None, "out": 1.0}
    p = _c((t - at) / .28) - 1
    v = float(DOTS_W if dots else widths[0])
    for k in range(0 if dots else 1, len(starts)):   # each word pulls the edge from wherever it is now
        s = starts[k] - .04
        if t < s:
            break
        nx = starts[k + 1] - .04 if k + 1 < len(starts) else 1e9
        v += (widths[k] - v) * (1 - (1 - _c((min(t, nx) - s) / .2)) ** 5)
    ws = [(1 - (1 - _c((t - s) / .18)) ** 4) for s in starts]
    D = None
    if dots:
        a = 1 - _c((t - (starts[0] - .05)) / .06)
        if a > 0:
            D = (a, [-13 * math.sin(math.pi / 2 * (1 - abs(1 - 2 * _c((t - at - .1 - .06 * k) / .2)))) ** 2 for k in range(3)])
    return {"a": _c((p + 1) * 1.6), "sc": .5 + .5 * (1 + 2.7 * p ** 3 + 1.7 * p ** 2), "w": v, "push": 1 - (1 - _c((t - at) / .34)) ** 5,
            "words": [(q if t >= s else 0.0, 16 * (1 - q)) for q, s in zip(ws, starts)], "dots": D, "out": _c((end - t) / .15) if leave else 1.0}


def _adv(f, text, trk):
    return f.getlength(text) + trk * len(text)


def _measure(lines, f, fs):
    """Word places: [(line, x, text)] and how far the text goes with the words up to each one, in px of this font."""
    trk, out, ext, far = TRACK * fs, [], [], 0.0
    for li, ln in enumerate(lines):
        x = 0.0
        for w in ln:
            out.append((li, x, w))
            x += _adv(f, w, trk)
            far = max(far, x)
            ext.append(far)
            x += WORD_GAP * fs
    return out, ext


def _tail(k, ox, oy, right):
    """The little hook at the foot of the bubble (a 46 × 46 box, k = scale), as a polygon."""
    P = lambda a, b, c, d, n=14: [tuple((1 - q) ** 3 * a[i] + 3 * (1 - q) ** 2 * q * b[i] + 3 * (1 - q) * q * q * c[i] + q ** 3 * d[i] for i in (0, 1))
                                  for q in [j / n for j in range(n + 1)]]
    pts = P((14, 0), (14, 24), (10, 38), (0, 45)) + P((0, 45), (18, 47), (34, 42), (46, 30))
    return [(ox + ((46 - x) if right else x) * k, oy + y * k) for x, y in pts]


def _case(t, c):
    return t.upper() if c == "uppercase" else t.lower() if c == "lowercase" else t


def _bubble(lines, me, S, W, fonts, style, st=None, colors=None):
    """One bubble on its own small layer → (image, x of its left edge inside, width, height)."""
    from .subtitles import load_font
    fp, fs = fonts
    k = fs / U
    f = load_font(fp, fs)
    pos, ext = _measure(lines, f, fs)
    full = ext[-1] + 2 * PAD * k
    room = W - (LEFT + RIGHT) * W / 1080.0
    if full > room:   # a long message: this bubble gets smaller letters
        return _bubble(lines, me, S, W, (fp, max(8, int(fs * room / full))), style, st, colors)
    s = st(ext, k) if st else None
    w = (s["w"] * k) if s else full
    h = (HEIGHT + LINE * (len(lines) - 1)) * k
    m = int(math.ceil(60 * k))   # room for the shadow and the hook
    iw, ih = int(math.ceil(max(w, full) + 2 * m)), int(math.ceil(h + 2 * m))
    x0 = m if not me else iw - m - w
    pl = style.get("plate") or {}
    bg = tuple(int(v) for v in ((pl.get("color2") or ME) if me else (pl.get("color") or THEM)))
    fg = tuple(int(v) for v in ((style.get("line2_color") or THEM) if me else (style.get("text_color") or (21, 20, 31, 255))))
    q = 3
    skin = Image.new("L", (iw * q, ih * q), 0)
    d = ImageDraw.Draw(skin)
    d.rounded_rectangle([x0 * q, m * q, (x0 + w) * q, (m + h) * q], radius=min(RADIUS * k, w / 2, h / 2) * q, fill=255)
    body = skin.resize((iw, ih), Image.LANCZOS)
    tx = x0 + w - 34 * k if me else x0 - 12 * k
    d.polygon(_tail(k * q, tx * q, (m + h - 46 * k) * q, me), fill=255)
    skin = skin.resize((iw, ih), Image.LANCZOS)
    alpha = bg[3] / 255.0 if len(bg) > 3 else 1.0
    if alpha < 1:
        skin = skin.point(lambda v: int(v * alpha))
    im = Image.new("RGBA", (iw, ih), (0, 0, 0, 0))
    sh = Image.new("L", (iw, ih), 0)
    sh.paste(skin, (0, int(round(16 * k))))
    im.putalpha(sh.filter(ImageFilter.GaussianBlur(13 * k)).point(lambda v: int(v * .32)))
    lay = Image.new("RGBA", (iw, ih), bg[:3] + (0,))
    lay.putalpha(skin)
    im.alpha_composite(lay)
    txt = Image.new("RGBA", (iw, ih), fg[:3] + (0,))
    trk = TRACK * fs
    if s and s["dots"]:
        big = Image.new("L", (iw * q, ih * q), 0)
        dd = ImageDraw.Draw(big)
        for i, dy in enumerate(s["dots"][1]):
            cx, cy = x0 + (47 + 11 + 34 * i) * k, m + (h - HEIGHT * k) / 2 + (64 + dy) * k
            dd.ellipse([(cx - 11 * k) * q, (cy - 11 * k) * q, (cx + 11 * k) * q, (cy + 11 * k) * q], fill=int(255 * .4 * s["dots"][0]))
        t_ = Image.new("RGBA", (iw, ih), fg[:3] + (0,))
        t_.putalpha(big.resize((iw, ih), Image.LANCZOS))
        txt.alpha_composite(t_)
    for i, (li, x, w_) in enumerate(pos):
        a, dy = s["words"][i] if s else (1.0, 0.0)
        if a <= .004:
            continue
        g = Image.new("L", (iw, ih), 0)
        gd = ImageDraw.Draw(g)
        y = m + (86 + LINE * li + dy) * k
        for j, ch in enumerate(w_):
            gd.text((x0 + PAD * k + x + f.getlength(w_[:j + 1]) - f.getlength(ch) + trk * j, y), ch, font=f, fill=255, anchor="ls")
        col = (colors[i] if colors and colors[i] else fg)
        op = a * (col[3] / 255.0 if len(col) > 3 else 1.0)
        t_ = Image.new("RGBA", (iw, ih), tuple(int(v) for v in col[:3]) + (0,))
        t_.putalpha(g.point(lambda v, _o=op: int(v * _o)) if op < 1 else g)
        txt.alpha_composite(t_)
    from PIL import ImageChops
    txt.putalpha(ImageChops.multiply(txt.getchannel("A"), body))   # the letters stay inside while the bubble is still growing
    im.alpha_composite(txt)
    return im, x0, w, h, m


def _fade(im, a):
    if a < .999:
        im.putalpha(im.getchannel("A").point(lambda v: int(v * a)))
    return im


def state_key(event, t):
    """The same key = the same picture (the render keeps one frame on screen instead of drawing it again)."""
    s = _state(event, t)([100.0] * sum(len(ln) for ln in event["lines"]), 1.0)
    s["w"] = round(_state(event, t)([100.0 * (i + 2) for i in range(sum(len(ln) for ln in event["lines"]))], 1.0)["w"], 1)
    r = lambda v: tuple(r(x) for x in v) if isinstance(v, (list, tuple)) else round(v, 3) if isinstance(v, float) else v
    return tuple((k, r(v)) for k, v in sorted(s.items()))


def _state(event, t):
    ch = event["chat"]
    starts = [float(w["start"]) for ln in event["lines"] for w in ln]
    return lambda ext, k: chat_state(starts[0] - float(ch.get("dots") or 0), starts, [x / k + 2 * PAD for x in ext], float(ch.get("dots") or 0),
                                     float(event["end"]), bool(ch.get("leave")), t)


def render_png(event, filename, W, H, font_path, style, scale=1.0, t=None):
    """The conversation at the moment t (None = the message is whole and still)."""
    ch, case = event["chat"], style.get("text_case")
    fs = max(8, int(float(style.get("font_size", 66)) * scale))
    acc = {"a1": style.get("accent") or {}, **{str(a.get("id")): a for a in (style.get("accents") or []) if isinstance(a, dict)}}
    flat = [w for ln in event["lines"] for w in ln]
    cols = [((acc.get("a1" if w["accent"] is True else str(w["accent"])) or acc["a1"]).get("color") if w.get("accent") else None) for w in flat]
    keep = {}

    def st(ext, k):
        keep["s"] = _state(event, t)(ext, k)
        return keep["s"]

    im, x0, w, h, m = _bubble([[_case(x["text"], case) for x in ln] for ln in event["lines"]], ch["me"], None, W, (font_path, fs), style, st, cols)
    s = keep["s"]
    out = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    k, L, R = fs / U, LEFT * W / 1080.0, W - RIGHT * W / 1080.0
    top = H - float(style.get("margin_bottom", 560)) * (H / 1920.0) - h / 2
    y = top
    for n, p in enumerate(reversed(ch.get("prev") or [])):   # the last message, then the one that is leaving
        a = s["out"] * (1.0 if n == 0 else 1 - s["push"])
        pi, px, pw, ph, pm = _bubble([[_case(x, case) for x in ln] for ln in p["lines"]], p["me"], None, W, (font_path, fs), style)
        y = (top + (h - ph) - (h + GAP * k) * s["push"]) if n == 0 else y - ph - GAP * k
        if a > .004:
            _put(out, _fade(pi, a), (R - pw if p["me"] else L) - px, y - pm)
    if s["a"] * s["out"] > .004:
        X, Y = (R - w if ch["me"] else L) - x0, top - m
        im = _fade(im, s["a"] * s["out"])
        sc = s["sc"]
        if abs(sc - 1) > .002:   # it grows from its hook
            ax, ay = x0 + (w if ch["me"] else 0), m + h
            nw, nh = max(1, int(round(im.width * sc))), max(1, int(round(im.height * sc)))
            X, Y = X + ax - ax * nw / im.width, Y + ay - ay * nh / im.height
            im = im.resize((nw, nh), Image.LANCZOS)
        _put(out, im, X, Y)
    out.save(filename)
    return filename


def _put(out, im, x, y):
    x, y = int(round(x)), int(round(y))
    l, t = max(0, -x), max(0, -y)
    if l or t:
        if l >= im.width or t >= im.height:
            return
        im = im.crop((l, t, im.width, im.height))
    if x + l < out.width and y + t < out.height:
        out.alpha_composite(im, (x + l, y + t))
