"""Style schema, loading and defaults.

A *style* is the JSON object the design editor produces (font, colors, stroke,
shadow, plate, karaoke...). It is the single source of truth shared by the
browser preview and the Pillow/ffmpeg renderer, so what you see is what you export.
"""
import os
import json

STYLES_DIR = os.environ.get("CS_STYLES_DIR", "styles")
# OFFICIAL presets ship with the code (curated by the team, versioned, read-only here).
# Custom/team presets live in STYLES_DIR (a shared Drive folder or a local fallback).
# The two are merged when listing so every Assembler shows official + everyone's custom.
OFFICIAL_STYLES_DIR = os.environ.get("CS_OFFICIAL_STYLES_DIR", "")
FONTS_DIR = os.environ.get("CS_FONTS_DIR", "fonts")


def _json_names(d):
    if not d or not os.path.isdir(d):
        return []
    return [f[:-5] for f in os.listdir(d) if f.endswith(".json")]

DEFAULT_STYLE = {
    "font_name": "Poppins-Bold.ttf",
    "font_size": 80,
    "text_color": [255, 255, 255, 255],
    "text_case": "uppercase",          # uppercase | lowercase | ""
    "wrap_mode": "chars",              # "chars" (guarantees width fit) | "words" | "one" (one word on screen, ◆ 2.33.0)
    "max_chars_per_line": 15,          # used when wrap_mode == "chars"
    "words_per_line": 3,               # used when wrap_mode == "words"
    "max_lines": 2,                    # 1 or 2 lines on screen
    "line_spacing": 10,
    "margin_bottom": 320,
    "box_offset_y": 0,                 # nudge plate/highlight box up(+)/down(-), text stays
    "force_single_line": False,
    "punctuation": False,              # False = clean look but ? and ! stay; "off" = no end marks at all; True = as transcribed
    "hold_last": False,                # False = last caption gets a short tail (never sits on a packshot); True = it stays to the clip end
    "stroke_on": True,                 # master on/off for the whole outline (inner + outer = double stroke)
    "stroke": {"width": 0, "color": [0, 0, 0, 255]},
    "stroke_outer": {"width": 0, "color": [0, 0, 0, 255]},
    "shadow": {"enabled": False, "offset_x": 0, "offset_y": 8, "glow_blur": 0, "color": [0, 0, 0, 255]},   # shadow on the WORDS (works even under a plate)
    "shadow2": {"enabled": False, "offset_x": 0, "offset_y": 4, "glow_blur": 0, "color": [0, 0, 0, 255]},  # optional SECOND word shadow, layered under the first (double-shadow look)
    "plate_shadow": {"enabled": False, "offset_x": 0, "offset_y": 8, "glow_blur": 0, "color": [0, 0, 0, 255]},  # drop shadow of the plate / word-plate
    "plate": {"enabled": False, "per_line": False, "color": [0, 0, 0, 160], "pad_x": 30, "pad_y": 15, "border_radius": 15},
    "scrim": {"enabled": False, "color": [0, 0, 0, 150], "pad": 40, "feather": 70, "fade": 0.25},  # soft dark band behind text for light footage; fade = seconds it eases in before the first caption / out after the last
    "gradient": {"colors": [[255, 90, 44, 255], [255, 212, 0, 255]], "direction": "vertical",
                 "on_text": False, "on_active": False, "on_plate": False},
    "karaoke": {"enabled": True, "active_color": [255, 212, 0, 255]},
    # ✦ accent words (Sentences): their own look INSIDE the caption. font_name "" = the caption's font;
    # case "" = as the caption; stroke / shadow mode: inherit (the caption's) · own · none
    "accent": {"color": [255, 90, 44, 255], "gradient": False, "font_name": "", "italic": False, "scale": 1.0,
               "case": "", "stroke": {"mode": "inherit", "width": 6, "color": [0, 0, 0, 255]},
               "shadow": {"mode": "inherit", "offset_x": 0, "offset_y": 6, "glow_blur": 0, "color": [0, 0, 0, 255]},
               "plate": {"enabled": False, "color": [255, 255, 255, 255], "pad_x": 14, "pad_y": 6, "border_radius": 10}},
    "karaoke_plate": {"enabled": False, "color": [255, 92, 57, 255], "pad_x": 14, "pad_y": 6, "border_radius": 10},
}

# Per-format scale factors (matches the original engine behaviour).
DEFAULT_SCALE_FACTORS = {"9:16": 1.0, "1:1": 0.65, "16:9": 0.50}


def _deep_merge(base: dict, override: dict) -> dict:
    out = dict(base)
    for k, v in (override or {}).items():
        if isinstance(v, dict) and isinstance(out.get(k), dict):
            out[k] = _deep_merge(out[k], v)
        else:
            out[k] = v
    return out


def normalize(style: dict) -> dict:
    """Fill any missing keys with defaults so the renderer never KeyErrors."""
    return _deep_merge(DEFAULT_STYLE, style or {})


def list_styles(styles_dir: str = None) -> list:
    """Names available to the UI = official (shipped) + custom (shared/local), de-duped.
    A custom preset that shares a name with an official one wins (user override)."""
    d = styles_dir or STYLES_DIR
    names = set(_json_names(OFFICIAL_STYLES_DIR)) | set(_json_names(d))
    return sorted(names)


def load_style(name: str, styles_dir: str = None) -> dict:
    d = styles_dir or STYLES_DIR
    fname = name if name.endswith(".json") else name + ".json"
    # custom/shared dir wins over official, so a user override of an official name works
    for base in (d, OFFICIAL_STYLES_DIR):
        if not base:
            continue
        path = os.path.join(base, fname)
        if os.path.exists(path):
            with open(path, "r", encoding="utf-8") as f:
                return normalize(json.load(f))
    raise FileNotFoundError(name)


def safe_name(name: str) -> str:
    """Preset name → file name. 2.26.0: «+ ( ) & ' ,» stay — «Title - Caps + Script» was saved as a second preset
    without the «+» and the original never changed."""
    return "".join(c for c in name if c.isalnum() or c in " _-+()&',").strip() or "style"


def shadowed_names(styles_dir: str = None) -> list:
    """Official presets hidden by a custom one with the same name (custom wins in load_style)."""
    d = styles_dir or STYLES_DIR
    if not OFFICIAL_STYLES_DIR or os.path.abspath(d) == os.path.abspath(OFFICIAL_STYLES_DIR):
        return []
    return sorted(set(_json_names(OFFICIAL_STYLES_DIR)) & set(_json_names(d)))


def save_style(name: str, style: dict, styles_dir: str = None) -> str:
    d = styles_dir or STYLES_DIR
    os.makedirs(d, exist_ok=True)
    safe = safe_name(name)
    path = os.path.join(d, safe + ".json")
    with open(path, "w", encoding="utf-8") as f:
        json.dump(style, f, ensure_ascii=False, indent=2)
    return path


def delete_style(name: str, styles_dir: str = None) -> bool:
    """Delete a custom style by name from the custom styles dir. Returns True if removed."""
    d = styles_dir or STYLES_DIR
    safe = safe_name(name)
    path = os.path.join(d, safe + ".json")
    if os.path.exists(path):
        os.remove(path)
        return True
    return False


# Where to look for fonts beyond the bundled fonts/ dir. macOS keeps Arial Black,
# Helvetica, etc. here, so a style that names "Arial Black.ttf" just works on a Mac
# without the user copying anything in.
SYSTEM_FONT_DIRS = [
    "/System/Library/Fonts",
    "/System/Library/Fonts/Supplemental",
    "/Library/Fonts",
    os.path.expanduser("~/Library/Fonts"),
    "/usr/share/fonts",
    "/usr/share/fonts/truetype",
]


def resolve_font(font_name: str, fonts_dir: str = None):
    """Find a usable font file for `font_name`.

    Search order: explicit path -> bundled fonts/ -> system font dirs (recursively).
    Returns a path, or None to let the renderer use its scaled default fallback.
    """
    d = fonts_dir or FONTS_DIR
    if not font_name:
        return None
    if os.path.isabs(font_name) and os.path.exists(font_name):
        return font_name

    base = os.path.basename(font_name)
    # 1a) exact path inside fonts/ (supports subfolders: "Poppins/Poppins-Bold.ttf")
    rel = os.path.join(d, font_name)
    if os.sep in font_name and os.path.exists(rel):
        return rel
    # 1b) flat file in fonts/
    local = os.path.join(d, base)
    if os.path.exists(local):
        return local
    # 1c) same filename anywhere under fonts/ — so styles saved before a font was moved into a
    # family subfolder keep working (font_name is stored as a bare filename in older presets)
    if os.path.isdir(d):
        for _b, _dirs, _files in os.walk(d):
            if base in _files:
                return os.path.join(_b, base)
    # 2) system font dirs (exact filename match, recursive)
    for root_dir in SYSTEM_FONT_DIRS:
        if not os.path.isdir(root_dir):
            continue
        for dirpath, _, files in os.walk(root_dir):
            if base in files:
                return os.path.join(dirpath, base)
    return None


# ---- 2.22.14 · fonts without the letters of the text (Val: Cyrillic captions in Poppins → ☒☒☒ boxes in the render;
# the browser preview quietly used a system font, so it looked fine there). A font that lacks a letter of the caption is
# swapped, for that caption only, for the nearest font of the same feel that has all of them. The preview gets the same
# names from /api/layout (event "fonts"), Kinetic gets them in its placed words — preview = render.
FONT_FALLBACK = {
    "AbrilFatface-Regular": "PlayfairDisplay-ExtraBold.ttf", "Anton-Regular": "Oswald-Bold.ttf",
    "ArchivoBlack-Regular": "Montserrat/Montserrat-Black.ttf", "BebasNeue-Regular": "Oswald-Bold.ttf",
    "Bungee-Regular": "Unbounded/static/Unbounded-Black.ttf", "DMSerifDisplay-Regular": "PlayfairDisplay-ExtraBold.ttf",
    "DMSerifDisplay-Italic": "Lora/Lora-BoldItalic.ttf", "DancingScript-Bold": "Caveat-Bold.ttf",
    "Figtree-Regular": "Montserrat/Montserrat-Regular.ttf", "Figtree-Bold": "Inter_24pt-Bold.ttf",
    "Figtree-ExtraBold": "Raleway/Raleway-ExtraBold.ttf", "Figtree-Black": "Montserrat/Montserrat-Black.ttf",
    "FrancoisOne-Regular": "Oswald-Bold.ttf", "InstrumentSerif-Regular": "Lora/Lora-Bold.ttf",
    "InstrumentSerif-Italic": "Lora/Lora-BoldItalic.ttf", "Lato-Black": "Roboto/Roboto-ExtraBold.ttf",
    "PermanentMarker-Regular": "Caveat-Bold.ttf", "Poppins-Bold": "Montserrat/Montserrat-SemiBold.ttf",
    # 2.30.2: Poppins in five weights — the light ones stay light in Cyrillic too (Line Bold needs the difference)
    "Poppins-Light": "Montserrat/Montserrat-Regular.ttf", "Poppins-Regular": "Montserrat/Montserrat-Regular.ttf",
    "Poppins-ExtraBold": "Montserrat/Montserrat-Black.ttf", "BarlowCondensed-Bold": "Oswald-Bold.ttf",   # 2.32.0
    "Poppins-SemiBold": "Montserrat/Montserrat-SemiBold.ttf", "Poppins-MediumItalic": "Montserrat/Montserrat-Regular.ttf",
    "Shrikhand-Regular": "Rubik/Rubik-Black.ttf", "SpaceGrotesk-Regular": "Montserrat/Montserrat-Regular.ttf",
    "SpaceGrotesk-Medium": "Montserrat/Montserrat-Regular.ttf", "SpaceGrotesk-SemiBold": "Rubik/Rubik-SemiBold.ttf",
    "SpaceGrotesk-Bold": "Inter_24pt-Bold.ttf", "Syne-SemiBold": "Unbounded/static/Unbounded-SemiBold.ttf",
    "Syne-Bold": "Unbounded/static/Unbounded-SemiBold.ttf", "Syne-ExtraBold": "Unbounded/static/Unbounded-Bold.ttf",
    "SyneMono-Regular": "Rubik/Rubik-SemiBold.ttf", "SyneTactile-Regular": "Caveat-Bold.ttf",
}
_FB_LAST = ("Montserrat/Montserrat-SemiBold.ttf", "Roboto/Roboto-ExtraBold.ttf", "Inter_24pt-Bold.ttf")
_COVER = {}


def font_covers(font_name, text):
    """True when the font draws every letter of `text` (spaces, digits and marks it lacks count as well).
    No extra library: a missing letter renders as the font's «.notdef» box — the same bitmap as a private-use char."""
    path = resolve_font(font_name)
    if not path:
        return True   # the renderer's own fallback — nothing better to offer
    chars = {c for c in str(text or "") if not c.isspace()}
    if not chars:
        return True
    from PIL import ImageFont
    k = path
    ent = _COVER.get(k)
    if ent is None:
        try:
            f = ImageFont.truetype(path, 48)
            nd = bytes(f.getmask("\ue000"))   # what «missing» looks like in this font
        except Exception:
            return True
        ent = _COVER[k] = {"font": f, "nd": nd, "ok": {}}
    for c in chars:
        r = ent["ok"].get(c)
        if r is None:
            try:
                r = bytes(ent["font"].getmask(c)) != ent["nd"] or c == "\ue000"
            except Exception:
                r = True
            ent["ok"][c] = r
        if not r:
            return False
    return True


def font_for_text(font_name, text):
    """The font to draw `text` with: its own when it has all the letters, else the nearest one that does."""
    if not font_name or font_covers(font_name, text):
        return font_name
    stem = os.path.splitext(os.path.basename(str(font_name)))[0]
    for cand in ((FONT_FALLBACK.get(stem),) + _FB_LAST):
        if cand and font_covers(cand, text):
            return cand
    return font_name
