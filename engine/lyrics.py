"""🎵 Lyrics mode (SUNO creatives): kinetic, non-linear captions sung word by word.

A song is cut into BLOCKS (a sung phrase). Inside a block every word gets a ROLE:
  hero  — 1–2 key words, huge and coloured ("7-minute", "Summer"),
  mid   — the next important words, medium,
  small — the glue ("and", "to", "isn't"), small and white.
Consecutive words of one role share a line, lines are stacked tight and aligned left /
right / stairs / zigzag, and the block sits somewhere in a zone of the frame. Words
appear exactly when sung (typewriter) and stay until the block changes.

Everything the designer changes lives ON THE WORDS, so undo / save / projects keep it:
  w["lrole"]  = "hero" | "mid" | "small"   — the word's role (overrides the auto pick)
  w["lcol"]   = "1" | "2" | "g"            — a hero word's colour: A⁺ colour 1 / 2 / their gradient
  w["lseed"]  = int   (first word of a block) — 🎲 another composition for that block
  w["lpos"]   = {"dx", "dy"} px (first word of a block) — the block moved
  w["lline"]  = {"dx", "dy"} px (first word of a line) — the line moved
  w["lrot"]   = degrees (first word of a line) — the line turned (↶ ↷ / R+Shift+drag)
  w["lwrot"]  = degrees — the word turned on its own (R + drag)
  w["lsc"]    = × — the word's own size (word bar − / +, or S + drag)
  w["lsl"]    = × (first word of a line) — the line's size (S + Shift + drag)
  w["lsb"]    = × (first word of a block) — the block's size (S + Alt + drag)
  w["lnx"]    = px — the word slid along its line (its rail)
  w["lny"]    = px — the word lifted off its line (Cmd+drag: one word anywhere)
  w["brk"]    = "soft" → a new block after this word, "nl" → a new line after it
  w["paint"]  = a 🎭 character colour

The layout is computed HERE once (server) — the preview just draws the placed words, and
the render draws the very same ones, so what you see is what you get.
Coordinates: x = px from the frame CENTRE (1080-wide reference), y = px from the block
centre, block centre = yc × frame height. A 1:1 / 16:9 render scales px by scale_factor.
"""
import math
import re
import zlib
try:
    import random
except ImportError:      # a frozen .app without the stdlib module — a tiny seeded PRNG is all we need
    class _R:
        def __init__(self, seed=0):
            self.s = (int(seed) & 0xFFFFFFFF) or 1
        def random(self):
            self.s = (1103515245 * self.s + 12345) & 0x7FFFFFFF
            return self.s / 0x7FFFFFFF
        def randrange(self, n):
            return int(self.random() * n) % max(1, n)
        def choice(self, seq):
            return seq[self.randrange(len(seq))]
    class random:            # noqa: N801 — same surface as the module
        Random = _R

from PIL import Image, ImageDraw, ImageFont, ImageFilter, ImageChops

from . import styles as st

REF_W = 1080
SMALL_WORDS = set("""a an the to of in on at for and or but with by as is are was were be been am
isn't aren't wasn't don't doesn't didn't can't won't my your our his her their this that these those it its
i i'm i've i'll we we're we've you you're you'll you've he she they so just how can could would will from
until till than then if when what who all up out into over no not do does did has have had me us them""".split())

LOOKS = {
    # the WalkFit blue / yellow serif look (example 1)
    "serif_bold": {
        "base": 150, "scales": {"small": 0.40, "mid": 0.58, "hero": 1.0},
        "fonts": {"small": "PlayfairDisplay-ExtraBold.ttf", "mid": "PlayfairDisplay-ExtraBold.ttf",
                  "hero": "PlayfairDisplay-ExtraBold.ttf"},
        "colors": {"small": [255, 255, 255, 255], "mid": [247, 201, 72, 255],
                   "hero": [[74, 163, 255, 255], [247, 201, 72, 255]]},
        "shadow": {"enabled": True, "blur": 7, "dx": 4, "dy": 6, "color": [0, 0, 0, 150]},
        "stroke": {"width": 0, "color": [0, 0, 0, 255]},
        "align": "auto",
    },
    # white serif + pink script heroes (example 2)
    "serif_script": {
        "base": 135, "scales": {"small": 0.34, "mid": 0.6, "hero": 1.0},
        "fonts": {"small": "PlayfairDisplay-ExtraBold.ttf", "mid": "PlayfairDisplay-ExtraBold.ttf",
                  "hero": "DancingScript-Bold.ttf"},
        "colors": {"small": [255, 255, 255, 255], "mid": [255, 255, 255, 255],
                   "hero": [[255, 95, 184, 255]]},
        "shadow": {"enabled": True, "blur": 6, "dx": 2, "dy": 4, "color": [0, 0, 0, 140]},
        "stroke": {"width": 0, "color": [0, 0, 0, 255]},
        "align": "zigzag",
    },
    # loud modern sans
    "bold_sans": {
        "base": 160, "scales": {"small": 0.36, "mid": 0.6, "hero": 1.0},
        "fonts": {"small": "Poppins-Bold.ttf", "mid": "Poppins-Bold.ttf", "hero": "Anton-Regular.ttf"},
        "colors": {"small": [255, 255, 255, 255], "mid": [255, 255, 255, 255],
                   "hero": [[255, 212, 0, 255], [255, 90, 44, 255]]},
        "shadow": {"enabled": True, "blur": 0, "dx": 5, "dy": 6, "color": [0, 0, 0, 200]},
        "stroke": {"width": 0, "color": [0, 0, 0, 255]},
        "align": "center",
    },
    # editorial
    "editorial":{"base": 140, "scales": {"small": 0.36, "mid": 0.56, "hero": 1.0},
        "fonts": {"small": "Montserrat/Montserrat-SemiBold.ttf", "mid": "Montserrat/Montserrat-Black.ttf", "hero": "Lora/Lora-BoldItalic.ttf"},
        "colors": {"small": [255, 255, 255, 255], "mid": [255, 255, 255, 255], "hero": [[255, 214, 165, 255]]},
        "shadow": {"enabled": True, "blur": 7, "dx": 3, "dy": 5, "color": [0, 0, 0, 150]},
        "stroke": {"width": 0, "color": [0, 0, 0, 255]},
        "align": "auto"},
    # poster
    "poster":{"base": 175, "scales": {"small": 0.3, "mid": 0.55, "hero": 1.0},
        "fonts": {"small": "Inter_24pt-Bold.ttf", "mid": "Anton-Regular.ttf", "hero": "BebasNeue-Regular.ttf"},
        "colors": {"small": [255, 255, 255, 255], "mid": [255, 255, 255, 255], "hero": [[255, 59, 48, 255], [255, 255, 255, 255]]},
        "shadow": {"enabled": True, "blur": 0, "dx": 5, "dy": 6, "color": [0, 0, 0, 210]},
        "stroke": {"width": 0, "color": [0, 0, 0, 255]},
        "align": "center"},
    # marker_pop
    "marker_pop":{"base": 140, "scales": {"small": 0.36, "mid": 0.58, "hero": 1.0},
        "fonts": {"small": "Rubik/Rubik-SemiBold.ttf", "mid": "Rubik/Rubik-Black.ttf", "hero": "Pacifico-Regular.ttf"},
        "colors": {"small": [255, 255, 255, 255], "mid": [255, 255, 255, 255], "hero": [[190, 255, 60, 255], [255, 120, 200, 255]]},
        "shadow": {"enabled": True, "blur": 0, "dx": 5, "dy": 6, "color": [0, 0, 0, 210]},
        "stroke": {"width": 0, "color": [0, 0, 0, 255]},
        "align": "zigzag"},
    # handwritten
    "handwritten":{"base": 150, "scales": {"small": 0.36, "mid": 0.56, "hero": 1.0},
        "fonts": {"small": "Raleway/Raleway-ExtraBold.ttf", "mid": "Raleway/Raleway-Black.ttf", "hero": "Caveat-Bold.ttf"},
        "colors": {"small": [255, 255, 255, 255], "mid": [255, 236, 200, 255], "hero": [[255, 200, 60, 255]]},
        "shadow": {"enabled": True, "blur": 7, "dx": 3, "dy": 5, "color": [0, 0, 0, 150]},
        "stroke": {"width": 0, "color": [0, 0, 0, 255]},
        "align": "stairs"},
    # slab
    "slab":{"base": 150, "scales": {"small": 0.34, "mid": 0.56, "hero": 1.0},
        "fonts": {"small": "Roboto/Roboto-ExtraBold.ttf", "mid": "Roboto/Roboto_Condensed-Black.ttf", "hero": "Roboto/RobotoSlab-Black.ttf"},
        "colors": {"small": [255, 255, 255, 255], "mid": [255, 255, 255, 255], "hero": [[255, 128, 80, 255], [120, 200, 255, 255]]},
        "shadow": {"enabled": True, "blur": 0, "dx": 5, "dy": 6, "color": [0, 0, 0, 210]},
        "stroke": {"width": 0, "color": [0, 0, 0, 255]},
        "align": "left"},
    # luxe
    "luxe":{"base": 135, "scales": {"small": 0.34, "mid": 0.56, "hero": 1.0},
        "fonts": {"small": "Montserrat/Montserrat-SemiBold.ttf", "mid": "Lora/Lora-Bold.ttf", "hero": "PlayfairDisplay-ExtraBold.ttf"},
        "colors": {"small": [255, 255, 255, 255], "mid": [255, 255, 255, 255], "hero": [[233, 196, 106, 255]]},
        "shadow": {"enabled": True, "blur": 7, "dx": 3, "dy": 5, "color": [0, 0, 0, 150]},
        "stroke": {"width": 0, "color": [0, 0, 0, 255]},
        "align": "center"},
    # street
    "street":{"base": 150, "scales": {"small": 0.36, "mid": 0.58, "hero": 1.0},
        "fonts": {"small": "Oswald-Bold.ttf", "mid": "FrancoisOne-Regular.ttf", "hero": "ArchivoBlack-Regular.ttf"},
        "colors": {"small": [255, 255, 255, 255], "mid": [255, 255, 255, 255], "hero": [[0, 255, 170, 255], [255, 255, 255, 255]]},
        "shadow": {"enabled": True, "blur": 0, "dx": 5, "dy": 6, "color": [0, 0, 0, 210]},
        "stroke": {"width": 3, "color": [0, 0, 0, 255]},
        "align": "auto"},
    # soft_round
    "soft_round":{"base": 150, "scales": {"small": 0.36, "mid": 0.58, "hero": 1.0},
        "fonts": {"small": "Figtree/Figtree-Bold.ttf", "mid": "Figtree/Figtree-ExtraBold.ttf", "hero": "Figtree/Figtree-Black.ttf"},
        "colors": {"small": [255, 255, 255, 255], "mid": [255, 255, 255, 255], "hero": [[255, 170, 200, 255], [170, 220, 255, 255]]},
        "shadow": {"enabled": True, "blur": 7, "dx": 3, "dy": 5, "color": [0, 0, 0, 150]},
        "stroke": {"width": 0, "color": [0, 0, 0, 255]},
        "align": "auto"},
    # script_mix
    "script_mix":{"base": 150, "scales": {"small": 0.34, "mid": 0.56, "hero": 1.0},
        "fonts": {"small": "Lato-Black.ttf", "mid": "Oswald-Bold.ttf", "hero": "DancingScript-Bold.ttf"},
        "colors": {"small": [255, 255, 255, 255], "mid": [255, 255, 255, 255], "hero": [[255, 95, 95, 255]]},
        "shadow": {"enabled": True, "blur": 7, "dx": 3, "dy": 5, "color": [0, 0, 0, 150]},
        "stroke": {"width": 0, "color": [0, 0, 0, 255]},
        "align": "zigzag"},
    # Doodle · outlined rounded letters + cartoon drop (flat illustration / doodle footage)
    "doodle": {"base": 150, "scales": {"small": 0.38, "mid": 0.6, "hero": 1.0},
        "fonts": {"small": "Rubik/Rubik-ExtraBold.ttf", "mid": "Rubik/Rubik-Black.ttf", "hero": "Rubik/Rubik-Black.ttf"},
        "colors": {"small": [255, 250, 240, 255], "mid": [255, 250, 240, 255], "hero": [[255, 170, 200, 255], [196, 176, 255, 255]]},
        "shadow": {"enabled": True, "blur": 0, "dx": 0, "dy": 7, "color": [26, 22, 30, 255]},
        "stroke": {"width": 6, "color": [26, 22, 30, 255]},
        "align": "zigzag"},
    # Ink · dark hand-drawn ink on pastel, no outline (reads like the drawing itself)
    "ink": {"base": 150, "scales": {"small": 0.36, "mid": 0.56, "hero": 1.0},
        "fonts": {"small": "Figtree/Figtree-Bold.ttf", "mid": "Figtree/Figtree-Black.ttf", "hero": "Permanent_Marker/PermanentMarker-Regular.ttf"},
        "colors": {"small": [30, 26, 34, 255], "mid": [30, 26, 34, 255], "hero": [[124, 58, 237, 255], [226, 72, 120, 255]]},
        "shadow": {"enabled": False, "blur": 0, "dx": 0, "dy": 0, "color": [0, 0, 0, 0]},
        "stroke": {"width": 0, "color": [0, 0, 0, 255]},
        "align": "stairs"},
    # Sticker · white-outlined cut-out letters with a hard drop (cartoon sticker sheet)
    "sticker": {"base": 140, "scales": {"small": 0.36, "mid": 0.58, "hero": 1.0},
        "fonts": {"small": "Figtree/Figtree-Black.ttf", "mid": "Figtree/Figtree-Black.ttf", "hero": "Bungee/Bungee-Regular.ttf"},
        "colors": {"small": [26, 22, 30, 255], "mid": [26, 22, 30, 255], "hero": [[255, 196, 120, 255], [150, 220, 180, 255]]},
        "shadow": {"enabled": True, "blur": 0, "dx": 5, "dy": 7, "color": [26, 22, 30, 255]},
        "stroke": {"width": 7, "color": [255, 255, 255, 255]},
        "align": "center"},
    # Fatface · Abril + Space Grotesk
    "fatface": {"base": 160, "scales": {"small": 0.34, "mid": 0.56, "hero": 1.0},
        "fonts": {"small": "Space_Grotesk/static/SpaceGrotesk-Medium.ttf", "mid": "Space_Grotesk/static/SpaceGrotesk-Bold.ttf", "hero": "Abril_Fatface/AbrilFatface-Regular.ttf"},
        "colors": {"small": [255, 255, 255, 255], "mid": [255, 255, 255, 255], "hero": [[255, 92, 57, 255], [255, 214, 0, 255]]},
        "shadow": {"enabled": True, "blur": 7, "dx": 3, "dy": 5, "color": [0, 0, 0, 150]},
        "stroke": {"width": 0, "color": [0, 0, 0, 255]},
        "align": "auto"},
    # Instrument · thin italic + Unbounded
    "instrument": {"base": 175, "scales": {"small": 0.3, "mid": 0.5, "hero": 1.0},
        "fonts": {"small": "Space_Grotesk/static/SpaceGrotesk-Medium.ttf", "mid": "Unbounded/static/Unbounded-Black.ttf", "hero": "Instrument_Serif/InstrumentSerif-Italic.ttf"},
        "colors": {"small": [255, 255, 255, 255], "mid": [255, 255, 255, 255], "hero": [[255, 240, 225, 255]]},
        "shadow": {"enabled": True, "blur": 7, "dx": 3, "dy": 5, "color": [0, 0, 0, 150]},
        "stroke": {"width": 0, "color": [0, 0, 0, 255]},
        "align": "auto"},
    # Marker · Permanent Marker + Bungee
    "marker_hand": {"base": 150, "scales": {"small": 0.34, "mid": 0.56, "hero": 1.0},
        "fonts": {"small": "Space_Grotesk/static/SpaceGrotesk-Bold.ttf", "mid": "Bungee/Bungee-Regular.ttf", "hero": "Permanent_Marker/PermanentMarker-Regular.ttf"},
        "colors": {"small": [255, 255, 255, 255], "mid": [255, 255, 255, 255], "hero": [[255, 230, 0, 255], [255, 90, 90, 255]]},
        "shadow": {"enabled": True, "blur": 0, "dx": 5, "dy": 6, "color": [0, 0, 0, 210]},
        "stroke": {"width": 0, "color": [0, 0, 0, 255]},
        "align": "zigzag"},
    # Retro · Shrikhand + DM Serif
    "retro": {"base": 150, "scales": {"small": 0.36, "mid": 0.58, "hero": 1.0},
        "fonts": {"small": "Syne/static/Syne-Bold.ttf", "mid": "DM_Serif_Display/DMSerifDisplay-Regular.ttf", "hero": "Shrikhand/Shrikhand-Regular.ttf"},
        "colors": {"small": [255, 255, 255, 255], "mid": [255, 240, 210, 255], "hero": [[255, 140, 60, 255], [255, 95, 160, 255]]},
        "shadow": {"enabled": True, "blur": 0, "dx": 5, "dy": 6, "color": [0, 0, 0, 210]},
        "stroke": {"width": 0, "color": [0, 0, 0, 255]},
        "align": "stairs"},
    # Tech · Unbounded + Syne
    "tech_wide": {"base": 130, "scales": {"small": 0.36, "mid": 0.58, "hero": 1.0},
        "fonts": {"small": "Space_Grotesk/static/SpaceGrotesk-Medium.ttf", "mid": "Syne/static/Syne-ExtraBold.ttf", "hero": "Unbounded/static/Unbounded-Black.ttf"},
        "colors": {"small": [255, 255, 255, 255], "mid": [255, 255, 255, 255], "hero": [[120, 255, 200, 255], [255, 255, 255, 255]]},
        "shadow": {"enabled": True, "blur": 0, "dx": 5, "dy": 6, "color": [0, 0, 0, 210]},
        "stroke": {"width": 0, "color": [0, 0, 0, 255]},
        "align": "left"},
    # Serif duo · DM Serif italic + roman
    "serif_duo": {"base": 150, "scales": {"small": 0.34, "mid": 0.58, "hero": 1.0},
        "fonts": {"small": "Syne/static/Syne-SemiBold.ttf", "mid": "DM_Serif_Display/DMSerifDisplay-Regular.ttf", "hero": "DM_Serif_Display/DMSerifDisplay-Italic.ttf"},
        "colors": {"small": [255, 255, 255, 255], "mid": [255, 255, 255, 255], "hero": [[255, 182, 200, 255]]},
        "shadow": {"enabled": True, "blur": 7, "dx": 3, "dy": 5, "color": [0, 0, 0, 150]},
        "stroke": {"width": 0, "color": [0, 0, 0, 255]},
        "align": "center"},
    # Block · Bungee + Unbounded, outline
    "block_poster": {"base": 140, "scales": {"small": 0.32, "mid": 0.56, "hero": 1.0},
        "fonts": {"small": "Syne_Mono/SyneMono-Regular.ttf", "mid": "Unbounded/static/Unbounded-Bold.ttf", "hero": "Bungee/Bungee-Regular.ttf"},
        "colors": {"small": [255, 255, 255, 255], "mid": [255, 255, 255, 255], "hero": [[255, 214, 0, 255], [0, 200, 255, 255]]},
        "shadow": {"enabled": True, "blur": 0, "dx": 5, "dy": 6, "color": [0, 0, 0, 210]},
        "stroke": {"width": 3, "color": [0, 0, 0, 255]},
        "align": "center"},
    # Tactile · Syne family
    "tactile": {"base": 150, "scales": {"small": 0.36, "mid": 0.56, "hero": 1.0},
        "fonts": {"small": "Syne_Mono/SyneMono-Regular.ttf", "mid": "Syne/static/Syne-ExtraBold.ttf", "hero": "Syne_Tactile/SyneTactile-Regular.ttf"},
        "colors": {"small": [255, 255, 255, 255], "mid": [255, 255, 255, 255], "hero": [[255, 170, 90, 255], [190, 160, 255, 255]]},
        "shadow": {"enabled": True, "blur": 7, "dx": 3, "dy": 5, "color": [0, 0, 0, 150]},
        "stroke": {"width": 0, "color": [0, 0, 0, 255]},
        "align": "zigzag"},
}

# ◆ 2.33.0 · lockups (after AI Video Library, docs/CREDITS.md): short blocks around ONE key word, with their own entrance.
#   short: words in a block at most · mids: how many middle words · pair: the key word may take the word before it ·
#   mix: middle words stand inside the small line · case: by role · halo: {role: [colour, reach in em]} · mirror: a reflection
_IT = "Inter_Tight/InterTight-"
_W = [255, 255, 255, 255]
_SOFT = {"enabled": True, "blur": 10, "dx": 0, "dy": 5, "color": [0, 0, 0, 120]}
_NOST = {"width": 0, "color": [0, 0, 0, 255]}


def _lockup(base, small, mid, hero, fonts, cols, align, **kw):
    return dict({"base": base, "scales": {"small": small, "mid": mid, "hero": hero}, "fonts": dict(zip(("small", "mid", "hero"), fonts)),
                 "colors": {"small": cols[0], "mid": cols[1], "hero": cols[2]}, "shadow": _SOFT, "stroke": _NOST, "align": align,
                 "short": 5, "mids": 0, "case": {"hero": "uppercase"}, "line_gap": 0.09}, **kw)


LOOKS.update({
    "letter_trail": _lockup(150, 0.6, 0.8, 1.0, (_IT + "Medium.ttf", _IT + "Bold.ttf", _IT + "SemiBold.ttf"),
                            (_W, _W, [[98, 222, 255, 255], [28, 143, 252, 255]]), "stairs", mids=1, pair=True, mix=True),
    "slide_stack": _lockup(150, 0.6, 0.8, 1.0, (_IT + "Medium.ttf", _IT + "Bold.ttf", _IT + "SemiBold.ttf"),
                           (_W, _W, [_W]), "stairs", mids=1, pair=True, mix=True),
    "letter_blur": _lockup(190, 0.48, 0.57, 1.0, (_IT + "Light.ttf", _IT + "Bold.ttf", _IT + "Black.ttf"), (_W, _W, [_W]), "stairs",
                           shadow={"enabled": True, "blur": 12, "dx": 0, "dy": 0, "color": [0, 0, 0, 90]}, halo={"hero": [_W, 0.2], "small": [_W, 0.2], "mid": [_W, 0.2]}),
    "mixed_lockup": _lockup(235, 0.27, 0.9, 1.0, (_IT + "SemiBold.ttf", "Instrument_Serif/InstrumentSerif-Italic.ttf", "Anton-Regular.ttf"),
                            (_W, [255, 205, 48, 255], [_W]), "center", mids=1, mix=True, halo={"mid": [[255, 185, 30, 255], 0.16]}, line_gap=0.07),
    "gold_hero": _lockup(230, 0.44, 0.44, 1.0, ("Noto_Sans/NotoSans-Regular.ttf", "Noto_Sans/NotoSans-Regular.ttf", "Noto_Sans/NotoSans-Bold.ttf"),
                         ([255, 252, 255, 255], [255, 252, 255, 255], [[252, 149, 2, 255], [254, 204, 56, 255]]), "center", case={}, mix=True, line_gap=0.05),
    "reflection": _lockup(185, 0.64, 0.64, 1.0, ("Instrument_Serif/InstrumentSerif-Italic.ttf", "Instrument_Serif/InstrumentSerif-Italic.ttf", "Poppins/Poppins-ExtraBold.ttf"),
                          ([255, 253, 246, 255], [255, 253, 246, 255], [[143, 224, 255, 255]]), "center", mix=True, mirror=True),
    # ◐ 2.37.0 · the key word takes the colour opposite to the picture (engine/blend.py)
    "difference": _lockup(215, 0.44, 0.44, 1.0, (_IT + "Bold.ttf", _IT + "Bold.ttf", "Kaushan_Script/KaushanScript-Regular.ttf"),
                          (_W, _W, [_W]), "center", case={}, mix=True, line_gap=0.05, blend="key"),
})

DEFAULT = {"enabled": False, "look": "serif_bold", "zone": [0.3, 0.62], "max_width": 0.84,
           "pause": 0.6, "max_words": 16, "seed": 0, "line_gap": 0.06, "tilt": 0,
           "cut_split": False}   # a sung line usually runs OVER the scene cuts; True = cut blocks at cuts


def config(style):
    """The lyrics block of a style with look defaults filled in."""
    raw = dict((style or {}).get("lyrics") or {})
    look = LOOKS.get(raw.get("look") or "serif_bold", LOOKS["serif_bold"])
    cfg = st._deep_merge(DEFAULT, look)
    return st._deep_merge(cfg, raw)


_FONTS = {}


def _font(name, size):
    size = max(8, int(round(size)))
    k = (name, size)
    if k not in _FONTS:
        p = st.resolve_font(name)
        try:
            _FONTS[k] = ImageFont.truetype(p, size) if p else ImageFont.load_default(size)
        except Exception:
            _FONTS[k] = ImageFont.load_default(size)
    return _FONTS[k]


MONTHS = set("january february march april may june july august september october november december "
             "jan feb mar apr jun jul aug sep sept oct nov dec".split())
UNITS = set("minutes minute mins min days day weeks week months month lbs lb pounds kg kilos sizes size steps "
            "hours hour seconds sec reps times percent %".split())

SCRIPT_HINTS = ("script", "pacifico", "caveat", "vibes", "allura", "satisfy", "sacramento", "brush", "hand")


def _is_script(font_name):
    n = str(font_name or "").lower()
    return any(h in n for h in SCRIPT_HINTS)


def _clean(w):
    return re.sub(r"[^\w'’\-]", "", (w or "").lower())


def auto_roles(words):
    cl = [_clean(w.get("word") or w.get("text")) for w in words]
    n = len(words)
    roles = ["small"] * n
    content = [i for i, c in enumerate(cl) if c and c not in SMALL_WORDS]
    if not content:
        content = list(range(n))
    heroes = {i for i in content if any(ch.isdigit() for ch in cl[i])}
    heroes.add(content[-1])                                   # the phrase lands on its last word
    # a number takes its partner with it: "7 minutes", "180 lbs", "November 1", "August 25"
    for i in sorted(h for h in heroes if any(ch.isdigit() for ch in cl[h])):
        for j in (i - 1, i + 1):
            if 0 <= j < n and (cl[j] in MONTHS or (j == i + 1 and cl[j] in UNITS)):
                heroes.add(j)
    if len(heroes) < 2 and len(content) > 2:
        heroes.add(max((i for i in content if i not in heroes), key=lambda i: len(cl[i])))
    rest = sorted((i for i in content if i not in heroes), key=lambda i: -len(cl[i]))[:2]
    for i in heroes:
        roles[i] = "hero"
    for i in rest:
        roles[i] = "mid"
    return roles


# ◆ words a lockup never makes its key word, and never leaves hanging at the end of a block
GLUE = SMALL_WORDS | set("""without because only any every never while about after before off get got take told said ask asked very really
too also even still make makes made need want like than more most let let's there here some""".split())
NUMS = set("one two three four five six seven eight nine ten eleven twelve fifteen twenty thirty forty fifty sixty hundred thousand".split())
_isnum = lambda t: t in NUMS or any(ch.isdigit() for ch in t)


def _short_blocks(b, hi):
    """◆ one phrase → blocks of up to `hi` words (3-4 at best): never after a glue word («in | the»), rather at a pause."""
    n = len(b)
    if n <= hi:
        return [b]
    cl = [_clean(w.get("word") or w.get("text")) for w in b]
    best, back = [0.0] + [1e9] * n, [0] * (n + 1)
    for j in range(1, n + 1):
        for i in range(max(0, j - hi), j):
            k, c = j - i, best[i]
            c += {1: 8, 2: 2.5, 3: 0.4, 4: 0}.get(k, 0.4)
            if j < n:
                w = b[j - 1]
                if w.get("brk") == "join":
                    c += 50
                if cl[j - 1] in GLUE:
                    c += 9 if cl[j - 1] in SMALL_WORDS else 5
                if _isnum(cl[j - 1]) and cl[j] not in SMALL_WORDS:
                    c += 6
                c += -1.5 if float(b[j]["start"]) - float(w["end"]) > 0.2 else (0 if re.search(r"[,;:—-]$", str(w.get("word") or w.get("text") or "")) else (0.3 if cl[j] in GLUE else 2.8))
            if c < best[j]:
                best[j], back[j] = c, i
    out, j = [], n
    while j:
        out.append(b[back[j]:j])
        j = back[j]
    return out[::-1]


def lockup_roles(words, cfg):
    """◆ one key word (a number with its unit, else the word the phrase lands on; «pair»: with the word before it), then
    `mids` middle words, the rest small."""
    n = len(words)
    cl = [_clean(w.get("word") or w.get("text")) for w in words]
    hero = set(key_words(words)) or {n - 1}
    N = [i for i in range(n) if _isnum(cl[i]) and i + 1 < n and cl[i + 1] not in GLUE]   # «ten pounds», «seven minutes»: together
    if N:
        hero = {N[-1], N[-1] + 1}
    elif any(cl[i] in GLUE for i in hero) and any(t not in GLUE for t in cl):
        hero = {max(i for i in range(n) if cl[i] not in GLUE)}
    if cfg.get("pair") and len(hero) == 1:
        h = next(iter(hero))
        if h > 0 and cl[h - 1] not in GLUE and len(cl[h]) + len(cl[h - 1]) <= 12 and n > 2:
            hero.add(h - 1)
    rest = sorted((i for i in range(n) if i not in hero and cl[i] not in GLUE), key=lambda i: (-len(cl[i]), i))[:int(cfg.get("mids") or 0)]
    return ["hero" if i in hero else ("mid" if i in rest else "small") for i in range(n)]


def split_blocks(words, cfg, cuts=None):
    """Sung phrases: break after brk=soft, a sentence end, a pause, a scene cut or max words."""
    if cfg.get("short"):   # ◆ 2.33.0: lockups live on short blocks, cut where the phrase allows
        out = []
        for b in split_blocks(words, dict(cfg, short=0, max_words=60), cuts):
            out += [b] if b[0].get("title") else _short_blocks(b, int(cfg["short"]))
        return out
    blocks, cur = [], []
    cl = sorted(float(c) for c in (cuts or []))
    for k, w in enumerate(words):
        cur.append(w)
        nx = words[k + 1] if k + 1 < len(words) else None
        if nx is None:
            break
        if w.get("title") or nx.get("title"):   # ▤ 2.20: a title is one block, apart from the rest
            if w.get("title") != nx.get("title"):
                blocks.append(cur)
                cur = []
            continue
        t = str(w.get("word") or w.get("text") or "")
        gap = float(nx["start"]) - float(w["end"])
        cut = bool(cfg.get("cut_split")) and any(float(w["start"]) < c <= float(nx["start"]) for c in cl)
        if (w.get("brk") == "soft" or cut or gap > float(cfg["pause"]) or len(cur) >= int(cfg["max_words"])
                or (re.search(r"[.!?…]['\"»”]?$", t) and len(cur) >= 3) or nx.get("brk") == "block"):
            if w.get("brk") != "join":
                blocks.append(cur)
                cur = []
    if cur:
        blocks.append(cur)
    return blocks


def _aligns(kind, n, rnd):
    if kind == "auto":
        kind = rnd.choice(["left", "stairs", "zigzag", "left", "center", "right"])
    if kind == "zigzag":
        start = rnd.choice([0, 1])
        return [["left", "right"][(i + start) % 2] for i in range(n)]
    if kind == "stairs":
        return ["left" if i < n / 2 else "right" for i in range(n)]
    return [kind] * n


def layout_block(block, cfg, palette=None, block_index=0):
    """Place every word of one block. Returns {yc, words:[{text, x, y, size, font, color}]}."""
    n = len(block)
    from .subtitles import _clean_display
    _punct = cfg.get("_punct", False)
    _T = lambda w: _clean_display(str(w.get("word") or w.get("text") or ""), _punct)   # the style's Punctuation (Off / ?! / All)
    seed = block[0].get("lseed")
    seed = int(seed) if seed is not None else (zlib.crc32(f"{float(block[0]['start']):.2f}".encode()) + int(cfg.get("seed") or 0))
    rnd = random.Random(seed)
    roles = lockup_roles(block, cfg) if cfg.get("short") else auto_roles(block)
    for i, w in enumerate(block):
        if w.get("lrole") in ("hero", "mid", "small"):
            roles[i] = w["lrole"]
    _case = cfg.get("case") or {}
    if _case:   # ◆ a role can have its own case («PATIENCE» under «it starts with»)
        _up = {id(w): _case.get(r) for w, r in zip(block, roles)}
        _T0 = _T
        _T = lambda w: (_T0(w).upper() if _up.get(id(w)) == "uppercase" else _T0(w))
    _mix = bool(cfg.get("mix"))
    _in = lambda i, r: _mix and r == "small" and roles[i] == "mid"   # a middle word inside a small line
    base = float(cfg["base"])
    maxw = REF_W * float(cfg["max_width"])
    ACC = cfg.get("_acc") or {}

    def _acc(w):   # ✦ the word's accent (True / "a1" → Accent 1, "a2"… → the others), or None
        a = w.get("accent")
        if not a:
            return None
        return ACC.get("a1" if (a is True or str(a) not in ACC) else str(a))

    def _wlook(i, r, size):
        """(font, size, text, tracking) of word i inside a line of role r at `size` — an accent can
        bring its own font, scale, case and letter spacing; the word keeps its place in the line."""
        w = block[i]
        t, fn, sz, trk = _T(w), cfg["fonts"][r], size, 0.0
        if _in(i, r):
            fn, sz = cfg["fonts"]["mid"], size * float(cfg["scales"]["mid"]) / float(cfg["scales"]["small"])
        a = _acc(w)
        if a:
            if a.get("font_name"):
                fn = a["font_name"]
            sz = size * max(0.3, min(3.0, float(a.get("scale", 1.0) or 1.0)))
            cs = a.get("case") or ""
            t = t.upper() if cs == "uppercase" else (t.lower() if cs == "lowercase" else t)
            trk = float(a.get("tracking", 0) or 0) * (sz / max(1.0, base))
        ls = float(w.get("lsc") or 1.0)   # ⤢ the word's own size (word bar − / +)
        if abs(ls - 1) > 1e-3:
            sz *= max(0.2, min(6.0, ls))
            trk *= max(0.2, min(6.0, ls))
        return fn, sz, t, trk

    def _wlen(i, r, size, natural=False):
        fn, sz, t, trk = _wlook(i, r, size)
        if natural:   # 2.3.2: without the hand size, so resizing a word never re-breaks the lines
            k = max(0.2, min(6.0, float(block[i].get("lsc") or 1.0)))
            sz, trk = sz / k, trk / k
        return _font(fn, sz).getlength(t) + trk * len(t)

    # lines: words of one role share a line; a hero starts its own line; brk=nl forces a break
    lines = []
    for i, (w, r) in enumerate(zip(block, roles)):
        if _mix and r == "mid":
            r = "small"
        txt = _T(w)
        size = base * float(cfg["scales"][r])
        f = _font(cfg["fonts"][r], size)
        if lines:
            L = lines[-1]
            trial = L["w"] + max(f.getlength(" "), size * 0.22) + _wlen(i, r, size, True)
            prev_nl = block[i - 1].get("brk") == "nl"
            if L["role"] == r and not prev_nl and (r != "hero" or trial <= maxw * 0.7 or (cfg.get("short") and _isnum(_clean(block[i - 1].get("word") or block[i - 1].get("text"))))) and trial <= maxw:
                L["items"].append(i)
                L["w"] = trial
                continue
        lines.append({"role": r, "items": [i], "w": _wlen(i, r, size, True), "size": size})
    # shrink a line that is still too wide
    for L in lines:
        if L["w"] > maxw:
            k = maxw / L["w"]
            L["size"] *= k
            L["w"] *= k
    # ⤢ 2.3.1: sizes set by hand (S + drag) — the block's (lsb) and each line's (lsl). Growing stops at
    # the frame width; the block one is capped by the widest line so its proportions stay
    full = REF_W * 0.98
    def _hand(w, key):
        return max(0.3, min(4.0, float(w.get(key) or 1.0)))
    def _grow(L, k):
        if k > 1:
            k = max(1.0, min(k, full / max(1.0, L["w"])))
        L["size"] *= k
        L["w"] *= k
    for L in lines:   # ⤢ resized words widen their line; past the frame the line shrinks to fit
        if any(block[i].get("lsc") for i in L["items"]):
            L["w"] += sum(_wlen(i, L["role"], L["size"]) - _wlen(i, L["role"], L["size"], True) for i in L["items"])
            if L["w"] > full:
                L["size"] *= full / L["w"]
                L["w"] = full
    kb = _hand(block[0], "lsb")
    if kb > 1:
        kb = max(1.0, min(kb, full / max(1.0, max(L["w"] for L in lines))))
    for L in lines:
        L["size"] *= kb
        L["w"] *= kb
        _grow(L, _hand(block[L["items"][0]], "lsl"))
    aligns = _aligns(cfg.get("align") or "auto", len(lines), rnd)
    bw = max(L["w"] for L in lines)
    bx = -bw / 2
    # where every line starts — then the PATTERN rule: a short line of glue words ("I", "and my")
    # reads INTO the next line, so it hangs over that line's start (or, at the very end of a
    # block, under the previous line's end) instead of flying off to the other side alone
    for li, L in enumerate(lines):
        al = aligns[li]
        L["lx"] = bx if al == "left" else (bx + bw - L["w"] if al == "right" else -L["w"] / 2)
    for li, L in enumerate(lines):
        if L["role"] != "small" or aligns[li] == "center" or L["w"] > bw * 0.6:
            continue
        if li + 1 < len(lines):
            L["lx"] = lines[li + 1]["lx"]
        elif li > 0:
            P = lines[li - 1]
            L["lx"] = P["lx"] + P["w"] - L["w"]
    # effective alignment of every line (after the pattern rule) — Slide comes in from that side
    for L in lines:
        L["al"] = "left" if abs(L["lx"] - bx) < 1 else ("right" if abs(L["lx"] + L["w"] - (bx + bw)) < 1 else "center")
    # ↻ tilt: each line leans a little (random within ±tilt°, own seed so positions don't change); a line's
    # first word can carry its own angle (lrot) set by the designer
    tilt = float(cfg.get("tilt") or 0)
    trnd = random.Random(seed + 7919)
    for L in lines:
        own = block[L["items"][0]].get("lrot")
        L["rot"] = float(own) if own is not None else (round(trnd.uniform(-tilt, tilt), 2) if tilt > 0 else 0.0)
    pal = {str(p.get("id")): p for p in (palette or []) if isinstance(p, dict) and p.get("id")}
    hero_cols = cfg["colors"]["hero"]
    if hero_cols and not isinstance(hero_cols[0], (list, tuple)):
        hero_cols = [hero_cols]
    hc = rnd.randrange(len(hero_cols)) if len(hero_cols) > 1 else 0
    placed, y = [], 0.0
    prev_b = None
    for li, L in enumerate(lines):
        r = L["role"]
        fname = cfg["fonts"][r]
        f = _font(fname, L["size"])
        txt = " ".join(_T(block[i]) for i in L["items"])
        l, t, rr, b = f.getbbox(txt, anchor="ls")
        for i in L["items"]:   # an accent (or a resized word) can be taller — the line makes room
            if _acc(block[i]) or block[i].get("lsc") or _in(i, r):
                fn2, sz2, t2, _k = _wlook(i, r, L["size"])
                _l, _t, _r, _b = _font(fn2, sz2).getbbox(t2, anchor="ls")
                pl = ((_acc(block[i]) or {}).get("plate") or {})
                pad = float(pl.get("pad_y", 6)) if pl.get("enabled") else 0.0
                t, b = min(t, _t - pad), max(b, _b + pad)
        y = 0.0 if prev_b is None else y + prev_b + float(cfg["line_gap"]) * L["size"] + (-t)
        if prev_b is None:
            top0 = t
        prev_b = b + (0.6 * L["size"] if cfg.get("mirror") and r == "hero" else 0)   # ◆ room for the reflection
        lx = L["lx"]
        # ✋ the designer's moves: a LINE (its first word keeps {dx, dy}) and a WORD along its line (dx)
        lo = block[L["items"][0]].get("lline") or {}
        lx += float(lo.get("dx") or 0)
        ly = float(lo.get("dy") or 0)
        if r == "hero":
            col = hero_cols[hc % len(hero_cols)]
            hc += 1
        else:
            col = cfg["colors"][r]
        x = lx
        script = r == "hero" and _is_script(fname)
        for i in L["items"]:
            w = block[i]
            wt = _T(w)
            c = cfg["colors"]["mid"] if _in(i, r) else col
            wf = fname
            if script and any(ch.isdigit() for ch in wt):      # "November 1": the 1 in the serif, white
                wf, c = cfg["fonts"]["mid"], cfg["colors"]["mid"]
            p = pal.get(str(w.get("paint"))) if w.get("paint") else None
            if p and p.get("color"):
                c = p["color"]
            a = _acc(w)
            sz, wlen, extra = L["size"], None, {}
            if a:   # ✦ accent: its own look, same place in the line
                fn2, sz, wt, trk = _wlook(i, r, L["size"])
                wf, c = fn2, (c if a.get("keep_color") else (a.get("color") or c))   # keep_color: the line's own colour stays
                st_, sh_, pl_ = a.get("stroke") or {}, a.get("shadow") or {}, a.get("plate") or {}
                ul_ = a.get("underline") or {}
                extra = {"acc": 1, "trk": round(trk, 2), "italic": bool(a.get("italic")),
                         "astroke": ({"width": float(st_.get("width", 6)), "color": list(st_.get("color") or [0, 0, 0, 255])} if st_.get("mode") == "own"
                                     else ({"width": 0} if st_.get("mode") == "none" else None)),
                         "noshadow": sh_.get("mode") == "none",
                         "plate": ({"color": list(pl_.get("color") or [255, 255, 255, 255]), "pad_x": float(pl_.get("pad_x", 14)),
                                    "pad_y": float(pl_.get("pad_y", 6)), "radius": float(pl_.get("border_radius", 10))} if pl_.get("enabled") else None),
                         "uline": ({"color": list(ul_.get("color") or [255, 255, 255, 255]) if ul_.get("same") is False else list(c),
                                    "th": float(ul_.get("thickness", 8)), "off": float(ul_.get("offset", 10))} if ul_.get("enabled") else None)}
                wlen = _font(wf, sz).getlength(wt) + trk * len(wt)
            elif w.get("lsc") or _in(i, r):   # ⤢ a resized word, same place in the line (or a middle word in a small line)
                _f2, sz, wt, _tk = _wlook(i, r, L["size"])
                wf = _f2 if _in(i, r) else wf
                wlen = _font(wf, sz).getlength(wt)
            rec = {"i": i, "text": wt, "x": round(x + float(w.get("lnx") or 0), 1), "y": round(y + ly + float(w.get("lny") or 0), 1),
                   "size": round(sz, 1), "font": wf, "color": list(c), "role": roles[i], "ln": li, "lf": L["items"][0],
                   "al": L["al"], "rot": L["rot"], "wrot": float(w.get("lwrot") or 0), "pvx": round(lx + L["w"] / 2, 1), "pvy": round(y + ly, 1)}
            rec.update(extra)
            _hl = (cfg.get("halo") or {}).get(roles[i])
            if _hl:
                rec["halo"] = [list(_hl[0]), float(_hl[1])]
            if cfg.get("mirror") and r == "hero":
                rec["mirror"] = 1
            # 🖱 2.7.2: a big word's own colour (right-click on the frame): lcol = 1 | 2 = that A⁺ colour, "g" = the gradient; without it = automatic
            _lc = str(w.get("lcol") or "") if r == "hero" and hero_cols else ""
            if _lc in ("1", "2") and int(_lc) <= len(hero_cols):
                rec["color"] = list(hero_cols[int(_lc) - 1])
            # 🌈 2.2.46: A⁺ with two colours can be ONE gradient (top → bottom or left → right) instead of alternating
            _hg = str(cfg.get("hero_grad") or "")
            if _lc == "g":
                _hg = _hg if _hg in ("v", "h") else "v"
            if r == "hero" and _lc not in ("1", "2") and _hg in ("v", "h") and len(hero_cols) > 1 and (_lc == "g" or any(list(c) == list(hc_) for hc_ in hero_cols)):
                rec["color"] = list(hero_cols[0])
                rec["grad"] = [list(hero_cols[0]), list(hero_cols[1]), _hg]
            if r == "hero":   # which colour it shows now, for the next right-click (hc1 = the style has only one colour)
                rec["hc"] = "g" if rec.get("grad") else next((str(k + 1) for k, hc_ in enumerate(hero_cols[:2]) if list(hc_) == list(rec["color"])), "")
                if len(hero_cols) < 2 or list(hero_cols[0]) == list(hero_cols[1]):
                    rec["hc1"] = 1
            # the effect's source: the word's own · its accent's Motion · ⚡ Kinetic → A⁺ / A motion for hero / mid words
            A_ = a if (a and (a.get("motion") or a.get("motion2"))) else \
                ((cfg.get("hero_fx") or {}) if r == "hero" else ((cfg.get("mid_fx") or {}) if roles[i] == "mid" else {}))
            _fx = w.get("fx") if w.get("fx") is not None else (A_.get("motion") or "")
            _fx2 = w.get("fx2") if w.get("fx2") is not None else (A_.get("motion2") or "")
            if _fx in LOOK_KINDS and not _fx2:     # an older «marker» as the motion → the look layer
                _fx, _fx2 = "", _fx
            if _fx in MOVE_KINDS or _fx2 in LOOK_KINDS:   # ✦ a word effect: a move + / or a look
                if _fx in MOVE_KINDS:
                    rec["fx"] = _fx
                if _fx2 in LOOK_KINDS:
                    rec["fx2"] = _fx2
                rec["fxa"] = round(float(w.get("fxa") if w.get("fxa") is not None else A_.get("motion_amt", 1.0) or 1.0), 2)
                rec["t0"] = round(float(w.get("start") or 0), 3)
                _sp = w.get("fxs") if w.get("fxs") is not None else A_.get("motion_speed")
                _fp = w.get("fxf") if w.get("fxf") is not None else A_.get("motion_fps")
                if _sp is not None and abs(float(_sp) - 1) > 1e-3:
                    rec["fxs"] = round(float(_sp), 3)
                if _fp:
                    rec["fxf"] = int(float(_fp))
                _on = w.get("fxo") if w.get("fxo") is not None else A_.get("motion_once")
                if _on:
                    rec["fxo"] = True   # ▶ play once (default: loop)
            if w.get("fxc"):
                rec["fxc"] = str(w["fxc"])   # 🖍 2.22.7: the word's own marker colour
            placed.append(rec)
            _f = _font(wf, L["size"]) if wf != fname else f
            if wlen is None:
                wlen = _f.getlength(wt)
            x += wlen + max(f.getlength(" "), L["size"] * 0.22)   # script fonts have hair-thin spaces
        L["base"] = y
    bottom = y + (prev_b or 0)
    mid = (top0 + bottom) / 2
    for p in placed:   # ✋ the block's hand move (lpos) is added AFTER the Safe fit — see _apply_lpos
        p["y"] = round(p["y"] - mid, 1)
        p["pvy"] = round(p["pvy"] - mid, 1)
    if any(w.get("lsc") or w.get("lsl") for w in block):
        _anchor_sizes(block, placed, layout_block([{k: v for k, v in w.items() if k not in ("lsc", "lsl")} for w in block], cfg, palette, block_index)["words"])
    z0, z1 = cfg["zone"]
    yc = float(z0) + (float(z1) - float(z0)) * rnd.random()
    return {"yc": round(yc, 4), "words": placed, "lpos": block[0].get("lpos") or None,
            "shadow": cfg.get("shadow") or {}, "stroke": cfg.get("stroke") or {},
            "backdrop": cfg.get("backdrop") or {}}


def _anchor_sizes(block, placed, natural):
    """⤢ 2.3.2 · a resized word / line grows around its own middle: every line keeps its horizontal
    centre, and the block shifts so the resized thing keeps its height."""
    mid = lambda ps: sum(float(p["y"]) - float(p["size"]) * 0.35 for p in ps) / len(ps)
    was = {p["i"]: p for p in natural}
    dys = []
    for ln in sorted({p["ln"] for p in placed}):
        cur = [p for p in placed if p["ln"] == ln]
        old = [was[p["i"]] for p in cur]
        a, b = _xext(cur), _xext(old)
        dx = (b[0] + b[1]) / 2 - (a[0] + a[1]) / 2
        for p in cur:
            p["x"] = round(float(p["x"]) + dx, 1)
            p["pvx"] = round(float(p["pvx"]) + dx, 1)
        if block[cur[0]["lf"]].get("lsl"):
            dys.append(mid(old) - mid(cur))
        dys += [mid([was[p["i"]]]) - mid([p]) for p in cur if block[p["i"]].get("lsc")]
    if dys:
        dy = sum(dys) / len(dys)
        for p in placed:
            p["y"] = round(float(p["y"]) + dy, 1)
            p["pvy"] = round(float(p["pvy"]) + dy, 1)


def _apply_lpos(lay, vw=None):
    """✋ 2.2.36 · Alt + drag on the picture moves a whole block. The move is applied to the FINAL layout
    (after ⧉ Safe has fitted the block), so the block lands exactly where it was dropped — before, the
    Safe fit pulled a moved block back (it «jumped back» or needed two drags). It only stays inside the frame."""
    pos = lay.get("lpos") or {}
    dx, dy = float(pos.get("dx") or 0), float(pos.get("dy") or 0)
    words = [p for p in lay.get("words", []) if not p.get("held")]
    pin = pos.get("yc")
    if not words or (not dx and not dy and pin is None):
        return
    if pin is not None:   # 2.3.2: faces / a held block no longer count once it was moved by hand
        lay["yc"] = round(float(pin), 4)
    vw = float(vw or lay.get("vw") or REF_W)
    for p in words:
        p["x"] = round(float(p["x"]) + dx, 1); p["y"] = round(float(p["y"]) + dy, 1)
        if "pvx" in p:
            p["pvx"] = round(float(p["pvx"]) + dx, 1); p["pvy"] = round(float(p["pvy"]) + dy, 1)
    xe, ye = _xext(words, vw), _extent(words, lay["yc"])   # never off the frame
    if xe:
        ox = (0 - xe[0]) if xe[0] < 0 else ((vw - xe[1]) if xe[1] > vw else 0.0)
        if ox:
            lay["lox"] = round(ox, 1)
            for p in words:
                p["x"] = round(float(p["x"]) + ox, 1)
                if "pvx" in p:
                    p["pvx"] = round(float(p["pvx"]) + ox, 1)
    if ye:
        oy = (0 - ye[0]) if ye[0] < 0 else ((REF_H - ye[1]) if ye[1] > REF_H else 0.0)
        if oy:
            lay["yc"] = round(float(lay["yc"]) + oy / REF_H, 4)


REF_H = 1920
FRAMES = {"9:16": (1080, 1920), "1:1": (1080, 1080), "16:9": (1920, 1080), "4:5": (1080, 1350)}


def frame_k(width, height):
    """⚡ 2.2.7 · kinetic in any format: the 9:16 look scaled by k = min(W/1080, H/1920), so a word is
    as big next to the frame HEIGHT as in a vertical video. 9:16 → 1 (unchanged)."""
    return min(float(width) / REF_W, float(height) / REF_H) or 1.0


def frame_vw(fmt):
    """The width of the frame in reference px (1920 tall): 1080 for 9:16, 1920 for 1:1, 3413 for 16:9 —
    a block may sit (and be dragged) anywhere across it, not only in the middle 1080 px."""
    W, H = FRAMES.get(fmt or "9:16", (1080, 1920))
    return W / frame_k(W, H)


def _extent(words, yc):
    """(top, bottom) of placed words in reference px (9:16 frame, 1920 tall)."""
    if not words:
        return None
    c = float(yc) * REF_H
    return (min(c + float(p["y"]) - float(p["size"]) * 0.82 for p in words),
            max(c + float(p["y"]) + float(p["size"]) * 0.26 for p in words))


def _xext(words, vw=REF_W):
    xs = [(vw / 2 + float(p["x"]), vw / 2 + float(p["x"]) + _font(p["font"], float(p["size"])).getlength(p["text"]) + float(p.get("trk") or 0) * max(0, len(p["text"]) - 1)) for p in words]
    return (min(a for a, _ in xs), max(b for _, b in xs)) if xs else None


def _fit_safe(lay, safe, vw=REF_W):
    """⧉ Safe zone on: the block must fit inside it — scaled down when it is bigger (whatever the Size
    slider says), then moved inside. safe = {"l", "t", "r", "b"} margins as parts of the frame."""
    words = [p for p in lay["words"] if not p.get("held")]
    if not words:
        return
    sx0, sx1 = float(safe.get("l", 0)) * vw, vw - float(safe.get("r", 0)) * vw
    sy0, sy1 = float(safe.get("t", 0)) * REF_H, REF_H - float(safe.get("b", 0)) * REF_H
    xe, ye = _xext(words, vw), _extent(words, lay["yc"])
    if not xe or not ye:
        return
    w, h = xe[1] - xe[0], ye[1] - ye[0]
    f = min(1.0, (sx1 - sx0) / max(1.0, w), (sy1 - sy0) / max(1.0, h))
    yc_px = float(lay["yc"]) * REF_H
    if f < 0.999:
        f *= 0.97
        cx, cy = (xe[0] + xe[1]) / 2, (ye[0] + ye[1]) / 2
        for p in words:
            X = vw / 2 + float(p["x"]); Y = yc_px + float(p["y"])
            p["x"] = round(cx + (X - cx) * f - vw / 2, 1)
            p["y"] = round(cy + (Y - cy) * f - yc_px, 1)
            if "pvx" in p:
                p["pvx"] = round(cx + (vw / 2 + float(p["pvx"]) - cx) * f - vw / 2, 1)
                p["pvy"] = round(cy + (yc_px + float(p["pvy"]) - cy) * f - yc_px, 1)
            p["size"] = round(float(p["size"]) * f, 1)
            if p.get("trk"):
                p["trk"] = round(float(p["trk"]) * f, 2)
        xe, ye = _xext(words, vw), _extent(words, lay["yc"])
    dx = (sx0 - xe[0]) if xe[0] < sx0 else ((sx1 - xe[1]) if xe[1] > sx1 else 0.0)
    dy = (sy0 - ye[0]) if ye[0] < sy0 else ((sy1 - ye[1]) if ye[1] > sy1 else 0.0)
    if dx:
        for p in words:
            p["x"] = round(float(p["x"]) + dx, 1)
            if "pvx" in p:
                p["pvx"] = round(float(p["pvx"]) + dx, 1)
    if dy:
        lay["yc"] = round(float(lay["yc"]) + dy / REF_H, 4)
    lay["safe_fit"] = round(f, 3)


def _avoid_faces(blocks, lays, faces, safe=None, vw=REF_W):
    """BETA · faces = [{"t": sec, "b": [[x0, y0, x1, y1], …]}] (0..1 of the frame, found in the browser).
    A block that would sit on a face seen while it is on screen moves straight above / below it —
    the nearer free side, inside the frame. Blocks placed by hand (lpos) stay where they are."""
    for bi, block in enumerate(blocks):
        if block[0].get("lpos"):
            continue
        t0 = float(block[0]["start"]) - 0.2
        t1 = (float(blocks[bi + 1][0]["start"]) if bi + 1 < len(blocks) else float(block[-1]["end"]) + 0.6) + 0.2
        lay = lays[bi]
        words = lay["words"]
        if not words:
            continue
        xs = [(vw / 2 + float(p["x"]), vw / 2 + float(p["x"]) + _font(p["font"], float(p["size"])).getlength(p["text"])) for p in words]
        bx0, bx1 = min(a for a, _ in xs), max(b for _, b in xs)
        ex = _extent(words, lay["yc"])
        fb = []                                                   # (sample time, x0, y0, x1, y1) — every face seen, NOT one union
        for f in faces or []:
            try:
                if t0 <= float(f.get("t", -1)) <= t1:
                    for b in f.get("b") or []:
                        x0, y0, x1, y1 = (float(b[0]) * vw, float(b[1]) * REF_H, float(b[2]) * vw, float(b[3]) * REF_H)
                        pad = 0.12 * (y1 - y0)                   # a little air around the face (hair / chin)
                        if x1 > bx0 and x0 < bx1:                 # only faces under the block's width matter
                            fb.append((x0, y0 - pad, x1, y1 + pad))
            except (TypeError, ValueError, IndexError):
                continue
        if not fb or not ex:
            continue
        h, gap = ex[1] - ex[0], 30
        lo_y = float(safe.get("t", 0.05)) * REF_H if safe else REF_H * 0.05
        hi_y = REF_H - float(safe.get("b", 0.05)) * REF_H if safe else REF_H * 0.95

        def cost(top):
            """How much of the faces this block would cover with its top at `top` — eyes and mouth
            (upper 65 % of a face box) count double. 0 = clear of every face it shares time with."""
            c = 0.0
            for (_x0, y0, _x1, y1) in fb:
                fh = max(1.0, y1 - y0)
                for a, b, w in ((y0, y0 + 0.65 * fh, 2.0), (y0 + 0.65 * fh, y1, 1.0)):
                    ov = min(top + h, b) - max(top, a)
                    if ov > 0:
                        c += ov * w
            return c

        c0 = cost(ex[0])
        if c0 <= 0:
            continue                                            # already clear
        # 2.1.41: try every position inside the safe zone (not just «right above / right below the
        # union of all faces», which for a close-up or a moving head never fit — so nothing moved).
        # The cheapest wins; among equals, the smallest move. Close-ups: it ends up on the chin /
        # neck or the very top rather than over the eyes.
        best, best_c = None, c0
        top = lo_y
        while top + h <= hi_y + 0.5:
            c = cost(top)
            if c < best_c - 1e-6 or (best is not None and abs(c - best_c) < 1e-6 and abs(top - ex[0]) < abs(best - ex[0])):
                best, best_c = top, c
            top += 12
        if best is None or best_c > c0 * 0.8:
            continue                                            # nowhere meaningfully better — leave it
        shift = best - ex[0]
        if best_c <= 0:                                         # clear spot: keep a little air from the nearest face
            above = [y0 for (_a, y0, _b, _y1) in fb if y0 >= best + h]
            below = [y1 for (_a, _y0, _b, y1) in fb if y1 <= best]
            if above and min(above) - (best + h) < gap and best - gap >= lo_y:
                shift -= min(gap, best - lo_y)
            elif below and best - max(below) < gap and best + h + gap <= hi_y:
                shift += min(gap, hi_y - best - h)
        lay["yc"] = round(float(lay["yc"]) + shift / REF_H, 4)
        lay["avoided"] = True


def io_group(p):
    """📌 2.6.4 · which of the block's In / Out moves a word takes part in → (in, out). A held word is already on screen when
    the next block comes (no In) and doesn't leave at a join it lives through (no Out): it must not blink there.
    Mirror: lyrIoGroup() in web/js/02_kinetic.js."""
    return (not p.get("held"), not p.get("stay"))


def _mark_stay(blocks, lays, ends):
    """Words of block bi that go on, held, in block bi+1 (with no pause between them) → «stay»."""
    for bi in range(len(blocks) - 1):
        if float(blocks[bi + 1][0]["start"]) - ends[bi] > 0.02:
            continue
        own = int(blocks[bi][0].get("lhold") or 0) >= 1
        n_next = sum(1 for p in lays[bi + 1]["words"] if p.get("held"))
        n_own = sum(1 for p in lays[bi]["words"] if not p.get("held"))
        rest = n_next - (n_own if own else 0)            # held copies: the newest block first, then the older ones
        for p in lays[bi]["words"]:
            if p.get("held"):
                if own and rest > 0:
                    p["stay"] = True
                    rest -= 1
            elif own:
                p["stay"] = True


def _place_held(blocks, lays):
    """📌 lhold = N on a block's first word: it stays on screen while the next N blocks are sung.
    Its words are copied into those blocks (index -1 = always shown, own centre `yc`), and a
    following block that would overlap it moves above / below it (unless placed by hand)."""
    for bi in range(1, len(blocks)):
        held = []
        for bj in range(bi - 1, -1, -1):
            n = int(blocks[bj][0].get("lhold") or 0)
            if n >= bi - bj:
                held.append(bj)
            elif bj == bi - 1:
                break
            else:
                break
        if not held:
            continue
        lay = lays[bi]
        own = [p for p in lay["words"] if not p.get("held")]
        if not blocks[bi][0].get("lpos"):
            ex = _extent(own, lay["yc"])
            for bj in held:
                he = _extent([p for p in lays[bj]["words"] if not p.get("held")], lays[bj]["yc"])
                if not ex or not he or ex[1] < he[0] - 30 or ex[0] > he[1] + 30:
                    continue
                h, gap = ex[1] - ex[0], 40
                below, above = he[1] + gap, he[0] - gap - h
                down_ok, up_ok = below + h <= REF_H * 0.92, above >= REF_H * 0.06
                if down_ok and (not up_ok or (he[0] + he[1]) / 2 < REF_H * 0.5):
                    shift = below - ex[0]
                elif up_ok:
                    shift = above - ex[0]
                else:
                    continue
                lay["yc"] = round(float(lay["yc"]) + shift / REF_H, 4)
                ex = (ex[0] + shift, ex[1] + shift)
        extra = []
        for bj in held:
            for p in lays[bj]["words"]:
                if p.get("held"):
                    continue
                q = dict(p, i=-1, held=True, yc=lays[bj]["yc"])
                q.pop("stay", None)
                extra.append(q)
        lay["words"] = extra + own


def build_lyric_events(words, style, cuts=None):
    """Karaoke-like events: one per sung word, all words of the block placed, the first k shown."""
    cfg = config(style)
    cfg["_punct"] = style.get("punctuation", False)
    _acc = {"a1": st._deep_merge(st.DEFAULT_STYLE["accent"], style.get("accent") or {})}
    for a in (style.get("accents") or []):
        if isinstance(a, dict) and a.get("id") and a.get("id") != "a1":
            _acc[str(a["id"])] = st._deep_merge(st.DEFAULT_STYLE["accent"], a)
    cfg["_acc"] = _acc
    ws = [w for w in words if str(w.get("word") or w.get("text") or "").strip()]
    blocks = split_blocks(ws, cfg, cuts)
    palette = style.get("palette") if style.get("palette_on") is not False else []
    cl = sorted(float(c) for c in (cuts or []))
    events = []
    lays = [layout_block(b, cfg, palette, bi) for bi, b in enumerate(blocks)]
    safe = cfg.get("safe")
    vw = frame_vw(style.get("_frame"))
    for lay in lays:
        lay["vw"] = round(vw, 1)
    if safe:
        for lay in lays:
            _fit_safe(lay, safe, vw)
    if cfg.get("faces"):
        _avoid_faces(blocks, lays, cfg["faces"], safe, vw)
    for lay in lays:
        _apply_lpos(lay, vw)
    _place_held(blocks, lays)
    ends = []
    for bi, block in enumerate(blocks):
        lay = lays[bi]
        nxt = blocks[bi + 1][0] if bi + 1 < len(blocks) else None
        last_end = float(block[-1]["end"])
        if nxt is not None:
            gap = float(nxt["start"]) - last_end
            bend = float(nxt["start"]) if gap <= 1.5 else last_end + 0.4
        else:
            bend = last_end + 0.4
        soft = False
        if cfg.get("cut_split") and not block[0].get("title"):   # ▤ a title stays on through the cuts
            for c in cl:
                if float(block[0]["start"]) < c < bend:
                    x = None
                    if style.get("cut_finish") and c > float(block[-1]["start"]):   # ✂ 2.36.0: the last word gets its time
                        from .subtitles import over_cut
                        x = over_cut(float(block[-1]["start"]), last_end, c, float(nxt["start"]) if nxt is not None else 1e9)
                    soft = x is not None and x > c + 0.01
                    bend = c if x is None else x
                    break
        # ⇥ the end set by hand on the timeline wins over pauses and cuts (only the next block limits it)
        ce = block[-1].get("cend")
        if ce is not None:
            hi = float(nxt["start"]) if nxt is not None else float(ce)
            bend = max(float(block[-1]["start"]) + 0.04, min(float(ce), hi))
        if nxt is not None and int(block[0].get("lhold") or 0) >= 1:
            bend = max(bend, float(nxt["start"]))       # 📌 held = on screen until the next block is over: no hole at a cut or a pause
        ends.append(bend)
        _fit_fx(lay, bend)   # ✦ 2.24.3: the block's word effects finish by its end
        from .subtitles import _clean_display as _cd
        lines = [[{"text": _cd(str(w.get("word") or w.get("text") or ""), cfg["_punct"]), "start": float(w["start"]), "end": float(w["end"]),
                   "accent": (w.get("accent") or False), "paint": w.get("paint") or None} for w in block]]
        if block[0].get("title"):   # ▤ the whole block on screen from its first word
            events.append({"start": float(block[0]["start"]), "end": max(float(block[0]["start"]) + 0.1, bend), "lines": lines,
                           "active_word_index": len(block) - 1, "lyric": lay, "title": str(block[0]["title"])})
            if bi == len(blocks) - 1 and ce is None:
                events[-1]["_nat_end"] = last_end
            continue
        for k, w in enumerate(block):
            s = float(w["start"])
            e = float(block[k + 1]["start"]) if k + 1 < len(block) else bend
            if e <= s:
                e = s + 0.04
            ev = {"start": s, "end": e, "lines": lines, "active_word_index": k, "lyric": lay}
            if soft and k == len(block) - 1 and ce is None:
                ev["soft_out"] = True
            events.append(ev)
        if events and bi == len(blocks) - 1 and ce is None:
            events[-1]["_nat_end"] = last_end     # only the region's LAST block is re-bridged by build_timeline
    _mark_stay(blocks, lays, ends)
    return events


# ✦ 2.2.29 · word effects — a kinetic word that keeps moving while it is on screen (Wave / Shake / Ladder).
# Per letter: (dx, dy) in units of the word's size and a scale k from the baseline. Mirror of lyrFxChar()
# in the web app — same formulas, same pseudo-random numbers, so the preview moves like the render.
MOVE_KINDS = ("wave", "shake", "ladder")                 # the letters move
LOOK_KINDS = ("marker", "pulse", "glow", "flicker", "circle")      # the word's look changes — mixes with a move
FX_KINDS = MOVE_KINDS + LOOK_KINDS


def fx_pulse(amt, tau, once=False):
    """💓 Pulse: the whole word beats (scale from the baseline); once = one beat."""
    import math as _m
    u = 1.2 * max(0.0, float(tau))
    if once and u > 0.5:
        return 1.0
    return 1.0 + 0.14 * max(0.0, float(amt if amt is not None else 1)) * max(0.0, _m.sin(2 * _m.pi * u))


def fx_flicker(amt, tau, once=False):
    """💡 Flicker: a neon word that drops out now and then (opacity); once = only right after it starts."""
    import math as _m
    tau = max(0.0, float(tau))
    if once and tau > 0.9:
        return 1.0
    n = _m.floor(tau * 12)
    return 0.3 if _fx_rand(n, 5, 9) < min(0.9, 0.2 * max(0.0, float(amt if amt is not None else 1))) else 1.0


def fx_glow(amt, tau, once=False):
    """✨ Glow: a soft halo in the word's colour, breathing; once = it lights up and stays."""
    import math as _m
    tau = max(0.0, float(tau)); a = max(0.0, min(1.5, float(amt if amt is not None else 1)))
    if once:
        return a * min(1.0, tau / 0.4)
    return a * (0.55 + 0.45 * _m.sin(2 * _m.pi * 0.9 * tau))
MARKER_IN = 0.35   # 🖍 the Marker stripe draws itself in this long (s)


def fx_pass(kind, n):
    """✦ seconds (at speed 1) that ONE pass of an effect takes over a word of n letters — the windows of fx_char /
    fx_pulse / fx_flicker / fx_glow / fx_marker, to their last letter."""
    n = max(1, int(n))
    return {"ladder": (0.5 + (n - 1) * 0.13) / 1.2, "wave": (1.0 + (n - 1) * 0.11) / 1.4, "shake": 0.6,
            "pulse": 0.5 / 1.2, "flicker": 0.9, "glow": 0.4, "marker": MARKER_IN, "circle": CIRCLE_WAIT + CIRCLE_IN}.get(kind, 0.0)


def _fit_fx(lay, end):
    """✦ 2.24.3 (Val): when a word effect that plays once (Ladder, Shake…, the Marker) would still be running when its
    block leaves the screen — the last word starts, then a cut — the WHOLE block's effects play faster by one factor, so
    the last one ends exactly as the block ends. Blocks that make it are left alone. Preview = render (the layout's fxs)."""
    ws = [p for p in (lay.get("words") or []) if p.get("t0") is not None and (p.get("fx") in MOVE_KINDS or p.get("fx2") in LOOK_KINDS)]
    need = 1.0
    for p in ws:
        n = len(str(p.get("text") or "")) or 1
        L = 0.0
        if p.get("fx") in MOVE_KINDS and p.get("fxo"):
            L = max(L, fx_pass(p["fx"], n))
        if p.get("fx2") == "marker" or p.get("fx") == "marker":
            L = max(L, MARKER_IN)
        elif p.get("fx2") in LOOK_KINDS and p.get("fxo"):
            L = max(L, fx_pass(p["fx2"], n))
        if L <= 0:
            continue
        real = L / max(0.05, float(p.get("fxs", 1.0) or 1.0))
        room = max(0.08, float(end) - float(p["t0"]))
        if real > room:
            need = max(need, real / room)
    need = min(need, 10.0)   # a word said 0.1 s before a cut: as fast as it takes, but never absurd
    if need > 1.001:
        for p in ws:
            p["fxs"] = round(max(0.05, float(p.get("fxs", 1.0) or 1.0)) * need, 3)
        lay["fx_fit"] = round(need, 2)
    return need


def fx_tau(tau, speed=1.0, fps=0):
    """✦ the effect's own clock: stepped at `fps` (0 = smooth — «on twos» like Posterize Time), then sped up /
    slowed down by `speed` (1 = normal). Same in the web app (lyrFxTau)."""
    import math as _m
    tau = max(0.0, float(tau))
    fps = float(fps or 0)
    if fps > 0:
        tau = _m.floor(tau * fps + 1e-6) / fps
    return tau * max(0.05, float(speed if speed is not None else 1.0))


CIRCLE_WAIT, CIRCLE_IN = 0.18, 0.52   # ◯ 2.32.0: the pen starts a moment after the word and goes round it in this long (s)


def fx_circle(tau):
    """◯ how far the pen has gone round the word, 0..1 (power2.inOut), tau seconds after the word starts."""
    x = max(0.0, min(1.0, (float(tau) - CIRCLE_WAIT) / CIRCLE_IN))
    return 2 * x * x if x < 0.5 else 1 - (-2 * x + 2) ** 2 / 2


def key_words(words, how="key"):
    """✦ 2.32.0 · the key word(s) of a caption for a look that lives on one: «key» = one (a number with its unit, else the
    word the phrase lands on), «all» = every word that carries meaning. -> set of indexes."""
    roles = auto_roles(words)
    if how == "all":
        return {i for i, r in enumerate(roles) if r != "small"}
    nums = [i for i, w in enumerate(words) if roles[i] == "hero" and any(ch.isdigit() for ch in str(w.get("word") or w.get("text") or ""))]
    heroes = [i for i, r in enumerate(roles) if r == "hero"]
    if not heroes:
        return set()
    k = nums[0] if nums else heroes[-1]
    out = {k}
    if nums:
        for j in (k + 1, k - 1):
            if 0 <= j < len(words) and roles[j] == "hero" and (_clean(words[j].get("word") or words[j].get("text")) in (UNITS | MONTHS)):
                out.add(j)
                break
    return out


CIRCLE_NEED = CIRCLE_WAIT + CIRCLE_IN + 0.3   # ◯ the pen, then a moment to see the loop closed


def circle_word(words, end):
    """◯ 2.36.2 (Val: «the last word gets the circle and the caption is gone at once») · the word the pen goes round when nobody chose one:
    the usual key word if the caption stays long enough after it, else a word said early enough for the loop to close and be seen
    (a number first, then the longest one with a meaning). -> set of indexes. = circleWord() in tools/cp_gallery/layout.js."""
    ks = key_words(words)
    if not ks or float(end) - float(words[max(ks)]["start"]) >= CIRCLE_NEED - 1e-6:
        return ks
    cl = [_clean(w.get("word") or w.get("text")) for w in words]
    ok = [i for i, w in enumerate(words) if cl[i] and float(end) - float(w["start"]) >= CIRCLE_NEED - 1e-6]
    for pool in ([i for i in ok if any(ch.isdigit() for ch in cl[i])], [i for i in ok if cl[i] not in GLUE], [i for i in ok if cl[i] not in SMALL_WORDS]):
        if pool:
            return {max(pool, key=lambda i: (len(cl[i]), i))}
    early = [i for i, c in enumerate(cl) if c and c not in GLUE]   # a very short caption: the word that has the most time
    return {early[0]} if early else ks


def fx_marker(tau):
    """🖍 how far the Marker stripe is drawn, 0..1 (ease-out), tau seconds after the word starts."""
    return _eoc(max(0.0, min(1.0, float(tau) / MARKER_IN)))


def _fx_rand(a, b, c):
    import math as _m
    v = _m.sin(a * 12.9898 + b * 78.233 + c * 37.719) * 43758.5453
    return v - _m.floor(v)


def fx_char(kind, amt, tau, i, n, once=False):
    """once=True: the effect plays ONE pass over the word (each letter moves once), then the word rests."""
    import math as _m
    amt = max(0.0, float(amt if amt is not None else 1.0))
    tau = max(0.0, float(tau))
    if kind == "wave":     # letters rise and fall one after another
        u = 1.4 * tau - i * 0.11
        if once and not (0.0 <= u <= 1.0):
            return 0.0, 0.0, 1.0
        return 0.0, -0.14 * amt * _m.sin(2 * _m.pi * u), 1.0
    if kind == "shake":    # nervous jitter, a new position 14 times a second
        if once and tau > 0.6:
            return 0.0, 0.0, 1.0
        k = _m.floor(tau * 14)
        return 0.07 * amt * (_fx_rand(k, i, 1) - 0.5) * 2, 0.07 * amt * (_fx_rand(k, i, 2) - 0.5) * 2, 1.0
    if kind == "ladder":   # letters grow one after another, like steps
        u = 1.2 * tau - i * 0.13
        if once and not (0.0 <= u <= 0.5):
            return 0.0, 0.0, 1.0
        v = max(0.0, _m.sin(2 * _m.pi * u))
        return 0.0, 0.0, 1.0 + 0.32 * amt * v
    return 0.0, 0.0, 1.0


def _grad_fill(one_t, mask_draw, box, G):
    """🌈 Replace the word's fill (the mask) by a linear gradient c0 → c1 over its glyph box; the outline stays."""
    x0, y0, x1, y1 = [int(round(v)) for v in box]
    W, H = one_t.size
    x0, y0, x1, y1 = max(0, x0), max(0, y0), min(W, max(x0 + 1, x1)), min(H, max(y0 + 1, y1))
    if x1 - x0 < 1 or y1 - y0 < 1:
        return
    m = one_t.getchannel("A") if mask_draw is None else Image.new("L", (W, H), 0)   # None: the layer is the word itself (◆ letters on their way)
    if mask_draw is not None:
        mask_draw(ImageDraw.Draw(m))
    g = Image.linear_gradient("L")                          # black at the top → white at the bottom
    if G[2] == "h":
        g = g.transpose(Image.Transpose.ROTATE_90)   # black left → white right
    g = g.resize((x1 - x0, y1 - y0))
    c0, c1 = tuple(int(v) for v in (list(G[0]) + [255])[:4]), tuple(int(v) for v in (list(G[1]) + [255])[:4])
    tile = Image.composite(Image.new("RGBA", g.size, c1), Image.new("RGBA", g.size, c0), g)
    full = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    full.paste(tile, (x0, y0))
    # outside the box (a letter that moved out of it) keeps the nearest end colour
    if y0 > 0 or x0 > 0 or y1 < H or x1 < W:
        bg = Image.new("RGBA", (W, H), c0)
        if G[2] == "h":
            ImageDraw.Draw(bg).rectangle([x1, 0, W, H], fill=c1)
        else:
            ImageDraw.Draw(bg).rectangle([0, y1, W, H], fill=c1)
        bg.paste(tile, (x0, y0))
        full = bg
    one_t.paste(full, (0, 0), m)


def _draw_word(d, xy, text, font, trk, fx=None, **kw):
    if fx:   # (kind, amount, tau, font name, size px[, once]): letter by letter, each with its own move
        kind, amt, tau, fname, size = fx[:5]
        once = bool(fx[5]) if len(fx) > 5 else False
        x, y = xy
        ks = [fx_char(kind, amt, tau, i, len(text), once) for i in range(len(text))]
        fs = [font if abs(k - 1) < 0.01 else _font(fname, round(size * k * 50) / 50) for (_dx, _dy, k) in ks]
        base_w = sum(font.getlength(ch) for ch in text)
        new_w = sum(f.getlength(ch) for f, ch in zip(fs, text))
        x -= (new_w - base_w) / 2   # a growing letter pushes the others apart around the word's centre
        for ch, f, (dx, dy, _k) in zip(text, fs, ks):
            d.text((x + dx * size, y + dy * size), ch, font=f, anchor="ls", **kw)
            x += f.getlength(ch) + trk
        return
    if not trk:
        d.text(xy, text, font=font, anchor="ls", **kw)
        return
    x, y = xy
    for ch in text:
        d.text((x, y), ch, font=font, anchor="ls", **kw)
        x += font.getlength(ch) + trk


def _affine(im, M):
    """im.transform(AFFINE, BICUBIC), but only the part with something in it is worked on (2.15.1: a tilted word used to turn the
    whole 1080×1920 frame, 75 % of a kinetic bake). Same pixels: the matrix is only moved to the corner of that part."""
    box = im.getbbox()
    if box is None:
        return im
    W, H = im.size
    a, b, c, d, e, f = M
    det = a * e - b * d
    if abs(det) < 1e-9:
        return im.transform(im.size, Image.AFFINE, M, resample=Image.BICUBIC)
    sx, sy = max(0, box[0] - 4), max(0, box[1] - 4)      # what is read (bicubic looks 2 px around)
    src = im.crop((sx, sy, min(W, box[2] + 4), min(H, box[3] + 4)))
    pts = [((e * (x - c) - b * (y - f)) / det, (a * (y - f) - d * (x - c)) / det)
           for x in (box[0] - 3, box[2] + 3) for y in (box[1] - 3, box[3] + 3)]      # where it lands
    x0, y0 = max(0, int(min(p[0] for p in pts)) - 2), max(0, int(min(p[1] for p in pts)) - 2)
    x1, y1 = min(W, int(max(p[0] for p in pts)) + 3), min(H, int(max(p[1] for p in pts)) + 3)
    out = Image.new(im.mode, im.size, (0, 0, 0, 0))
    if x1 > x0 and y1 > y0:
        out.paste(src.transform((x1 - x0, y1 - y0), Image.AFFINE,
                                (a, b, a * x0 + b * y0 + c - sx, d, e, d * x0 + e * y0 + f - sy), resample=Image.BICUBIC), (x0, y0))
    return out


def _turn(im, deg, center):
    """im.rotate(deg, BICUBIC, center) through _affine (the matrix is Pillow's own)."""
    import math as _m
    r = -_m.radians(deg % 360.0)
    a, b, d, e = round(_m.cos(r), 15), round(_m.sin(r), 15), round(-_m.sin(r), 15), round(_m.cos(r), 15)
    x, y = center
    return _affine(im, (a, b, -a * x - b * y + x, d, e, -d * x - e * y + y))


def _blur(im, b):
    """GaussianBlur of the part with something in it (+ its reach); the rest of the frame is empty anyway."""
    box = im.getbbox()
    if box is None:
        return im
    m = int(b * 4) + 6
    box = (max(0, box[0] - m), max(0, box[1] - m), min(im.size[0], box[2] + m), min(im.size[1], box[3] + m))
    out = im.copy()
    out.paste(im.crop(box).filter(ImageFilter.GaussianBlur(b)), box[:2])
    return out


ITALIC_K = 0.21   # = subtitles.ACCENT_ITALIC (the preview uses the same slant)


def _eoc(x):
    return 1 - (1 - x) ** 3


LYRIC_ANIMS = ("slam", "slide", "marker", "letters")
GLYPH_ANIMS = ("trail", "stack", "blur", "lockup", "wipe", "reflect")   # ◆ 2.33.0: letter by letter / by role
FLASH = (232, 21, 46)   # «blur»: letters come in red and cool down to their colour
CAP_H = 0.74            # ◆ a capital's height in em, for the reflection


def glyph_len(kind, hero, n):
    """◆ seconds the entrance of a word of n letters takes at normal speed (= glyphLen in the preview)."""
    n = max(1, int(n))
    if kind == "trail":
        return 0.2 if hero else 0.36 + (n - 1) / 30.0
    if kind == "stack":
        return 0.2 if hero else 0.17
    if kind == "blur":
        return 0.36 + (n - 1) * 0.016
    if kind == "lockup":
        return 0.3 + (n - 1) * 0.012
    if kind == "wipe":
        return 0.42 if hero else 0.34
    return 0.5 if hero else 0.3


def glyph_state(kind, hero, tau, i):
    """◆ letter i of a word, tau seconds after it is said: (alpha, scale, dx px, dy px + dy em, blur px cap, blur em, red 0..1, scale
    round the middle?). = glyphState in the preview."""
    q = lambda d, st=0.0: max(0.0, min(1.0, (tau - i * st) / d))
    if kind == "trail" and not hero:
        p = q(0.36, 1 / 30.0)
        k = 1 + 2.45 * (p - 1) ** 3 + 1.45 * (p - 1) ** 2
        return min(1.0, q(0.05, 1 / 30.0)), max(0.0, k), 0, 0, 0, 0, 0, 0, False
    if kind in ("trail", "stack"):
        p = q(0.2 if hero else 0.17)
        return (p, 1, 0, 50 * (1 - p), 0, 0, 0, 0, False) if hero else (p, 1, -50 * (1 - p), 0, 0, 0, 0, 0, False)
    if kind == "blur":
        e, r = _eoc(q(0.3, 0.016)), 1 - q(0.32, 0.016)
        return e, 1, 0, 0, 0.16 * (1 - e), 26 * (1 - e), 0.16 * (1 - e), r * r, False
    if kind == "lockup":
        e = _eoc(q(0.28, 0.012) if hero else q(0.3, 0.016))
        return (e, 1 + 0.35 * (1 - e), 0, 0, 0, 22 * (1 - e), 1, 0, True) if hero else (e, 1, 0, 0, 0.16 * (1 - e), 26 * (1 - e), 0.16 * (1 - e), 0, False)
    if kind == "wipe":
        e = 1 - (1 - q(0.36 if hero else 0.34)) ** 2
        return (e, 1, 0, 38 * (1 - e), 0, 10 * (1 - e), 1, 0, False) if hero else (q(0.25), 1, 0, 14 * (1 - e), 0, 22 * (1 - e), 1, 0, False)
    if hero:   # reflect: out of the waterline
        p = q(0.5)
        return 1, 1, 0, 0, (0.0 if p >= 1 else 2 ** (-10 * p)) * CAP_H * 1.05, 0, 0, 0, False
    e = _eoc(q(0.3))
    return e, 1, 0, 24 * (1 - e), 0, 0, 0, 0, False


def _glyph_layer(size, text, f, xy, trk, s, kind, hero, tau, fill, grad_box, grad, sw, sc):
    """◆ the word mid-way: every letter at its place, moved / scaled / blurred on its own."""
    W, H = size
    out = Image.new("RGBA", size, (0, 0, 0, 0))
    x, y = xy
    px = float(getattr(f, "size", 60))
    asc, desc = f.getmetrics()
    for i, ch in enumerate(text):
        a, k, dx, dy, dye, bmax, bem, red, mid = glyph_state(kind, hero, tau, i)
        if a <= 0.004 or k <= 0.01 or not ch.strip():
            continue
        gx = x + f.getlength(text[:i + 1]) - f.getlength(ch) + trk * i
        b = min(bmax * s, bem * px)
        m = int(b * 3 + sw + 6)
        w_ = int(f.getlength(ch) + px * 0.3) + 2 * m
        h_ = asc + desc + 2 * m
        col = tuple(int(round(fill[q] + (FLASH[q] - fill[q]) * red)) for q in range(3)) + (fill[3] if len(fill) > 3 else 255,)
        g = Image.new("RGBA", (w_, h_), col[:3] + (0,))
        ImageDraw.Draw(g).text((m + px * 0.15, m + asc), ch, font=f, anchor="ls", fill=col, **({"stroke_width": sw, "stroke_fill": sc} if sw else {}))
        ox, oy = gx - m - px * 0.15, y - m - asc
        if abs(k - 1) > 0.004:
            nw, nh = max(1, int(round(w_ * k))), max(1, int(round(h_ * k)))
            cxg, cyg = gx + f.getlength(ch) / 2, (y - 0.36 * px if mid else y)
            g = g.resize((nw, nh), Image.LANCZOS)
            ox, oy = cxg - (cxg - ox) * k, cyg - (cyg - oy) * k
        if b > 0.4:
            g = g.filter(ImageFilter.GaussianBlur(b))
        if a < 0.999:
            g.putalpha(g.getchannel("A").point(lambda v, _a=a: int(v * _a)))
        ox, oy = int(round(ox + dx * s)), int(round(oy + dy * s + dye * px))
        t = Image.new("RGBA", size, (0, 0, 0, 0))
        t.paste(g, (ox, oy))
        out.alpha_composite(t)
    if grad:
        _grad_fill(out, None, grad_box, grad)
    if kind == "wipe" and hero:   # a soft edge runs over the word from the left
        p = 1.7 * (1 - (1 - max(0.0, min(1.0, tau / 0.42))) ** 2)
        wl = f.getlength(text) + trk * max(0, len(text) - 1)
        row = Image.new("L", (W, 1))
        row.putdata([int(255 * max(0.0, min(1.0, (p - (q - x) / max(1.0, wl)) / 0.7))) for q in range(W)])
        out.putalpha(ImageChops.multiply(out.getchannel("A"), row.resize((W, H))))
    return out


def _mirror_layer(one_t, x, y, wlen, px, s):
    """◆ the reflection of what stands above the waterline: flipped, half as strong, gone by three quarters of its height."""
    W, H = one_t.size
    y0, h = int(round(y + 0.02 * px)), max(4, int(round(CAP_H * px)))
    x0, x1 = max(0, int(x - px * 0.2)), min(W, int(x + wlen + px * 0.2))
    if x1 <= x0 or y0 - h < 0:
        return None
    m = one_t.crop((x0, y0 - h, x1, y0)).transpose(Image.Transpose.FLIP_TOP_BOTTOM).filter(ImageFilter.GaussianBlur(max(0.3, 2 * s)))
    col = Image.new("L", (1, h))
    col.putdata([int(255 * 0.5 * (1 - 0.75 * t / 0.45 if t < 0.45 else max(0.0, 0.25 * (1 - (t - 0.45) / 0.33)))) for t in ((q + 0.5) / h for q in range(h))])
    m.putalpha(ImageChops.multiply(m.getchannel("A"), col.resize(m.size)))
    out = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    out.paste(m, (x0, y0 + int(round(6 * s))))
    return out


MARKER_INK = (17, 18, 22, 255)
MARKER_LIGHT = (255, 226, 77, 255)   # 2.22.6: a highlighter yellow under a DARK word


def marker_band(font):
    """🖍 the stripe's top / bottom against the baseline: the same for every word of one font and size — from the capital
    height to just under the baseline, so «come» and «on!» sit on one stripe line (Val: a staircase from the «!»)."""
    _, t, _, b = font.getbbox("Hx", anchor="ls")
    return t, max(b, 0) + 0.06 * getattr(font, "size", 60)


def _lum(c):
    return (0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2]) / 255.0


def marker_colors(col, own=None):
    """🖍 (stripe, ink). A light word: a stripe in its own colour, dark ink on it. A dark word (Ink look, black text):
    a yellow stripe and the word's own colour — before, a dark stripe + dark ink = a black box (Val, 2026-12-26).
    2.22.7 · `own` = the word's own marker colour («#rrggbb», fxc): that stripe; the ink is dark on a light stripe, else the
    word's colour when it is light, else white."""
    c = list(col or [255, 255, 255, 255])
    word = (int(c[0]), int(c[1]), int(c[2]), 255)
    if own:
        h = str(own).lstrip("#")
        try:
            m = (int(h[0:2], 16), int(h[2:4], 16), int(h[4:6], 16), 255)
        except (ValueError, IndexError):
            m = None
        if m:
            return m, (MARKER_INK if _lum(m) >= 0.45 else (word if _lum(c) >= 0.45 else (255, 255, 255, 255)))
    return (MARKER_LIGHT, word) if _lum(c) < 0.45 else (tuple(c), MARKER_INK)


def anim_state(kind, p, word):
    """(alpha, scale, dx, dy, letters_fraction, marker_fraction) of the word being sung.
    Mirrors lyrAnimState() in web/index.html, so the preview moves like the render."""
    p = max(0.0, min(1.0, float(p)))
    hero = word.get("role") == "hero"
    if kind == "slam":
        return min(1.0, p * 2.5), 1 + 0.8 * (1 - _eoc(p)), 0.0, 0.0, 1.0, 1.0
    if kind == "slide":
        al = word.get("al")
        d = -1 if al == "left" else (1 if al == "right" else 0)
        return p, 1.0, d * (1 - _eoc(p)) * 160, (0 if d else (1 - _eoc(p)) * 40), 1.0, 1.0
    if kind == "letters":
        return (1.0 if hero else min(1.0, p * 3)), 1.0, 0.0, 0.0, (p if hero else 1.0), 1.0
    if kind == "marker":
        return (1.0 if hero else p), 1.0, 0.0, 0.0, 1.0, (_eoc(p) if hero else 1.0)
    return 1.0, 1.0, 0.0, 0.0, 1.0, 1.0


def render_png(event, filename, width, height, style_cfg, scale_factor=1.0, word_filter=None, anim=None, fx_t=None, pick=None, backdrop=True, **_):
    """Draw the placed words that are already sung (idx ≤ active) — plates, shadow, stroke, fill.
    ✦ accent words: own plate, stroke, italic, letter spacing; «no shadow» skips the shadow.
    ↻ a tilted line turns around its centre. `anim` = {"kind", "p"}: the word being sung mid-way
    through Slam / Slide / Letters / Marker. Marker also keeps its plate on the key words afterwards."""
    import math as _m
    lay = event.get("lyric") or {}
    act = int(event.get("active_word_index", 0) or 0)
    s = float(scale_factor or 1.0) * frame_k(width, height)   # ⚡ 16:9 / 1:1: the 9:16 look, scaled to the frame height
    cx, cy = width / 2.0, float(lay.get("yc", 0.45)) * height
    marker_look = ((style_cfg or {}).get("animation") or {}).get("type") == "marker"
    txt = Image.new("RGBA", (width, height), (0, 0, 0, 0))       # words that cast the block shadow
    txt_ns = Image.new("RGBA", (width, height), (0, 0, 0, 0))    # accent words with «no shadow»
    plates = Image.new("RGBA", (width, height), (0, 0, 0, 0))
    sk = lay.get("stroke") or {}
    none_ = Image.new("RGBA", (width, height), (0, 0, 0, 0))     # 2.15.1: the shared empty layer of the words without a plate / marker: never drawn on
    vis = []
    for p in lay.get("words", []):
        i = int(p["i"])
        if i > act:
            continue
        if word_filter is not None and not word_filter(i, i == act):
            continue
        if pick is not None and not pick(p):   # 📌 only a part of the block (io_groups)
            continue
        vis.append(p)
    # 🖍 2.22.12: neighbouring Marker words of one line share ONE stripe across the space (no seam between «come» and «on!»)
    def _mkw(q):
        return (q.get("fx2") or (q.get("fx") if q.get("fx") in LOOK_KINDS else "")) == "marker" and not (marker_look and q.get("role") == "hero" and not q.get("plate"))
    _mk_next = {}
    for q in vis:
        if _mkw(q):
            for r in vis:
                if (int(r["i"]) == int(q["i"]) + 1 and r.get("ln") == q.get("ln") and _mkw(r) and abs(float(r["size"]) - float(q["size"])) < 0.5
                        and marker_colors(r["color"], r.get("fxc"))[0] == marker_colors(q["color"], q.get("fxc"))[0]):
                    _mk_next[int(q["i"])] = r
    for p in vis:
        i = int(p["i"])
        _ga = bool(anim and i == act and anim["kind"] in GLYPH_ANIMS)
        st_ = anim_state(anim["kind"], anim["p"], p) if (anim and i == act and not _ga) else (1.0, 1.0, 0.0, 0.0, 1.0, 1.0)
        a_, sc_, dx_, dy_, lf_, mf_ = st_
        if a_ <= 0.002:
            continue
        f = _font(p["font"], float(p["size"]) * s)
        cyw = float(p["yc"]) * height if p.get("yc") is not None else cy   # 📌 a held block keeps its own centre
        x, y = cx + float(p["x"]) * s, cyw + float(p["y"]) * s
        trk = float(p.get("trk") or 0) * s
        text = p["text"]
        if anim and anim.get("typed") is not None:   # ⌨ 2.36.0: letter by letter
            _tn = anim["typed"][i] if i < len(anim["typed"]) else 0
            if _tn <= 0:
                continue
            text = text[:_tn]
        if lf_ < 1.0:
            text = text[:max(1, int(_m.ceil(len(text) * lf_)))]
        ast = p.get("astroke")
        sw = int(round(float((ast if ast is not None else sk).get("width") or 0) * s))
        sc = tuple((ast if ast is not None else sk).get("color") or (0, 0, 0, 255))
        fill = tuple(p["color"])
        _said = fx_t is not None and float(fx_t) >= float(p.get("t0") or 0) - 1e-4   # 2.25.2: not said yet → still
        _fxk = p.get("fx") if _said else None
        mk = marker_look and p.get("role") == "hero" and not p.get("plate")
        _look = p.get("fx2") or (p.get("fx") if p.get("fx") in LOOK_KINDS else "")
        mkfx = _look == "marker" and not mk   # 🖍 the word's own Marker: a stripe passes OVER the word after it starts
        _kfps = int(float(((style_cfg or {}).get("lyrics") or {}).get("fps") or 0))
        _tau = fx_tau(float(fx_t) - float(p.get("t0") or 0), p.get("fxs", 1.0), p.get("fxf") or _kfps) if _said else None
        mfx = (fx_marker(_tau) if _tau is not None else 1.0) if mkfx else 0.0
        _once = bool(p.get("fxo"))
        if _tau is not None and _look == "pulse":     # 💓 the whole word beats
            sc_ *= fx_pulse(p.get("fxa", 1.0), _tau, _once)
        if _tau is not None and _look == "flicker":   # 💡 the word drops out now and then
            a_ *= fx_flicker(p.get("fxa", 1.0), _tau, _once)
        _glow = fx_glow(p.get("fxa", 1.0), _tau, _once) if (_tau is not None and _look == "glow") else 0.0
        one_t = Image.new("RGBA", (width, height), (0, 0, 0, 0))   # this word's glyphs
        one_p = Image.new("RGBA", (width, height), (0, 0, 0, 0)) if (p.get("uline") or p.get("plate") or mk or _glow > 0.01) else none_   # this word's plate / marker
        l_, t_, r_, b_ = f.getbbox(p["text"], anchor="ls")
        wlen = f.getlength(p["text"]) + trk * max(0, len(p["text"]) - 1)
        if p.get("uline"):   # ＿ a flat bar under the word's baseline (accent underline)
            U = p["uline"]; th_ = float(U.get("th", 8)) * s; yb_ = y + float(U.get("off", 10)) * s
            du = ImageDraw.Draw(one_p); r_ = [x, yb_, x + wlen, yb_ + th_]
            du.rounded_rectangle(r_, radius=int(th_ / 2), fill=tuple(U["color"])) if th_ >= 2 else du.rectangle(r_, fill=tuple(U["color"]))
        if p.get("plate") or mk:
            P = p.get("plate") or {"color": list(marker_colors(p["color"], p.get("fxc"))[0]), "pad_x": 12, "pad_y": 4, "radius": 6}
            xr = (-t_) * ITALIC_K * 0.5 if p.get("italic") else 0
            x0, x1 = x + min(0, l_) - P["pad_x"] * s, x + wlen + xr + P["pad_x"] * s
            rect = [x0, y + t_ - P["pad_y"] * s, x0 + (x1 - x0) * mf_, y + b_ + P["pad_y"] * s]
            rad = int(P["radius"] * s)
            if rect[2] > rect[0] + 1:
                dd = ImageDraw.Draw(one_p)
                (dd.rounded_rectangle(rect, radius=min(rad, int((rect[2] - rect[0]) / 2)), fill=tuple(P["color"])) if rad > 0 else dd.rectangle(rect, fill=tuple(P["color"])))
            if mk:
                fill, sw = marker_colors(p["color"], p.get("fxc"))[1], 0
        _fx = None
        if fx_t is not None and p.get("fx") in MOVE_KINDS:   # ✦ the word's own move, at clip time fx_t
            _fx = (p["fx"], p.get("fxa", 1.0), _tau, p["font"], float(p["size"]) * s, bool(p.get("fxo")))
        _gb0 = (x + min(0, l_), y + t_, x + wlen, y + b_)
        if _ga:
            _her = p.get("role") == "hero"
            one_t = _glyph_layer((width, height), text, f, (x, y), trk, s, anim["kind"], _her, float(anim["p"]) * glyph_len(anim["kind"], _her, len(text)), fill, _gb0, p.get("grad"), sw, sc)
            if anim["kind"] == "reflect" and _her:   # nothing shows under the waterline
                ImageDraw.Draw(one_t).rectangle([0, int(y + 0.02 * float(p["size"]) * s), width, height], fill=(0, 0, 0, 0))
        else:
            _draw_word(ImageDraw.Draw(one_t), (x, y), text, f, trk, fx=_fx, fill=fill, stroke_width=sw, stroke_fill=sc)
        if p.get("mirror"):
            _mi = _mirror_layer(one_t, x, y, wlen, float(p["size"]) * s, s)
            if _mi is not None:
                one_p = Image.new("RGBA", (width, height), (0, 0, 0, 0)) if one_p is none_ else one_p
                one_p.alpha_composite(_mi)
        if p.get("halo"):   # ◆ a still, soft light round the letters
            one_p = Image.new("RGBA", (width, height), (0, 0, 0, 0)) if one_p is none_ else one_p
            hl = Image.new("RGBA", (width, height), tuple(int(v) for v in p["halo"][0][:3]) + (0,))
            hl.putalpha(one_t.getchannel("A"))
            hl = _blur(hl, float(p["size"]) * s * float(p["halo"][1]))
            hl.putalpha(hl.getchannel("A").point(lambda v: int(min(255, v * 0.62))))
            one_p.alpha_composite(hl)
        if p.get("grad") and not mk and not _ga:   # 🌈 A⁺ in a two-colour gradient
            _gb = (x + min(0, l_), y + t_, x + wlen, y + b_) if p["grad"][2] == "h" else (x, y + t_, x + wlen, y + b_)
            _grad_fill(one_t, lambda dm, _x=x, _y=y, _t=text, _f=f, _k=trk, _q=_fx: _draw_word(dm, (_x, _y), _t, _f, _k, fx=_q, fill=255), _gb, p["grad"])
        if anim and anim.get("typed") is not None and anim.get("cursor") and not any(int(q["i"]) > i and anim["typed"][int(q["i"])] > 0 for q in vis if int(q["i"]) < len(anim["typed"])):
            from .subtitles import typed_cursor as _tcb
            ImageDraw.Draw(one_t).rectangle(_tcb(x + f.getlength(text) + trk * len(text), y, float(p["size"]) * s), fill=tuple(int(v) for v in fill[:3]) + (255,))
        if mk and mf_ < 1.0:   # the ink shows only where the marker already is
            cut = Image.new("L", (width, height), 0)
            ImageDraw.Draw(cut).rectangle([0, 0, int(x + (wlen + 24 * s) * mf_), height], fill=255)
            a = one_t.getchannel("A"); one_t.putalpha(Image.composite(a, Image.new("L", a.size, 0), cut))
        if p.get("italic"):
            M = (1, ITALIC_K, -ITALIC_K * y, 0, 1, 0)
            one_t = _affine(one_t, M)
        if _glow > 0.01:   # ✨ a soft halo in the word's colour, under the glyphs
            gl = Image.new("RGBA", (width, height), (0, 0, 0, 0))
            _draw_word(ImageDraw.Draw(gl), (x, y), text, f, trk, fx=_fx, fill=tuple(p["color"][:3]) + (255,))
            gl = _blur(gl, float(p["size"]) * s * 0.15 * max(0.3, _glow))
            gl.putalpha(gl.getchannel("A").point(lambda v, _k=min(1.0, 0.9 * _glow): int(min(255, v * _k * 2.6))))
            one_p.alpha_composite(gl)
        one_m = Image.new("RGBA", (width, height), (0, 0, 0, 0)) if mkfx else none_   # 🖍 Marker over the word (stripe + dark ink on it)
        if mkfx and mfx > 0.002:
            px_, py_, rad_ = 12 * s, 4 * s, int(6 * s)
            x0 = x + min(0, l_) - px_
            _rt, _rb = marker_band(f)   # 2.22.11: one height for every word of this font / size (no steps from «!» or «l»)
            rect = [x0, y + _rt - py_, x0 + (wlen + 2 * px_) * mfx, y + _rb + py_]
            _nq = _mk_next.get(i)
            if _nq is not None and mfx >= 1.0:   # 🖍 reach into the next word's stripe: one band over the space
                rect[2] = max(rect[2], cx + float(_nq["x"]) * s - px_ + 2 * rad_)
            if rect[2] > rect[0] + 1:
                dm = ImageDraw.Draw(one_m)
                _mst = marker_colors(p["color"], p.get("fxc"))[0]
                (dm.rounded_rectangle(rect, radius=min(rad_, int((rect[2] - rect[0]) / 2)), fill=_mst) if rad_ > 0 else dm.rectangle(rect, fill=_mst))
            ink = Image.new("RGBA", (width, height), (0, 0, 0, 0))
            _draw_word(ImageDraw.Draw(ink), (x, y), text, f, trk, fx=_fx, fill=marker_colors(p["color"], p.get("fxc"))[1])   # the ink moves with the letters
            if mfx < 1.0:
                cut = Image.new("L", (width, height), 0)
                ImageDraw.Draw(cut).rectangle([0, 0, int(x + (wlen + 24 * s) * mfx), height], fill=255)
                a = ink.getchannel("A"); ink.putalpha(Image.composite(a, Image.new("L", a.size, 0), cut))
            one_m.alpha_composite(ink)
            # 2.3.2: under the stripe the word's own glyphs go (their stroke / shadow peeked out as a dark edge)
            ImageDraw.Draw(one_t).rectangle([0, 0, width if mfx >= 1.0 else int(rect[2]), height], fill=(0, 0, 0, 0))
        layers = [one_p, one_t, one_m]
        if abs(sc_ - 1) > 0.002 or abs(dx_) > 0.4 or abs(dy_) > 0.4 or a_ < 0.999:
            out_l = []
            for L in layers:
                box = None if L is none_ else L.getbbox()
                if box is None:
                    out_l.append(L); continue
                crop = L.crop(box)
                cw, ch = crop.size
                nw, nh = max(1, int(round(cw * sc_))), max(1, int(round(ch * sc_)))
                if (nw, nh) != (cw, ch):
                    crop = crop.resize((nw, nh), Image.LANCZOS)
                if a_ < 0.999:
                    crop.putalpha(crop.getchannel("A").point(lambda v, _a=a_: int(v * _a)))
                ccx, ccy = x + wlen / 2, y + (t_ + b_) / 2
                ox = int(round(ccx + (box[0] - ccx) * sc_ + dx_ * s)); oy = int(round(ccy + (box[1] - ccy) * sc_ + dy_ * s))
                M2 = Image.new("RGBA", (width, height), (0, 0, 0, 0))
                M2.paste(crop, (ox, oy), crop)
                out_l.append(M2)
            layers = out_l
        wrot = float(p.get("wrot") or 0)
        if abs(wrot) > 0.01:  # R + drag: the word itself turns around its own centre
            wc = (x + wlen / 2, y + (t_ + b_) / 2)
            layers = [L if L is none_ else _turn(L, -wrot, wc) for L in layers]
        rot = float(p.get("rot") or 0)
        if abs(rot) > 0.01:   # the line leans around its centre (positive = clockwise, as in the preview)
            pv = (cx + float(p.get("pvx", p["x"])) * s, cyw + float(p.get("pvy", p["y"])) * s)
            layers = [L if L is none_ else _turn(L, -rot, pv) for L in layers]
        if layers[0] is not none_:
            plates.alpha_composite(layers[0])
        (txt_ns if p.get("noshadow") else txt).alpha_composite(layers[1])
        if mkfx:
            txt_ns.alpha_composite(layers[2])   # on top, casts no shadow
    out = Image.new("RGBA", (width, height), (0, 0, 0, 0))
    # ▒ backdrop: a soft dark / light cloud behind the WHOLE block (all its words, sung or not —
    # so it does not grow word by word or flicker), for readability on busy / bright footage
    bd = lay.get("backdrop") or {}
    if backdrop and bd.get("mode") in ("dark", "light") and lay.get("words"):
        boxes = []
        for p in lay["words"]:
            f = _font(p["font"], float(p["size"]) * s)
            cyw = float(p["yc"]) * height if p.get("yc") is not None else cy
            x0 = cx + float(p["x"]) * s
            y0 = cyw + float(p["y"]) * s
            boxes.append((x0, y0 - float(p["size"]) * 0.8 * s, x0 + f.getlength(p["text"]), y0 + float(p["size"]) * 0.25 * s))
        pad = float(bd.get("pad", 50)) * s
        bx0, by0 = min(b[0] for b in boxes) - pad, min(b[1] for b in boxes) - pad
        bx1, by1 = max(b[2] for b in boxes) + pad, max(b[3] for b in boxes) + pad
        a = int(255 * float(bd.get("alpha", 0.45 if bd.get("mode") == "dark" else 0.6)))
        col = (0, 0, 0, a) if bd.get("mode") == "dark" else (255, 248, 238, a)
        cl = Image.new("RGBA", (width, height), col[:3] + (0,))
        ImageDraw.Draw(cl).rounded_rectangle([bx0, by0, bx1, by1], radius=int(pad * 1.2), fill=col)
        cl = cl.filter(ImageFilter.GaussianBlur(float(bd.get("blur", 40)) * s))
        out.alpha_composite(cl)
    out.alpha_composite(plates)
    sh = lay.get("shadow") or {}
    if sh.get("enabled") and vis:
        a = txt.getchannel("A")
        col = sh.get("color") or [0, 0, 0, 150]
        layer = Image.new("RGBA", (width, height), tuple(col[:3]) + (0,))
        layer.putalpha(a.point(lambda v, _k=(col[3] if len(col) > 3 else 150) / 255.0: int(v * _k)))
        dx, dy = int(round(float(sh.get("dx") or 0) * s)), int(round(float(sh.get("dy") or 0) * s))
        shifted = Image.new("RGBA", (width, height), (0, 0, 0, 0))
        shifted.paste(layer, (dx, dy))
        b = float(sh.get("blur") or 0) * s
        if b > 0.3:
            shifted = _blur(shifted, b)
        out.alpha_composite(shifted)
    out.alpha_composite(txt)
    out.alpha_composite(txt_ns)
    out.save(filename, compress_level=1)   # hundreds of short-lived frames: lossless either way, the light level is faster
    return filename


def apply_song_text(words, text):
    """The Suno lyrics fix misheard words and their LINES become the blocks.

    Singing is misheard far more than speech, so this trusts the lyrics more than the
    Jira aligner does: where the recogniser and the text disagree on a short stretch, the
    text wins and the stretch's timing is shared out over the text's words. Ad-libs the text
    doesn't have stay as heard. A text that doesn't match at all (< 40 %) changes nothing.
    Section tags like [Verse] / [Chorus] are skipped. Returns (words, fixes, n_blocks)."""
    import difflib
    from . import jira
    lines = []
    for ln in str(text or "").splitlines():
        ln = ln.strip()
        if not ln or (ln.startswith("[") and ln.endswith("]")) or (ln.startswith("(") and ln.endswith(")")):
            continue
        lines.append(ln.split())
    flat = [t for l in lines for t in l]
    if not words or not flat:
        return list(words or []), [], 0
    key = "word" if "word" in words[0] else "text"
    heard = [jira._norm(w.get(key, "")) for w in words]
    told = [jira._norm(t) for t in flat]
    sm = difflib.SequenceMatcher(a=heard, b=told, autojunk=False)
    if sm.ratio() < 0.4:
        return [dict(w) for w in words], [], 0
    ends, k = set(), 0
    for l in lines:
        k += len(l)
        ends.add(k - 1)
    out, fixes = [], []
    for op, i1, i2, j1, j2 in sm.get_opcodes():
        src = [dict(w) for w in words[i1:i2]]
        if op == "equal" or (op == "replace" and (i2 - i1) == (j2 - j1)):
            for d, w in enumerate(src):
                new = flat[j1 + d]
                if w.get(key) != new:
                    if op == "replace":
                        fixes.append({"from": w.get(key), "to": new})
                    w[key] = new
                w["_j"] = j1 + d
                out.append(w)
        elif op == "replace" and (i2 - i1) <= 4 and (j2 - j1) <= 4:
            a, b = float(src[0]["start"]), float(src[-1]["end"])
            step = (b - a) / (j2 - j1)
            fixes.append({"from": " ".join(str(w.get(key)) for w in src), "to": " ".join(flat[j1:j2])})
            for d in range(j2 - j1):
                w = dict(src[0])
                w.pop("brk", None)
                w.update({key: flat[j1 + d], "start": round(a + d * step, 3), "end": round(a + (d + 1) * step, 3), "_j": j1 + d})
                out.append(w)
        else:   # an ad-lib the text doesn't have, or a long mismatch: keep what was heard
            out.extend(src)
    n = 0
    for q, w in enumerate(out):
        j = w.pop("_j", None)
        if j in ends and q < len(out) - 1 and w.get("brk") not in ("nl", "join"):
            w["brk"] = "soft"
            n += 1
    return out, fixes, n + 1
