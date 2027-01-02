"""◐ 2.37.0 · Difference: the letters take the colour opposite to the picture under them (Photoshop / AE «Difference» with white).

Where it is on: style["blend"] = "all" (the whole caption) or "key" (only the accent words); in Kinetic it belongs to the look
(LOOKS[...]["blend"] = "key": the key word). The caption pictures are drawn without knowing the video, so the blended letters are
drawn in a marker colour and then taken out of the picture into a mask (split); ffmpeg turns the video over under that mask (graph).
The plain «opposite» of a middle tone is a middle tone and the word is gone: so the letter keeps the opposite COLOUR, made stronger
(GAIN), and only its brightness is pushed (M) to light, or to dark on a really light picture (T). 2.37.3 (Val): it used to be pushed
to plain white / black, half a digit black and half white. = blendDraw() in web/js/31_blend.js: change both."""
import copy
import os
import re
from PIL import Image, ImageChops

MARK = (255, 0, 255, 255)
STEP = 72          # the brightness is read in big soft cells, so a whole word turns over and not a half of a letter
FINE = 8           # ... and the change itself is drawn at 1/8 of the frame: a short edge, no grey in between
# how much a letter is pushed (M) and where to (T: 1 = white, 0 = black), by the brightness L (0..1) under it
GAIN = 1.7         # how much stronger the opposite colour is
LIGHT, DARK = 219, 31   # the brightness the letters are pushed to
# skin, wood, clothes keep light letters; dark ones only where the picture is really light
M_FF = "255*clip(1.35*(1-pow(abs(val/255-0.62)/0.55,1.5)),0,0.92)"
T_FF = f"{DARK}+{LIGHT - DARK}*(1-st(0,clip((val/255-0.68)/0.05,0,1))*ld(0)*(3-2*ld(0)))"


def mode(style, event=None):
    style = style or {}
    if event is not None and event.get("lyric") or (event is None and (style.get("lyrics") or {}).get("enabled")):
        from . import lyrics as _ly
        return (_ly.LOOKS.get(str((style.get("lyrics") or {}).get("look") or "")) or {}).get("blend") or ""
    v = str(style.get("blend") or "")
    return v if v in ("all", "key") and not (event or {}).get("chat") else ""


def _acc(a):
    a = dict(a or {})
    a.update(color=list(MARK), gradient=False, keep_color=False, stroke={"mode": "none"}, shadow={"mode": "none"})
    if (a.get("plate") or {}).get("enabled"):
        a["plate"] = dict(a["plate"], enabled=False)
    return a


def prep(event, style):
    """-> (event, style) with the blended letters in the marker colour, or the same two when it is off."""
    m = mode(style, event)
    if not m:
        return event, style
    if event.get("lyric"):
        event = dict(event, lyric=dict(event["lyric"]))
        event["lyric"]["words"] = [w if m == "key" and w.get("role") != "hero" else
                                   dict(w, color=list(MARK), grad=None, halo=None, mirror=None, noshadow=True, astroke={"width": 0, "color": [0, 0, 0, 255]}, plate=None)
                                   for w in (event["lyric"].get("words") or [])]
        return event, style
    s = copy.deepcopy(style)
    s["accent"] = _acc(s.get("accent"))
    if s.get("accents"):
        s["accents"] = [_acc(a) for a in s["accents"]]
    if m == "all":
        s.update(text_color=list(MARK), stroke_on=False, palette_on=False)
        s.pop("line2_color", None)
        for k in ("shadow", "shadow2", "plate", "plate_shadow", "karaoke_plate", "scrim"):
            if s.get(k):
                s[k] = dict(s[k], enabled=False)
        if s.get("karaoke"):
            s["karaoke"] = dict(s["karaoke"], active_color=list(MARK))
        if s.get("gradient"):
            s["gradient"] = dict(s["gradient"], on_text=False, on_active=False)
    return event, s


def split(im):
    """RGBA with marker letters -> (the picture without them, their mask «L» or None)."""
    im = im.convert("RGBA")
    box = im.getbbox()
    if not box:
        return im, None
    c = im.crop(box)
    r, g, b, a = c.split()
    k = ImageChops.subtract(ImageChops.darker(r, b), g)          # how much of the marker is in the pixel
    d = ImageChops.multiply(a, k)
    if d.getextrema()[1] < 2:
        return im, None
    rest = Image.merge("RGBA", (ImageChops.subtract(r, k), g, ImageChops.subtract(b, k), ImageChops.subtract(a, d)))
    out = Image.new("RGBA", im.size, (0, 0, 0, 0))
    out.paste(rest, box[:2])
    mask = Image.new("L", im.size, 0)
    mask.paste(d, box[:2])
    return out, mask


def flat(im, demo=False):
    """No video to turn over (a transparent export, a picture of a preset): white letters; demo = light on the left, dark on the right."""
    out, mask = split(im)
    if mask is None:
        return out
    ink = Image.new("RGBA", im.size, (98, 240, 255, 255) if demo else (255, 255, 255, 255))
    if demo:
        x0, y0, x1, y1 = mask.getbbox()
        ink.paste((16, 24, 64, 255), ((x0 + x1) // 2, 0, im.size[0], im.size[1]))
    ink.putalpha(mask)
    return Image.alpha_composite(ink, out)


def mine(fn, only):
    n = re.match(r"sub_(\d+)", fn)
    return bool(n) and int(n.group(1)) in only


def split_track(sub_dir, listing, only):
    """only = the numbers of the events that are blended (another caption may have pink letters of its own). Every picture of the caption track (concat list) is split in place; -> (the list of masks, their common box) or None."""
    seen, box, size = {}, None, None
    with open(listing, encoding="utf-8") as f:
        rows = f.read().split("\n")
    for row in rows:
        if not row.startswith("file '"):
            continue
        fn = row[6:-1]
        if fn in seen:
            continue
        if not mine(fn, only):
            seen[fn] = "m_blank.png"
            continue
        p = os.path.join(sub_dir, fn)
        with Image.open(p) as im:
            im.load()
            rest, mask = split(im)
            size = im.size
        if mask is None:
            seen[fn] = "m_blank.png"
            continue
        rest.save(p, compress_level=1)
        seen[fn] = "m_" + os.path.basename(fn)
        mask.save(os.path.join(sub_dir, seen[fn]), compress_level=1)
        q = mask.getbbox()
        box = q if box is None else (min(box[0], q[0]), min(box[1], q[1]), max(box[2], q[2]), max(box[3], q[3]))
    if box is None:
        return None
    Image.new("L", size, 0).save(os.path.join(sub_dir, "m_blank.png"))
    out = os.path.join(sub_dir, "masks.txt")
    with open(out, "w", encoding="utf-8") as f:
        f.write("\n".join(f"file '{seen[r[6:-1]]}'" if r.startswith("file '") else r for r in rows))
    W, H = size
    x0, y0 = max(0, box[0] - STEP) // STEP * STEP, max(0, box[1] - STEP) // STEP * STEP
    x1, y1 = min(W, -(-(box[2] + STEP) // STEP) * STEP), min(H, -(-(box[3] + STEP) // STEP) * STEP)
    return out, (x0, y0, x1 - x0, y1 - y0)


def graph(src, mask_in, box, out):
    """ffmpeg: the part of the picture under the captions, turned over and pushed, cut out by the mask and laid back."""
    x, y, w, h = box
    sw, sh = max(2, round(w / STEP)), max(2, round(h / STEP))
    Y = (.299, .587, .114)
    row = ":".join(str(v) for v in Y)
    lum = "colorchannelmixer=" + ":".join([row + ":0"] * 3)
    # the opposite colour without its brightness, halved and moved to the middle: 127.5 - GAIN/2 * (c - Y)
    col = "colorchannelmixer=" + ":".join(":".join(f"{GAIN / 2 * (Y[k] - (k == c)):.5f}" for k in range(3)) + ":0.5" for c in range(3))
    up = f"scale={w}:{h}:flags=bicubic"
    return (f"{src}split=2[bd0][bd1]; [bd1]crop={w}:{h}:{x}:{y},format=gbrp,split=3[bd2][bd3][bd6]; [bd2]{lum},negate[bdi]; "
            f"[bd6]format=gbrap,{col},format=gbrp[bdo]; "
            f"[bd3]scale={sw}:{sh}:flags=area,{lum},scale={max(2, w // FINE)}:{max(2, h // FINE)}:flags=bicubic,split=2[bd4][bd5]; "
            f"[bd4]lutrgb=r='{M_FF}':g='{M_FF}':b='{M_FF}',{up}[bdm]; [bd5]lutrgb=r='{T_FF}':g='{T_FF}':b='{T_FF}',{up}[bdt]; "
            f"[bdi][bdt][bdm]maskedmerge[bdy]; [bdo][bdy]blend=all_mode=linearlight[bdc]; "
            f"[{mask_in}:v]crop={w}:{h}:{x}:{y},format=gray[bda]; [bdc][bda]alphamerge[bdw]; "
            f"[bd0][bdw]overlay={x}:{y}:format=rgb{out}; ")
